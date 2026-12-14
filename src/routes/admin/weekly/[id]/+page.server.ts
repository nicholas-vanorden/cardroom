import { cardRoom } from '#lib/server/card-room.ts';
import { readWeeklyTournamentForm } from '#lib/server/weekly-tournament-form.ts';
import { weeklyTournamentIdParam } from '#lib/server/weekly-tournament-id.ts';
import type { WeeklyTournament, WeeklyTournamentFields } from '#lib/server/cardroom/index.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

function toFields(weekly: WeeklyTournament): WeeklyTournamentFields {
	return {
		name: weekly.name,
		dayOfWeek: String(weekly.dayOfWeek),
		startTime: weekly.startTime,
		note: weekly.note
	};
}

export const load: PageServerLoad = async ({ params }) => {
	const weekly = await cardRoom().getWeeklyTournament(weeklyTournamentIdParam(params.id));
	if (!weekly) error(404, 'Weekly Tournament not found');
	return { weekly, values: toFields(weekly) };
};

export const actions: Actions = {
	save: async ({ params, request }) => {
		const values = readWeeklyTournamentForm(await request.formData());
		const result = await cardRoom().editWeeklyTournament(weeklyTournamentIdParam(params.id), values);
		if (!result.ok) {
			if ('error' in result) error(404, result.error);
			return fail(400, { values, errors: result.errors });
		}
		redirect(303, '/admin/weekly');
	},

	delete: async ({ params }) => {
		const result = await cardRoom().deleteWeeklyTournament(weeklyTournamentIdParam(params.id));
		if (!result.ok) error(404, result.error);
		redirect(303, '/admin/weekly');
	}
};
