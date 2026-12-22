import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { fail } from '@sveltejs/kit';
import type { RemoveWeeklyTournamentOutcome } from '#lib/server/cardroom/index.ts';
import type { Actions, PageServerLoad } from './$types';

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

export const actions: Actions = {
	endSeries: async ({ locals }) => {
		const outcome = await cardRoom().endCurrentSeries(new Date(), actingAdmin(locals));
		if (!outcome.ok) return fail(409, { seriesError: outcome.error });
	},

	reopenSeries: async ({ request, locals }) => {
		const id = Number((await request.formData()).get('seriesId'));
		if (!Number.isInteger(id)) return fail(400, { seriesError: 'Series not found.' });
		const outcome = await cardRoom().reopenSeries(id, new Date(), actingAdmin(locals));
		if (!outcome.ok) return fail(409, { seriesError: outcome.error });
	}
};
