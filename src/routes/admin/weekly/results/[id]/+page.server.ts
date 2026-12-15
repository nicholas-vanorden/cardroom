import { cardRoom } from '#lib/server/card-room.ts';
import { readWeeklyResultForm } from '#lib/server/weekly-result-form.ts';
import { weeklyResultIdParam } from '#lib/server/weekly-result-id.ts';
import { cardRoomDate } from '#lib/time.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const room = cardRoom();
	const result = await room.getWeeklyResult(weeklyResultIdParam(params.id));
	if (!result) error(404, 'Weekly Result not found');
	return {
		result,
		weeklyTournaments: await room.listWeeklyTournaments(),
		today: cardRoomDate(new Date()),
		initial: {
			weeklyTournamentId: String(result.weeklyTournament.id),
			date: result.date,
			players: result.players.map((p) => ({ player: p.player, place: p.place === null ? '' : String(p.place) }))
		}
	};
};

export const actions: Actions = {
	save: async ({ params, request }) => {
		const result = await cardRoom().saveWeeklyResult(
			weeklyResultIdParam(params.id),
			readWeeklyResultForm(await request.formData()),
			new Date()
		);
		if (!result.ok) {
			if ('error' in result) error(404, result.error);
			return fail(400, { errors: result.errors, placeErrors: result.placeErrors });
		}
		redirect(303, '/admin/weekly');
	},

	delete: async ({ params }) => {
		const result = await cardRoom().deleteWeeklyResult(weeklyResultIdParam(params.id));
		if (!result.ok) error(404, result.error);
		redirect(303, '/admin/weekly');
	}
};
