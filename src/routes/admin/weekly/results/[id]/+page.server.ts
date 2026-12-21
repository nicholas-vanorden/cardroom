import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { readWeeklyResultForm } from '#lib/server/weekly-result-form.ts';
import { weeklyResultIdParam } from '#lib/server/weekly-result-id.ts';
import { cardRoomDate } from '#lib/time.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const room = cardRoom();
	const id = weeklyResultIdParam(params.id);
	const weeklyResult = await room.getWeeklyResult(id);
	if (!weeklyResult) error(404, 'Weekly Result not found');
	return {
		weeklyResult,
		weeklyTournaments: await room.listWeeklyTournamentChoices(id),
		today: cardRoomDate(new Date()),
		initial: {
			weeklyTournamentId: String(weeklyResult.weeklyTournament.id),
			date: weeklyResult.date,
			players: weeklyResult.players.map((p) => ({ player: p.player, place: p.place === null ? '' : String(p.place) }))
		}
	};
};

export const actions: Actions = {
	save: async ({ params, request, locals }) => {
		const outcome = await cardRoom().saveWeeklyResult(
			weeklyResultIdParam(params.id),
			readWeeklyResultForm(await request.formData()),
			new Date(),
			actingAdmin(locals)
		);
		if (!outcome.ok) {
			if ('error' in outcome) error(404, outcome.error);
			return fail(400, { errors: outcome.errors, placeErrors: outcome.placeErrors });
		}
		redirect(303, '/admin/weekly');
	},

	delete: async ({ params, locals }) => {
		const outcome = await cardRoom().deleteWeeklyResult(weeklyResultIdParam(params.id), new Date(), actingAdmin(locals));
		if (!outcome.ok) error(404, outcome.error);
		redirect(303, '/admin/weekly');
	}
};
