import { cardRoom } from '#lib/server/card-room.ts';
import { readRegistrationForm } from '#lib/server/registration-form.ts';
import { tournamentIdParam } from '#lib/server/tournament-id.ts';
import { turnstileSiteKey, verifyTurnstile } from '#lib/server/turnstile.ts';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const id = tournamentIdParam(params.id);
	const room = cardRoom();
	const tournament = await room.getPublicTournament(id);
	if (!tournament) error(404, 'Tournament not found');
	return {
		tournament,
		seats: await room.getSeats(id),
		registrants: await room.getPublicRegistrants(id),
		registrationOpen: await room.isRegistrationOpen(id, new Date()),
		turnstileSiteKey: turnstileSiteKey()
	};
};

export const actions: Actions = {
	register: async ({ params, request, getClientAddress }) => {
		const id = tournamentIdParam(params.id);
		const form = await request.formData();
		const values = readRegistrationForm(form);

		if (!(await verifyTurnstile(form.get('cf-turnstile-response'), getClientAddress()))) {
			return fail(400, { values, botCheckFailed: true });
		}

		const result = await cardRoom().register(id, values, new Date());
		switch (result.outcome) {
			case 'invalid':
				return fail(400, { values, errors: result.errors });
			case 'closed':
				return fail(409, { values, closed: true });
			default:
				return { registered: result };
		}
	}
};
