import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { readTournamentForm, tournamentFormValues } from '#lib/server/tournament-form.ts';
import { tournamentIdParam } from '#lib/server/tournament-id.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const id = tournamentIdParam(params.id);
	const room = cardRoom();
	const tournament = await room.getTournament(id);
	if (!tournament) error(404, 'Tournament not found');
	if (tournament.status === 'cancelled') redirect(303, `/admin/tournaments/${id}`);
	return { tournament, values: tournamentFormValues(tournament), seats: await room.getSeats(id) };
};

export const actions: Actions = {
	default: async ({ params, request, locals }) => {
		const id = tournamentIdParam(params.id);
		const values = readTournamentForm(await request.formData());
		const result = await cardRoom().updateTournament(id, values, new Date(), actingAdmin(locals));
		if (!result.ok) {
			return 'errors' in result ? fail(400, { values, errors: result.errors }) : fail(400, { values, error: result.error });
		}
		redirect(303, `/admin/tournaments/${id}`);
	}
};
