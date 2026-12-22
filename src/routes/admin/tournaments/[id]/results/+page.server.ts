import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { readResultsForm } from '#lib/server/results-form.ts';
import { tournamentIdParam } from '#lib/server/tournament-id.ts';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const id = tournamentIdParam(params.id);
	const room = cardRoom();
	const tournament = await room.getTournament(id);
	if (!tournament) error(404, 'Tournament not found');
	const [sheet, result] = await Promise.all([room.getResultSheet(id), room.getResults(id)]);
	return { tournament, sheet, result };
};

export const actions: Actions = {
	save: async ({ params, request, locals }) => {
		const entries = readResultsForm(await request.formData());
		const result = await cardRoom().saveResults(tournamentIdParam(params.id), entries, new Date(), actingAdmin(locals));
		if (!result.ok) return fail(400, { error: result.error, entryErrors: result.entryErrors });
		return { saved: true };
	},

	remove: async ({ params, locals }) => {
		await cardRoom().removeResults(tournamentIdParam(params.id), new Date(), actingAdmin(locals));
		return { removed: true };
	}
};
