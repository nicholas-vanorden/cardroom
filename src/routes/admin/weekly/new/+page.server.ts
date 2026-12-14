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
	save: async ({ request }) => {
		const values = readWeeklyTournamentForm(await request.formData());
		const result = await cardRoom().addWeeklyTournament(values);
		if (!result.ok) return fail(400, { values, errors: result.errors });
		redirect(303, '/admin/weekly');
	}
};
