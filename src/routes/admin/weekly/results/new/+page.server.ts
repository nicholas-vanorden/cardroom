import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { readWeeklyResultForm } from '#lib/server/weekly-result-form.ts';
import { cardRoomDate } from '#lib/time.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const room = cardRoom();
	const now = new Date();
	const weeklyTournaments = await room.listWeeklyTournamentChoices(null);
	const defaultDates: Record<number, string> = {};
	for (const weekly of weeklyTournaments) {
		defaultDates[weekly.id] = (await room.defaultWeeklyResultDate(weekly.id, now))!;
	}
	const first = weeklyTournaments[0];
	return {
		weeklyTournaments,
		defaultDates,
		today: cardRoomDate(now),
		initial: {
			weeklyTournamentId: first ? String(first.id) : '',
			date: first ? defaultDates[first.id] : '',
			players: []
		}
	};
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		const result = await cardRoom().saveWeeklyResult(null, readWeeklyResultForm(await request.formData()), new Date(), actingAdmin(locals));
		if (!result.ok) {
			if ('error' in result) error(404, result.error);
			return fail(400, { errors: result.errors, placeErrors: result.placeErrors });
		}
		redirect(303, '/admin/weekly');
	}
};
