import { cardRoom } from '#lib/server/card-room.ts';
import { weeklyContact } from '#lib/server/weekly-contact.ts';
import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** The Series number picked with `?series=`, or undefined for the default Series. */
function seriesParam(url: URL): number | undefined {
	const param = url.searchParams.get('series');
	if (param === null || param === '') return undefined;
	if (!/^\d+$/.test(param)) error(404, 'Series not found');
	return Number(param);
}

export const load: PageServerLoad = async ({ url }) => {
	const room = cardRoom();
	const seriesNumber = seriesParam(url);
	const [weeklyTournaments, series, leaderboard] = await Promise.all([
		room.listPublicWeeklyTournaments(),
		room.listSeries(),
		room.getSeriesLeaderboard(seriesNumber)
	]);
	if (seriesNumber !== undefined && !leaderboard) error(404, 'Series not found');
	return { hero: true, weeklyTournaments, contact: weeklyContact(), series, leaderboard };
};
