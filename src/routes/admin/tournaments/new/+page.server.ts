import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { blankTournamentFields, readTournamentForm } from '#lib/server/tournament-form.ts';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return { values: blankTournamentFields() };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		const values = readTournamentForm(await request.formData());
		const result = await cardRoom().createTournament(values, new Date(), actingAdmin(locals));
		if (!result.ok) return fail(400, { values, errors: result.errors });
		redirect(303, `/admin/tournaments/${result.tournament.id}`);
	}
};
