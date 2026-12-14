import { error } from '@sveltejs/kit';

/** Reads a Tournament ID from a route parameter; anything that isn't a whole number is a 404. */
export function tournamentIdParam(param: string): number {
	const id = Number(param);
	if (!Number.isInteger(id)) error(404, 'Tournament not found');
	return id;
}
