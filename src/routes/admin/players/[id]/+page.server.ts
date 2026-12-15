import { cardRoom } from '#lib/server/card-room.ts';
import type { PlayerFields } from '#lib/server/cardroom/index.ts';
import { playerIdParam } from '#lib/server/player-id.ts';
import { error, fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

/** A Player's details to edit, and the other Players matching `?find=` to merge them into. */
export const load: PageServerLoad = async ({ params, url }) => {
	const player = await cardRoom().getPlayer(playerIdParam(params.id));
	if (!player) error(404, 'Player not found');
	const find = url.searchParams.get('find') ?? '';
	const candidates = find.trim() === '' ? [] : await cardRoom().listPlayers(find);
	return { player, find, candidates: candidates.filter((p) => p.id !== player.id) };
};

function readPlayerForm(data: FormData): PlayerFields {
	const text = (name: keyof PlayerFields) => {
		const value = data.get(name);
		return typeof value === 'string' ? value : '';
	};
	return { firstName: text('firstName'), lastName: text('lastName'), email: text('email'), phone: text('phone') };
}

export const actions: Actions = {
	save: async ({ params, request }) => {
		const values = readPlayerForm(await request.formData());
		const result = await cardRoom().updatePlayer(playerIdParam(params.id), values);
		if (!result.ok) {
			if ('error' in result) error(404, result.error);
			return fail(400, { values, errors: result.errors });
		}
		return { saved: true };
	},

	/** Merges this Player, the duplicate, into the Player chosen as the survivor. */
	merge: async ({ params, request }) => {
		const survivorId = Number((await request.formData()).get('survivorId'));
		if (!Number.isInteger(survivorId)) return fail(400, { mergeError: 'Choose a Player to merge into.' });
		const result = await cardRoom().mergePlayers(playerIdParam(params.id), survivorId);
		if (!result.ok) return fail(400, { mergeError: result.error });
		redirect(303, `/admin/players/${survivorId}`);
	}
};
