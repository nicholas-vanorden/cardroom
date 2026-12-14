import { error } from '@sveltejs/kit';

/** Reads a Weekly Tournament ID from a route parameter; anything that isn't a whole number is a 404. */
export function weeklyTournamentIdParam(param: string): number {
	const id = Number(param);
	if (!Number.isInteger(id)) error(404, 'Weekly Tournament not found');
	return id;
}
