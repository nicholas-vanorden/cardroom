import { dev } from '$app/env';
import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { env } from 'cloudflare:workers';
import { createAccessVerifier, type AccessVerifier } from '#lib/server/access.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { logServerError } from '#lib/server/error-log.ts';

/** Stands in for the Cloudflare Access identity under `vite dev`, and nowhere else. */
const DEVELOPMENT_ADMIN_EMAIL = 'admin@localhost';

function isUnderAdmin(path: string): boolean {
	return path === '/admin' || path.startsWith('/admin/');
}

/**
 * Whether a request reaches the admin area. SvelteKit matches routes on the decoded path,
 * so the raw URL alone isn't enough: `/%61dmin` would slip past a check on it.
 */
function isAdminRequest(routeId: string | null, pathname: string): boolean {
	if (routeId !== null && isUnderAdmin(routeId)) return true;
	try {
		return isUnderAdmin(decodeURIComponent(pathname).toLowerCase());
	} catch {
		return true; // a path that can't be decoded gets no benefit of the doubt
	}
}

let accessVerifier: AccessVerifier | undefined;

/**
 * Every admin request needs an Admin identity (ADR 0002). Under `vite dev` that is the development
 * identity. Built (deployed, or `vite preview`), it is the email in the Cloudflare Access token,
 * and nothing at all if Access isn't configured.
 */
async function adminIdentity(request: Request): Promise<string | null> {
	if (dev) return DEVELOPMENT_ADMIN_EMAIL;
	accessVerifier ??= createAccessVerifier({
		teamDomain: env.ACCESS_TEAM_DOMAIN ?? '',
		audience: env.ACCESS_AUDIENCE ?? '',
		// Wrapped: Workers refuses a `fetch` called with any `this` but the global scope.
		fetch: (input, init) => fetch(input, init)
	});
	return accessVerifier.verify(request.headers.get('Cf-Access-Jwt-Assertion'), new Date());
}

let localMigrations: Promise<void> | undefined;

/** In development, brings the local database up to date before the first request. */
function migrateLocalDatabase(): Promise<void> {
	localMigrations ??= import('#lib/server/dev-migrations.ts')
		.then(({ applyDevMigrations }) => applyDevMigrations(env.DB))
		.catch((e) => {
			localMigrations = undefined;
			throw e;
		});
	return localMigrations;
}

export const handle: Handle = async ({ event, resolve }) => {
	if (dev) await migrateLocalDatabase();

	if (isAdminRequest(event.route.id, event.url.pathname)) {
		const adminEmail = await adminIdentity(event.request);
		if (!adminEmail) return new Response('Forbidden', { status: 403 });
		event.locals.adminEmail = adminEmail;
	}
	return resolve(event);
};

/**
 * Records an unexpected error (one the app didn't throw on purpose with `error()`) in the Log.
 * SvelteKit still shows its generic error page; recording never gets in the way of that.
 */
export const handleError: HandleServerError = async ({ kind, error, event }) => {
	if (kind !== 'unknown') return;
	console.error(error);
	await logServerError(
		(entry) => cardRoom().record(entry),
		error,
		{ method: event.request.method, pathname: event.url.pathname, params: event.params },
		new Date()
	);
};
