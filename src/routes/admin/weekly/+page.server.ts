import { cardRoom } from '#lib/server/card-room.ts';
import type { RemoveWeeklyTournamentOutcome } from '#lib/server/cardroom/index.ts';
import type { PageServerLoad } from './$types';

/** What the remove action just did, from the URL it redirected to, so the Admin is told which. */
function removal(url: URL): { removed: RemoveWeeklyTournamentOutcome; name: string } | null {
	const removed = url.searchParams.get('removed');
	const name = url.searchParams.get('name');
	return (removed === 'retired' || removed === 'deleted') && name ? { removed, name } : null;
}

export const load: PageServerLoad = async ({ url }) => {
	const room = cardRoom();
	const [weeklyTournaments, weeklyResults] = await Promise.all([
		room.listWeeklyTournaments(),
		room.listWeeklyResultsBySeries()
	]);
	return { weeklyTournaments, weeklyResults, removal: removal(url) };
};
