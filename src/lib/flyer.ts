/** Helpers for a Tournament's Flyer, shared by its server load and its page. */

/** The public register page of a Tournament, which the Flyer's QR code links to. */
export function registerUrl(origin: string, tournamentId: number): string {
	return `${origin}/tournaments/${tournamentId}`;
}

/** The PNG's target width. Rounded to whole pixels per module, so every module is sharp. */
const PNG_TARGET_PX = 1024;

/** The pixels per module for a PNG of about 1024px across a QR code `modules` wide. */
export function qrPngScale(modules: number): number {
	return Math.max(1, Math.round(PNG_TARGET_PX / modules));
}

/** The downloaded QR code's file name, after the Tournament, such as "spring-classic-qr-code.png". */
export function qrPngFilename(tournamentName: string, tournamentId: number): string {
	const slug = tournamentName
		.normalize('NFKD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
	return `${slug || `tournament-${tournamentId}`}-qr-code.png`;
}
