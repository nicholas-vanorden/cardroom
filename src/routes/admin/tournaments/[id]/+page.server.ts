import { addRegistrationAction, removeRegistrationAction } from '#lib/server/admin-registration-form.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { tournamentIdParam } from '#lib/server/tournament-id.ts';
import { addCardRoomDays, cardRoomDateTime } from '#lib/time.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const id = tournamentIdParam(params.id);
	const room = cardRoom();
	const tournament = await room.getTournament(id);
	if (!tournament) error(404, 'Tournament not found');
	const [seats, postedResults, registrations] = await Promise.all([
		room.getSeats(id),
		room.getResults(id),
		room.listRegistrations(id)
	]);
	return {
		tournament,
		seats,
		registrations,
		hasResults: postedResults !== null,
		// Weekly games are the usual reason to copy, so suggest the same time a week later.
		copyStartsAt: addCardRoomDays(cardRoomDateTime(tournament.startsAt), 7)
	};
};

export const actions: Actions = {
	publish: async ({ params }) => {
		const result = await cardRoom().publishTournament(tournamentIdParam(params.id));
		if (!result.ok) return fail(400, { error: result.error });
		return { published: true };
	},

	copy: async ({ params, request }) => {
		const startsAt = (await request.formData()).get('startsAt');
		const result = await cardRoom().copyTournament(
			tournamentIdParam(params.id),
			typeof startsAt === 'string' ? startsAt : '',
			new Date()
		);
		if (!result.ok) return fail(400, { copyError: result.error, copyStartsAt: startsAt });
		redirect(303, `/admin/tournaments/${result.tournamentId}`);
	},

	cancel: async ({ params }) => {
		const result = await cardRoom().cancelTournament(tournamentIdParam(params.id), new Date());
		if (!result.ok) return fail(400, { error: result.error });
		return { cancelled: true };
	},

	delete: async ({ params }) => {
		const result = await cardRoom().deleteDraft(tournamentIdParam(params.id));
		if (!result.ok) return fail(400, { error: result.error });
		redirect(303, '/admin');
	},

	addRegistration: addRegistrationAction,
	removeRegistration: removeRegistrationAction
};
