import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import {
	blankWeeklyTournamentFields,
	readWeeklyTournamentForm
} from '#lib/server/weekly-tournament-form.ts';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	return { values: blankWeeklyTournamentFields() };
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		const values = readWeeklyTournamentForm(await request.formData());
		const result = await cardRoom().addWeeklyTournament(values, new Date(), actingAdmin(locals));
		if (!result.ok) return fail(400, { values, errors: result.errors });
		redirect(303, '/admin/weekly');
	}
};
