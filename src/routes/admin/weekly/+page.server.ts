import { cardRoom } from '#lib/server/card-room.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const room = cardRoom();
	const [weeklyTournaments, weeklyResults] = await Promise.all([
		room.listWeeklyTournaments(),
		room.listWeeklyResultsBySeries()
	]);
	// Set by the remove action, to tell the Admin whether the Weekly Tournament was retired or deleted.
	const retired = url.searchParams.get('retired');
	const deleted = url.searchParams.get('deleted');
	return { weeklyTournaments, weeklyResults, retired, deleted };
};
