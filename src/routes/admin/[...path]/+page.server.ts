import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// A mistyped admin URL. Matching it here, rather than leaving it unmatched, keeps the
// 404 inside the admin shell: an unmatched URL gets the root (public) error page.
export const load: PageServerLoad = () => {
	error(404, 'Not Found');
};
