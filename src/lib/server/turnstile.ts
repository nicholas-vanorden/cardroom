import { dev } from '$app/env';
import { env } from 'cloudflare:workers';

/** Turnstile's test secret, which accepts every token. Used locally when no secret is set. */
const DEVELOPMENT_SECRET = '1x0000000000000000000000000000000AA';

/**
 * Turnstile's always-passing test site key. The real site key only works on the widget's own
 * hostnames, so `npm run dev` on localhost uses this instead.
 */
const DEVELOPMENT_SITE_KEY = '1x00000000000000000000AA';

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** The Turnstile site key for the registration form's widget: the test key under `npm run dev`. */
export function turnstileSiteKey(): string {
	return dev ? DEVELOPMENT_SITE_KEY : env.TURNSTILE_SITE_KEY;
}

/**
 * Verifies a Cloudflare Turnstile token with Cloudflare, so a bot can't register (spec #3).
 * Deployed without a secret, every token is refused rather than let through.
 */
export async function verifyTurnstile(token: FormDataEntryValue | null, remoteIp: string): Promise<boolean> {
	const secret = env.TURNSTILE_SECRET_KEY || (dev ? DEVELOPMENT_SECRET : '');
	if (!secret || typeof token !== 'string' || token === '') return false;

	const body = new FormData();
	body.append('secret', secret);
	body.append('response', token);
	if (remoteIp) body.append('remoteip', remoteIp);
	try {
		const response = await fetch(SITEVERIFY_URL, { method: 'POST', body });
		if (!response.ok) return false;
		const outcome: { success?: boolean } = await response.json();
		return outcome.success === true;
	} catch {
		return false;
	}
}
