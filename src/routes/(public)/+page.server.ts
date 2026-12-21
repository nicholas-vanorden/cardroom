import { redirect } from '@sveltejs/kit';
import { cardRoom } from '#lib/server/card-room.ts';
import type { PageServerLoad } from './$types';

/**
 * `/` has no page of its own: it sends visitors to the Schedule while any Tournament is
 * taking online Registrations, and to the Weekly Tournaments otherwise. The redirect is
 * temporary (307), since where `/` leads changes over time.
 */
export const load: PageServerLoad = async () => {
	const open = await cardRoom().hasOpenRegistration(new Date());
	redirect(307, open ? '/schedule' : '/weekly-tournaments');
};
