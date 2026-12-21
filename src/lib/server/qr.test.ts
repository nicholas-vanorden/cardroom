import { encode } from 'uqr';
import { describe, expect, it } from 'vitest';
import { qrCodeSvg } from './qr.ts';

/** Paints the SVG path's run segments back onto a grid. */
function paint(svg: string, modules: number): boolean[][] {
	const grid = Array.from({ length: modules }, () => Array<boolean>(modules).fill(false));
	const d = /<path d="([^"]*)"/.exec(svg)?.[1] ?? '';
	for (const [, x, y, w] of d.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) {
		for (let i = 0; i < Number(w); i++) grid[Number(y)][Number(x) + i] = true;
	}
	return grid;
}

describe('qrCodeSvg', () => {
	const url = 'https://93pokerroom.com/tournaments/12';

	it('draws exactly the modules of the encoded QR code, with a 4-module quiet zone', () => {
		const { svg, modules } = qrCodeSvg(url);
		const expected = encode(url, { ecc: 'M', border: 4 });
		expect(modules).toBe(expected.size);
		expect(paint(svg, modules)).toEqual(expected.data);
		// The quiet zone is blank.
		expect(expected.data[3].every((dark) => !dark)).toBe(true);
	});

	it('is a standalone SVG on a white square, one unit per module', () => {
		const { svg, modules } = qrCodeSvg(url);
		expect(svg).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
		expect(svg).toContain(`viewBox="0 0 ${modules} ${modules}"`);
		expect(svg).toContain(`<rect width="${modules}" height="${modules}" fill="#fff"/>`);
	});
});
