import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import { playerFields, readPlayerForm } from '#lib/server/player-form.ts';
import { playerIdParam } from '#lib/server/player-id.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** A Player's details to edit, and the other Players matching `?find=` to merge them into. */
export const load: PageServerLoad = async ({ params, url }) => {
	const player = await cardRoom().getPlayer(playerIdParam(params.id));
	if (!player) error(404, 'Player not found');
	const find = url.searchParams.get('find') ?? '';
	const candidates = find.trim() === '' ? [] : await cardRoom().listPlayers(find);
	return { player, values: playerFields(player), find, candidates: candidates.filter((p) => p.id !== player.id) };
};

export const actions: Actions = {
	save: async ({ params, request, locals }) => {
		const values = readPlayerForm(await request.formData());
		const result = await cardRoom().updatePlayer(playerIdParam(params.id), values, new Date(), actingAdmin(locals));
		if (!result.ok) {
			if ('error' in result) error(404, result.error);
			return fail(400, { values, errors: result.errors, clashes: result.clashes ?? {} });
		}
		return { saved: true };
	},

	/** Merges this Player, the duplicate, into the Player chosen as the survivor. */
	merge: async ({ params, request, locals }) => {
		const survivorParam = (await request.formData()).get('survivorId');
		const survivorId = typeof survivorParam === 'string' && /^\d+$/.test(survivorParam) ? Number(survivorParam) : null;
		if (survivorId === null) return fail(400, { mergeError: 'Choose a Player to merge into.' });
		const result = await cardRoom().mergePlayers(playerIdParam(params.id), survivorId, new Date(), actingAdmin(locals));
		if (!result.ok) return fail(400, { mergeError: result.error });
		redirect(303, `/admin/players/${survivorId}`);
	},

	/** Deletes this Player, or shows why they can't be deleted, and tells the Players list which Player went. */
	delete: async ({ params, locals }) => {
		const id = playerIdParam(params.id);
		const result = await cardRoom().deletePlayer(id, new Date(), actingAdmin(locals));
		if (!result.ok) {
			if (!(await cardRoom().getPlayer(id))) error(404, result.error);
			return fail(400, { deleteError: result.error });
		}
		redirect(303, `/admin/players?${new URLSearchParams({ deleted: result.name })}`);
	}
};
