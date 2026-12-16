import { error } from '@sveltejs/kit';

/** Reads a Player ID from a route parameter; anything that isn't a whole number is a 404. */
export function playerIdParam(param: string): number {
	const id = Number(param);
	if (!Number.isInteger(id)) error(404, 'Player not found');
	return id;
}
