import { cardRoom } from '#lib/server/card-room.ts';
import type { PageServerLoad } from './$types';

/** The year picked in the selector, or null for all time (also when it isn't a year at all). */
function pickedYear(url: URL): number | null {
	const year = url.searchParams.get('year')?.trim() ?? '';
	return /^\d{4}$/.test(year) ? Number(year) : null;
}

export const load: PageServerLoad = async ({ url }) => {
	return { leaderboard: await cardRoom().getLeaderboard(pickedYear(url)) };
};
