import { cardRoom } from '#lib/server/card-room.ts';
import { env } from 'cloudflare:workers';
import type { PageServerLoad } from './$types';

/** Who to call or text to reserve a seat, from deployment configuration. Null if either part is missing. */
function reserveSeatContact(): { name: string; number: string } | null {
	const name = env.WEEKLY_CONTACT_NAME?.trim();
	const number = env.WEEKLY_CONTACT_NUMBER?.trim();
	return name && number ? { name, number } : null;
}

export const load: PageServerLoad = async () => {
	return {
		weeklyTournaments: await cardRoom().listPublicWeeklyTournaments(),
		contact: reserveSeatContact()
	};
};
