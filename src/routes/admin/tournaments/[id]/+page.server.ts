import { cardRoom } from '#lib/server/card-room.ts';
import { tournamentIdParam } from '#lib/server/tournament-id.ts';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const tournament = await cardRoom().getTournament(tournamentIdParam(params.id));
	if (!tournament) error(404, 'Tournament not found');
	return { tournament };
};

export const actions: Actions = {
	publish: async ({ params }) => {
		const result = await cardRoom().publishTournament(tournamentIdParam(params.id));
		if (!result.ok) return fail(400, { error: result.error });
		return { published: true };
	}
};
