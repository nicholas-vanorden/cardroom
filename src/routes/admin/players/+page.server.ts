import { cardRoom } from '#lib/server/card-room.ts';
import type { PageServerLoad } from './$types';

// This page shares its route with +server.ts, the PlayerPicker's JSON endpoint. SvelteKit sends a
// browser's page request (one that prefers text/html) here, and the picker's fetches there.

/** Every Player, or those matching `?q=`, for the Admin to open and edit or merge. */
export const load: PageServerLoad = async ({ url }) => {
	const query = url.searchParams.get('q') ?? '';
	return { query, players: await cardRoom().listPlayers(query) };
};
