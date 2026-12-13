import { cardRoom } from '#lib/server/card-room.ts';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const id = Number(params.id);
	const tournament = Number.isInteger(id) ? await cardRoom().getPublicTournament(id) : null;
	if (!tournament) error(404, 'Tournament not found');
	return { tournament };
};
