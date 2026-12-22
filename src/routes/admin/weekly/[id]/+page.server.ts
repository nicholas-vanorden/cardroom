import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { readWeeklyTournamentForm, weeklyTournamentFields } from '#lib/server/weekly-tournament-form.ts';
import { weeklyTournamentIdParam } from '#lib/server/weekly-tournament-id.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const weekly = await cardRoom().getWeeklyTournament(weeklyTournamentIdParam(params.id));
	if (!weekly) error(404, 'Weekly Tournament not found');
	return { weekly, values: weeklyTournamentFields(weekly) };
};

export const actions: Actions = {
	save: async ({ params, request, locals }) => {
		const values = readWeeklyTournamentForm(await request.formData());
		const result = await cardRoom().editWeeklyTournament(weeklyTournamentIdParam(params.id), values, new Date(), actingAdmin(locals));
		if (!result.ok) {
			if ('error' in result) error(404, result.error);
			return fail(400, { values, errors: result.errors });
		}
		redirect(303, '/admin/weekly');
	},

	/** Retires it if it has Weekly Results, deletes it otherwise, and tells the Admin which. */
	remove: async ({ params, locals }) => {
		const result = await cardRoom().removeWeeklyTournament(weeklyTournamentIdParam(params.id), new Date(), actingAdmin(locals));
		if (!result.ok) error(404, result.error);
		redirect(303, `/admin/weekly?${new URLSearchParams({ removed: result.removed, name: result.name })}`);
	},

	restore: async ({ params, locals }) => {
		const id = weeklyTournamentIdParam(params.id);
		const result = await cardRoom().restoreWeeklyTournament(id, new Date(), actingAdmin(locals));
		if (!result.ok) {
			if (!(await cardRoom().getWeeklyTournament(id))) error(404, result.error);
			return fail(400, { restoreError: result.error });
		}
		redirect(303, '/admin/weekly');
	}
};
