import { cardRoom } from '#lib/server/card-room.ts';
import { error, fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

// Email scanners prefetch links, so loading this page never changes anything; only the
// confirming POST cancels.
export const load: PageServerLoad = async ({ params }) => {
	const view = await cardRoom().getCancelView(params.token, new Date());
	if (!view) error(404, 'Registration not found');
	return { view };
};

export const actions: Actions = {
	default: async ({ params }) => {
		const result = await cardRoom().cancelByToken(params.token, new Date());
		if (result.outcome === 'not found') error(404, 'Registration not found');
		if (result.outcome !== 'cancelled') return fail(409, { outcome: result.outcome });
		return { outcome: result.outcome };
	}
};
