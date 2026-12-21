import { encode } from 'uqr';

/** A QR code drawn as a standalone SVG, and how many modules wide it is (quiet zone included). */
export interface QrSvg {
	svg: string;
	modules: number;
}

/** Modules of white around the code, as the QR standard asks, so it scans when cropped tight. */
const QUIET_ZONE = 4;

/**
 * Draws `text` as a QR code (ADR 0010): black modules on a white square, one module per SVG unit,
 * with each row's runs of dark modules merged into one path segment to keep it small. Medium
 * error correction, so a creased or smudged print still scans.
 */
export function qrCodeSvg(text: string): QrSvg {
	const { data, size } = encode(text, { ecc: 'M', border: QUIET_ZONE });
	let path = '';
	data.forEach((row, y) => {
		let x = 0;
		while (x < size) {
			if (!row[x]) {
				x++;
				continue;
			}
			const start = x;
			while (x < size && row[x]) x++;
			path += `M${start} ${y}h${x - start}v1h-${x - start}z`;
		}
	});
	const svg =
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges">` +
		`<rect width="${size}" height="${size}" fill="#fff"/>` +
		`<path d="${path}" fill="#000"/>` +
		`</svg>`;
	return { svg, modules: size };
}
