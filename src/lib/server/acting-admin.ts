import { error } from '@sveltejs/kit';

/**
 * The email of the Admin making this request, which Admin actions pass to the domain module for
 * the Log (ADR 0009). The handle hook sets it on every admin route, so it's missing only if a
 * route outside /admin tries to act as an Admin.
 */
export function actingAdmin(locals: App.Locals): string {
	if (!locals.adminEmail) error(403, 'Forbidden');
	return locals.adminEmail;
}
