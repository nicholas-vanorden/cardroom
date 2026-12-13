import { dev } from '$app/env';
import type { Handle } from '@sveltejs/kit/hooks';
import { env } from 'cloudflare:workers';

/** Stands in for the Cloudflare Access identity when running locally. */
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

/**
 * Every admin request needs an Admin identity (ADR 0002). Locally that is the development
 * identity. Deployed, nothing is accepted until Cloudflare Access verification is added (#6).
 */
function adminIdentity(): string | null {
	return dev ? DEVELOPMENT_ADMIN_EMAIL : null;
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
		const adminEmail = adminIdentity();
		if (!adminEmail) return new Response('Forbidden', { status: 403 });
		event.locals.adminEmail = adminEmail;
	}
	return resolve(event);
};
