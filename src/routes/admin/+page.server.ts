import { cardRoom } from '#lib/server/card-room.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	return {
		tournaments: await cardRoom().listTournaments(),
		// The name of the Tournament just deleted, from the URL the delete action redirected to.
		deleted: url.searchParams.get('deleted')
	};
};
