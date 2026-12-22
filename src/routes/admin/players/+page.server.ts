import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { readPlayerForm } from '#lib/server/player-form.ts';
import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

// This page shares its route with +server.ts, the PlayerPicker's JSON endpoint. SvelteKit sends a
// browser's page request (one that prefers text/html) and this page's form actions here, and the
// picker's fetches there.

/**
 * Every Player, or those matching `?q=`, for the Admin to open and edit or merge, and the name of
 * the Player just deleted, from the URL the delete action redirected to.
 */
export const load: PageServerLoad = async ({ url }) => {
	const query = url.searchParams.get('q') ?? '';
	const deleted = url.searchParams.get('deleted') || null;
	return { query, deleted, players: await cardRoom().listPlayers(query) };
};

export const actions: Actions = {
	/** Adds a Player the Admin entered, then opens their page. */
	add: async ({ request, locals }) => {
		const values = readPlayerForm(await request.formData());
		const result = await cardRoom().addPlayer(values, new Date(), actingAdmin(locals));
		if (!result.ok) return fail(400, { values, errors: result.errors, clashes: result.clashes ?? {} });
		redirect(303, `/admin/players/${result.player.id}`);
	}
};
