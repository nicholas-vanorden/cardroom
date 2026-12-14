import { cardRoom } from '#lib/server/card-room.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	return { tournaments: await cardRoom().listTournaments() };
};
