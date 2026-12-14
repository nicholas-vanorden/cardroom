import { cardRoom } from '#lib/server/card-room.ts';
import { tournamentIdParam } from '#lib/server/tournament-id.ts';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const tournament = await cardRoom().getPublicTournament(tournamentIdParam(params.id));
	if (!tournament) error(404, 'Tournament not found');
	return { tournament };
};
