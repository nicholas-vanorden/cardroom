/**
 * Verifies the identity Cloudflare Access gives each admin request (ADR 0002): the JWT in the
 * `Cf-Access-Jwt-Assertion` header, signed with one of the team's public keys.
 */

export interface AccessVerifierOptions {
	/** The Access team domain, such as `eureka-cardroom.cloudflareaccess.com`. */
	teamDomain: string;
	/** The Application Audience (AUD) tag of the Access application in front of `/admin`. */
	audience: string;
	/** How to reach Access for the team's public keys. */
	fetch: typeof fetch;
}

export interface AccessVerifier {
	/** The Admin's email if `token` is a valid Access token at `now`, otherwise null. */
	verify(token: string | null, now: Date): Promise<string | null>;
}

/** How long a fetched key set is trusted before it's fetched again. Access rotates keys every few weeks. */
const KEY_SET_MAX_AGE_MS = 60 * 60 * 1000;
/** The least time between fetches, so tokens naming unknown keys can't make every request fetch. */
const KEY_SET_MIN_REFRESH_INTERVAL_MS = 30 * 1000;

/** RSASSA-PKCS1-v1_5 with SHA-256, the only algorithm Access signs with. */
const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

interface JwtHeader {
	alg?: unknown;
	kid?: unknown;
}

interface JwtClaims {
	aud?: unknown;
	email?: unknown;
	exp?: unknown;
	iss?: unknown;
	nbf?: unknown;
}

interface PublicKey extends JsonWebKey {
	kid?: string;
}

function decodeBase64url(text: string): Uint8Array<ArrayBuffer> {
	const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
	const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
	return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function decodeJsonObject(text: string): Record<string, unknown> {
	const value: unknown = JSON.parse(new TextDecoder().decode(decodeBase64url(text)));
	if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error('not a JSON object');
	return value as Record<string, unknown>;
}

interface Jwt {
	header: JwtHeader;
	claims: JwtClaims;
	/** The bytes the signature covers: the encoded header and claims. */
	signingInput: Uint8Array<ArrayBuffer>;
	signature: Uint8Array<ArrayBuffer>;
}

/** Splits and decodes a compact JWT, or gives null if it isn't one. Checks no signature. */
function parseJwt(token: string): Jwt | null {
	const parts = token.split('.');
	if (parts.length !== 3) return null;
	const [encodedHeader, encodedClaims, encodedSignature] = parts;
	try {
		return {
			header: decodeJsonObject(encodedHeader),
			claims: decodeJsonObject(encodedClaims),
			signingInput: new TextEncoder().encode(`${encodedHeader}.${encodedClaims}`),
			signature: decodeBase64url(encodedSignature)
		};
	} catch {
		return null;
	}
}

function isPublicKey(value: unknown): value is PublicKey {
	return typeof value === 'object' && value !== null && typeof (value as PublicKey).kid === 'string';
}

async function hasValidSignature(jwt: Jwt, jwk: PublicKey): Promise<boolean> {
	try {
		const key = await crypto.subtle.importKey('jwk', jwk, RS256, false, ['verify']);
		return await crypto.subtle.verify(RS256, key, jwt.signature, jwt.signingInput);
	} catch {
		return false; // not a usable RSA public key
	}
}

/** Whether the token has an expiry, and `now` is before it and not before its start. */
function isCurrent(claims: JwtClaims, now: Date): boolean {
	const nowSeconds = now.getTime() / 1000;
	if (typeof claims.exp !== 'number' || nowSeconds >= claims.exp) return false;
	return claims.nbf === undefined || (typeof claims.nbf === 'number' && nowSeconds >= claims.nbf);
}

/** The team's host name, from a bare domain or an `https://` URL, or null if it isn't one. */
function teamHost(teamDomain: string): string | null {
	const host = teamDomain
		.trim()
		.replace(/^https:\/\//i, '')
		.replace(/\/+$/, '')
		.toLowerCase();
	return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) ? host : null;
}

/** Refuses every token: Access isn't configured, so no request can be shown to come through it. */
const refuseAll: AccessVerifier = { verify: async () => null };

export function createAccessVerifier({ teamDomain, audience, fetch }: AccessVerifierOptions): AccessVerifier {
	const host = teamHost(teamDomain);
	const expectedAudience = audience.trim();
	if (!host || expectedAudience === '') return refuseAll;
	const issuer = `https://${host}`;
	const certsUrl = `${issuer}/cdn-cgi/access/certs`;

	// Only plain data is kept between requests: a Worker may not share I/O, or promises
	// settled by it, across requests.
	let cached: { keys: PublicKey[]; fetchedAt: number } | undefined;
	let lastAttempt = -Infinity;

	async function refresh(now: number): Promise<void> {
		try {
			const response = await fetch(certsUrl);
			if (!response.ok) return;
			const body: { keys?: unknown } = await response.json();
			if (Array.isArray(body.keys)) cached = { keys: body.keys.filter(isPublicKey), fetchedAt: now };
		} catch {
			// Access unreachable: no keys until a later attempt succeeds.
		} finally {
			lastAttempt = now;
		}
	}

	/** The team's current public key named `kid`, fetching the key set when it's missing or old. */
	async function publicKey(kid: unknown, now: number): Promise<PublicKey | undefined> {
		if (typeof kid !== 'string') return undefined;
		const findCachedKey = () =>
			cached && now - cached.fetchedAt < KEY_SET_MAX_AGE_MS ? cached.keys.find((key) => key.kid === kid) : undefined;

		const key = findCachedKey();
		if (key || now - lastAttempt < KEY_SET_MIN_REFRESH_INTERVAL_MS) return key;
		await refresh(now);
		return findCachedKey();
	}

	return {
		async verify(token, now) {
			const jwt = token ? parseJwt(token) : null;
			if (!jwt || jwt.header.alg !== 'RS256') return null;
			const { header, claims } = jwt;

			const jwk = await publicKey(header.kid, now.getTime());
			if (!jwk || !(await hasValidSignature(jwt, jwk))) return null;

			if (claims.iss !== issuer || !isCurrent(claims, now)) return null;
			const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
			if (!audiences.includes(expectedAudience)) return null;
			return typeof claims.email === 'string' && claims.email !== '' ? claims.email : null;
		}
	};
}
