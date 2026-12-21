import { cardRoom } from '#lib/server/card-room.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const room = cardRoom();
	const tournaments = await room.listSchedule(new Date());
	const schedule = await Promise.all(
		tournaments.map(async (tournament) => ({ ...tournament, seats: await room.getSeats(tournament.id) }))
	);
	return { hero: true, schedule };
};
