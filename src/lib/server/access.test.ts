import { describe, expect, it } from 'vitest';
import { createAccessVerifier } from './access.ts';

const teamDomain = 'eureka-cardroom.cloudflareaccess.com';
const issuer = `https://${teamDomain}`;
const certsUrl = `${issuer}/cdn-cgi/access/certs`;
const audience = 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2';

/** 11:00 AM MST on Dec 10, 2026. */
const now = new Date('2026-12-10T18:00:00Z');
const seconds = (date: Date) => Math.floor(date.getTime() / 1000);

interface SigningKey {
	kid: string;
	privateKey: CryptoKey;
	publicJwk: JsonWebKey & { kid: string };
}

async function signingKey(kid: string): Promise<SigningKey> {
	const pair = (await crypto.subtle.generateKey(
		{ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
		true,
		['sign', 'verify']
	)) as CryptoKeyPair;
	const jwk = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as JsonWebKey;
	return { kid, privateKey: pair.privateKey, publicJwk: { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', use: 'sig', kid } };
}

function base64url(bytes: Uint8Array): string {
	let binary = '';
	for (const byte of bytes) binary += String.fromCharCode(byte);
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const encodeJson = (value: unknown) => base64url(new TextEncoder().encode(JSON.stringify(value)));

/** The claims of an Access application token for an Admin, valid at `now`. */
function adminClaims(overrides: Record<string, unknown> = {}): Record<string, unknown> {
	return {
		aud: [audience],
		email: 'dealer@example.com',
		exp: seconds(now) + 3600,
		iat: seconds(now) - 60,
		nbf: seconds(now) - 60,
		iss: issuer,
		type: 'app',
		sub: '7335d417-61da-459d-899c-0a01c76a2f94',
		...overrides
	};
}

async function sign(
	key: SigningKey,
	claims: Record<string, unknown>,
	header: Record<string, unknown> = { alg: 'RS256', kid: key.kid, typ: 'JWT' }
): Promise<string> {
	const input = `${encodeJson(header)}.${encodeJson(claims)}`;
	const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key.privateKey, new TextEncoder().encode(input));
	return `${input}.${base64url(new Uint8Array(signature))}`;
}

/** Serves the team's public keys the way Access does, and counts the requests. */
function accessCerts(...keys: SigningKey[]) {
	const served = { keys: keys.map((key) => key.publicJwk) };
	const requests: string[] = [];
	const fetch = async (input: RequestInfo | URL) => {
		const url = input instanceof Request ? input.url : String(input);
		requests.push(url);
		if (url !== certsUrl) return new Response('Not found', { status: 404 });
		return Response.json(served);
	};
	return { fetch: fetch as typeof globalThis.fetch, requests, served };
}

describe('verifying the Cloudflare Access identity', () => {
	it("accepts a valid Access token and gives the Admin's email", async () => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(key).fetch });

		const email = await verifier.verify(await sign(key, adminClaims()), now);

		expect(email).toBe('dealer@example.com');
	});

	it("refuses a token issued for another Access application's audience", async () => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(key).fetch });

		const token = await sign(key, adminClaims({ aud: ['some-other-application'] }));

		expect(await verifier.verify(token, now)).toBeNull();
	});

	it("refuses a token issued by another Access team", async () => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(key).fetch });

		const token = await sign(key, adminClaims({ iss: 'https://someone-else.cloudflareaccess.com' }));

		expect(await verifier.verify(token, now)).toBeNull();
	});

	it('refuses a token from the moment it expires', async () => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(key).fetch });
		const token = await sign(key, adminClaims({ exp: seconds(now) + 60 }));

		expect(await verifier.verify(token, new Date(now.getTime() + 59_000))).toBe('dealer@example.com');
		expect(await verifier.verify(token, new Date(now.getTime() + 60_000))).toBeNull();
	});

	it('refuses a token with no expiry', async () => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(key).fetch });

		const token = await sign(key, adminClaims({ exp: undefined }));

		expect(await verifier.verify(token, now)).toBeNull();
	});

	it('refuses a token before it becomes valid', async () => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(key).fetch });

		const token = await sign(key, adminClaims({ nbf: seconds(now) + 60 }));

		expect(await verifier.verify(token, now)).toBeNull();
	});

	it("refuses a token signed with a key that isn't one of the team's", async () => {
		const teamKey = await signingKey('key-1');
		const forgersKey = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(teamKey).fetch });

		const token = await sign(forgersKey, adminClaims());

		expect(await verifier.verify(token, now)).toBeNull();
	});

	it('refuses a token whose claims were changed after signing', async () => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(key).fetch });
		const [header, , signature] = (await sign(key, adminClaims())).split('.');

		const token = `${header}.${encodeJson(adminClaims({ email: 'intruder@example.com' }))}.${signature}`;

		expect(await verifier.verify(token, now)).toBeNull();
	});

	it("refuses a token that doesn't name RS256 as its algorithm", async () => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(key).fetch });

		const token = await sign(key, adminClaims(), { alg: 'none', kid: 'key-1', typ: 'JWT' });

		expect(await verifier.verify(token, now)).toBeNull();
	});

	it.each([
		['no token', null],
		['an empty token', ''],
		['something that is not a JWT', 'not-a-jwt'],
		['undecodable parts', '%%%.%%%.%%%'],
		['parts that are not JSON', `${base64url(new Uint8Array([1, 2, 3]))}.e30.c2ln`],
		['too many parts', 'e30.e30.c2ln.e30']
	])('refuses %s', async (_, token) => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(key).fetch });

		expect(await verifier.verify(token, now)).toBeNull();
	});

	it('refuses a token for an identity without an email, such as a service token', async () => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: accessCerts(key).fetch });

		const token = await sign(key, adminClaims({ email: undefined, common_name: 'deploy-bot.access' }));

		expect(await verifier.verify(token, now)).toBeNull();
	});
});

describe('Access configuration', () => {
	it.each([
		['the team domain', { teamDomain: '', audience }],
		['the audience', { teamDomain, audience: '' }]
	])('refuses every token, without contacting Access, when %s is missing', async (_, config) => {
		const key = await signingKey('key-1');
		const certs = accessCerts(key);
		const verifier = createAccessVerifier({ ...config, fetch: certs.fetch });

		expect(await verifier.verify(await sign(key, adminClaims({ aud: [''] })), now)).toBeNull();
		expect(certs.requests).toEqual([]);
	});

	it('accepts the team domain written as a URL', async () => {
		const key = await signingKey('key-1');
		const verifier = createAccessVerifier({ teamDomain: `${issuer}/`, audience, fetch: accessCerts(key).fetch });

		expect(await verifier.verify(await sign(key, adminClaims()), now)).toBe('dealer@example.com');
	});
});

describe("the team's public keys", () => {
	it('are fetched once and reused for later requests', async () => {
		const key = await signingKey('key-1');
		const certs = accessCerts(key);
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: certs.fetch });
		const token = await sign(key, adminClaims());

		await verifier.verify(token, now);
		await verifier.verify(token, new Date(now.getTime() + 60_000));

		expect(certs.requests).toEqual([certsUrl]);
	});

	it('are fetched again when a token names a key that was rotated in', async () => {
		const oldKey = await signingKey('key-1');
		const newKey = await signingKey('key-2');
		const certs = accessCerts(oldKey);
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: certs.fetch });
		await verifier.verify(await sign(oldKey, adminClaims()), now);

		certs.served.keys = [oldKey.publicJwk, newKey.publicJwk];
		const email = await verifier.verify(await sign(newKey, adminClaims()), new Date(now.getTime() + 60_000));

		expect(email).toBe('dealer@example.com');
		expect(certs.requests).toEqual([certsUrl, certsUrl]);
	});

	it('are not fetched again and again for tokens naming unknown keys', async () => {
		const key = await signingKey('key-1');
		const unknownKey = await signingKey('no-such-key');
		const certs = accessCerts(key);
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: certs.fetch });
		const token = await sign(unknownKey, adminClaims());

		for (let i = 0; i < 5; i++) expect(await verifier.verify(token, new Date(now.getTime() + i * 1000))).toBeNull();

		expect(certs.requests).toEqual([certsUrl]);
	});

	it('stop being trusted once they are removed from the set', async () => {
		const oldKey = await signingKey('key-1');
		const newKey = await signingKey('key-2');
		const certs = accessCerts(oldKey, newKey);
		const verifier = createAccessVerifier({ teamDomain, audience, fetch: certs.fetch });
		const tokenFromOldKey = await sign(oldKey, adminClaims({ exp: seconds(now) + 24 * 3600 }));
		await verifier.verify(tokenFromOldKey, now);

		certs.served.keys = [newKey.publicJwk];
		const aDayLater = new Date(now.getTime() + 24 * 3600_000 - 1000);

		expect(await verifier.verify(tokenFromOldKey, aDayLater)).toBeNull();
	});

	it('refuse every token while Access cannot be reached, then recover', async () => {
		const key = await signingKey('key-1');
		const certs = accessCerts(key);
		let reachable = false;
		const fetch = (async (input: RequestInfo | URL) => {
			if (!reachable) throw new TypeError('Network connection lost.');
			return certs.fetch(input);
		}) as typeof globalThis.fetch;
		const verifier = createAccessVerifier({ teamDomain, audience, fetch });
		const token = await sign(key, adminClaims());

		expect(await verifier.verify(token, now)).toBeNull();
		reachable = true;
		expect(await verifier.verify(token, new Date(now.getTime() + 60_000))).toBe('dealer@example.com');
	});

	it('refuse every token when Access answers with an error', async () => {
		const key = await signingKey('key-1');
		const fetch = (async () => new Response('Bad gateway', { status: 502 })) as unknown as typeof globalThis.fetch;
		const verifier = createAccessVerifier({ teamDomain, audience, fetch });

		expect(await verifier.verify(await sign(key, adminClaims()), now)).toBeNull();
	});
});
