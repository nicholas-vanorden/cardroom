import { cardRoom } from '#lib/server/card-room.ts';
import { error } from '@sveltejs/kit';
import { env } from 'cloudflare:workers';
import type { PageServerLoad } from './$types';

/** Who to call or text to reserve a seat, from deployment configuration. Null if either part is missing. */
function reserveSeatContact(): { name: string; number: string } | null {
	const name = env.WEEKLY_CONTACT_NAME?.trim();
	const number = env.WEEKLY_CONTACT_NUMBER?.trim();
	return name && number ? { name, number } : null;
}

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
	return { weeklyTournaments, contact: reserveSeatContact(), series, leaderboard };
};
