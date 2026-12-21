import { cardRoom } from '#lib/server/card-room.ts';
import { tournamentIdParam } from '#lib/server/tournament-id.ts';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const result = await cardRoom().getPublicResult(tournamentIdParam(params.id));
	if (!result) error(404, 'Result not found');
	return { result };
};
