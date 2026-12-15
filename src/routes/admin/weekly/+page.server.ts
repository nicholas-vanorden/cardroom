import { cardRoom } from '#lib/server/card-room.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const room = cardRoom();
	const [weeklyTournaments, weeklyResults] = await Promise.all([
		room.listWeeklyTournaments(),
		room.listWeeklyResultsBySeries()
	]);
	return { weeklyTournaments, weeklyResults };
};
