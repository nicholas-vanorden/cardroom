import { error } from '@sveltejs/kit';

/** Reads a Weekly Result ID from a route parameter; anything that isn't a whole number is a 404. */
export function weeklyResultIdParam(param: string): number {
	const id = Number(param);
	if (!Number.isInteger(id)) error(404, 'Weekly Result not found');
	return id;
}
