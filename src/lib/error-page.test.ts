import { describe, expect, it } from 'vitest';
import { errorPageText } from './error-page.ts';

describe('errorPageText', () => {
	it("passes on a 404's own message", () => {
		expect(errorPageText(404, 'Tournament not found')).toEqual({
			heading: 'Page not found',
			detail: 'Tournament not found'
		});
	});

	it("replaces SvelteKit's message for an unmatched URL", () => {
		expect(errorPageText(404, 'Not Found').detail).toBe("There's no page at this address.");
		expect(errorPageText(404, undefined).detail).toBe("There's no page at this address.");
	});

	it('never shows the message for any other status', () => {
		for (const status of [400, 403, 500, 503]) {
			const text = errorPageText(status, 'D1_ERROR: no such table: tournaments');
			expect(text.heading).toBe('Something went wrong');
			expect(text.detail).not.toContain('D1_ERROR');
		}
	});
});
