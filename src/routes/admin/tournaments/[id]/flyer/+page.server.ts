import { registerUrl } from '#lib/flyer.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { qrCodeSvg } from '#lib/server/qr.ts';
import { tournamentIdParam } from '#lib/server/tournament-id.ts';
import { weeklyContact } from '#lib/server/weekly-contact.ts';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** The Flyer of a Published Tournament. Drafts and Cancelled Tournaments have none. */
export const load: PageServerLoad = async ({ params, url }) => {
	const id = tournamentIdParam(params.id);
	const tournament = await cardRoom().getPublicTournament(id);
	if (!tournament || tournament.status !== 'published') error(404, 'Tournament not found');
	const register = registerUrl(url.origin, id);
	return {
		tournament,
		registerUrl: register,
		qr: qrCodeSvg(register),
		contact: weeklyContact()
	};
};
