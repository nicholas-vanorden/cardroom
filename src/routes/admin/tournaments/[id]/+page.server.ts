import { cardRoom } from '#lib/server/card-room.ts';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

function tournamentId(param: string): number {
	const id = Number(param);
	if (!Number.isInteger(id)) error(404, 'Tournament not found');
	return id;
}

export const load: PageServerLoad = async ({ params }) => {
	const tournament = await cardRoom().getTournament(tournamentId(params.id));
	if (!tournament) error(404, 'Tournament not found');
	return { tournament };
};

export const actions: Actions = {
	publish: async ({ params }) => {
		const result = await cardRoom().publishTournament(tournamentId(params.id), new Date());
		if (!result.ok) return fail(400, { error: result.error });
		return { published: true };
	}
};
