import { describe, expect, it } from 'vitest';
import { qrPngFilename, qrPngScale, registerUrl } from './flyer.ts';

describe('registerUrl', () => {
	it("is the Tournament's public page on the request's origin", () => {
		expect(registerUrl('https://93pokerroom.com', 12)).toBe('https://93pokerroom.com/tournaments/12');
		expect(registerUrl('http://localhost:5173', 3)).toBe('http://localhost:5173/tournaments/3');
	});
});

describe('qrPngScale', () => {
	it('gives a PNG of about 1024px in whole pixels per module', () => {
		for (const modules of [29, 33, 37, 41, 45, 57]) {
			const scale = qrPngScale(modules);
			expect(Number.isInteger(scale)).toBe(true);
			expect(Math.abs(modules * scale - 1024)).toBeLessThanOrEqual(modules / 2);
		}
	});

	it('never goes below one pixel per module', () => {
		expect(qrPngScale(4000)).toBe(1);
	});
});

describe('qrPngFilename', () => {
	it('is named after the Tournament', () => {
		expect(qrPngFilename('Spring Classic', 4)).toBe('spring-classic-qr-code.png');
		expect(qrPngFilename("  New Year's $100 Deep-Stack!  ", 4)).toBe('new-year-s-100-deep-stack-qr-code.png');
	});

	it('drops accents', () => {
		expect(qrPngFilename('Fête d’été', 4)).toBe('fete-d-ete-qr-code.png');
	});

	it('falls back to the id when the name has nothing usable', () => {
		expect(qrPngFilename('♠♥♦♣', 7)).toBe('tournament-7-qr-code.png');
	});
});
