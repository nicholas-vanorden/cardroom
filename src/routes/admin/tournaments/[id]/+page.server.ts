import { addRegistrationAction, removeRegistrationAction } from '#lib/server/admin-registration-form.ts';
import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { tournamentIdParam } from '#lib/server/tournament-id.ts';
import { copyStartSuggestion } from '#lib/time.ts';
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
		copyStartsAt: copyStartSuggestion(tournament.startsAt)
	};
};

export const actions: Actions = {
	publish: async ({ params, locals }) => {
		const result = await cardRoom().publishTournament(tournamentIdParam(params.id), new Date(), actingAdmin(locals));
		if (!result.ok) return fail(400, { error: result.error });
		return { published: true };
	},

	copy: async ({ params, request, locals }) => {
		const startsAt = (await request.formData()).get('startsAt');
		const result = await cardRoom().copyTournament(
			tournamentIdParam(params.id),
			typeof startsAt === 'string' ? startsAt : '',
			new Date(),
			actingAdmin(locals)
		);
		if (!result.ok) return fail(400, { copyError: result.error, copyStartsAt: startsAt });
		redirect(303, `/admin/tournaments/${result.tournamentId}`);
	},

	cancel: async ({ params, locals }) => {
		const result = await cardRoom().cancelTournament(tournamentIdParam(params.id), new Date(), actingAdmin(locals));
		if (!result.ok) return fail(400, { error: result.error });
		return { cancelled: true };
	},

	delete: async ({ params, locals }) => {
		const result = await cardRoom().deleteTournament(tournamentIdParam(params.id), new Date(), actingAdmin(locals));
		if (!result.ok) return fail(400, { error: result.error });
		redirect(303, `/admin?${new URLSearchParams({ deleted: result.name })}`);
	},

	addRegistration: addRegistrationAction,
	removeRegistration: removeRegistrationAction
};
