import { actingAdmin } from '#lib/server/acting-admin.ts';
import { cardRoom } from '#lib/server/card-room.ts';
import type { NewPlayerFields } from '#lib/server/cardroom/index.ts';
import { error, json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Searches Players for the admin Player picker: `?q=ada love`. */
export const GET: RequestHandler = async ({ url }) => {
	return json(await cardRoom().searchPlayers(url.searchParams.get('q') ?? ''));
};

/** Adds a Player the Admin entered by hand in the Player picker, such as a walk-in. */
export const POST: RequestHandler = async ({ request, locals }) => {
	const body: unknown = await request.json().catch(() => null);
	if (typeof body !== 'object' || body === null) error(400, 'Expected a JSON object');
	const field = (name: keyof NewPlayerFields) => {
		const value = (body as Record<string, unknown>)[name];
		return typeof value === 'string' ? value : '';
	};
	const result = await cardRoom().addPlayer(
		{ firstName: field('firstName'), lastName: field('lastName'), email: field('email'), phone: field('phone') },
		new Date(),
		actingAdmin(locals)
	);
	return json(result, { status: result.ok ? 201 : 400 });
};
