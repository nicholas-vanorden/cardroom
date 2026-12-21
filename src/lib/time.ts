/** The Card Room's time zone. Every time shown or entered is in this zone. */
export const CARD_ROOM_TIME_ZONE = 'America/Denver';

const LOCAL_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

const partsFormatter = new Intl.DateTimeFormat('en-US', {
	timeZone: CARD_ROOM_TIME_ZONE,
	hourCycle: 'h23',
	year: 'numeric',
	month: '2-digit',
	day: '2-digit',
	hour: '2-digit',
	minute: '2-digit',
	second: '2-digit'
});

function wallClockParts(instant: Date) {
	const parts = Object.fromEntries(
		partsFormatter.formatToParts(instant).map((p) => [p.type, p.value])
	);
	return {
		year: Number(parts.year),
		month: Number(parts.month),
		day: Number(parts.day),
		hour: Number(parts.hour),
		minute: Number(parts.minute),
		second: Number(parts.second)
	};
}

/** Minutes the Card Room's wall clock is ahead of UTC at `utcMs` (negative in Mountain time). */
function offsetMinutes(utcMs: number): number {
	const p = wallClockParts(new Date(utcMs));
	const wallAsUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
	return (wallAsUtc - Math.floor(utcMs / 1000) * 1000) / 60_000;
}

/**
 * Converts a Card Room wall-clock time ("YYYY-MM-DDTHH:mm", as an
 * `<input type="datetime-local">` produces) to an instant.
 * Returns null if the text isn't a valid date and time.
 */
export function fromCardRoomLocal(local: string): Date | null {
	const match = LOCAL_DATE_TIME.exec(local.trim());
	if (!match) return null;
	const [year, month, day, hour, minute] = match.slice(1).map(Number);
	const wallMs = Date.UTC(year, month - 1, day, hour, minute);
	const check = new Date(wallMs);
	if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day || hour > 23 || minute > 59) {
		return null;
	}
	// Two passes settle the offset on either side of a daylight-saving change.
	let utcMs = wallMs - offsetMinutes(wallMs) * 60_000;
	utcMs = wallMs - offsetMinutes(utcMs) * 60_000;
	return new Date(utcMs);
}

const displayFormatter = new Intl.DateTimeFormat('en-US', {
	timeZone: CARD_ROOM_TIME_ZONE,
	weekday: 'short',
	month: 'short',
	day: 'numeric',
	year: 'numeric',
	hour: 'numeric',
	minute: '2-digit',
	timeZoneName: 'short'
});

/** Formats an instant for people to read, e.g. "Thu, Dec 17, 2026, 7:00 PM MST". */
export function formatCardRoomTime(instant: Date | string): string {
	return displayFormatter.format(typeof instant === 'string' ? new Date(instant) : instant);
}

/** The calendar year an instant falls in at the Card Room, e.g. 2026 for 11:30 PM MST on Dec 31, 2026. */
export function cardRoomYear(instant: Date | string): number {
	return wallClockParts(typeof instant === 'string' ? new Date(instant) : instant).year;
}

/** The Card Room calendar date of an instant, "YYYY-MM-DD", as an `<input type="date">` uses. */
export function cardRoomDate(instant: Date): string {
	const p = wallClockParts(instant);
	return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
}

/**
 * The Card Room wall-clock time of an instant, "YYYY-MM-DDTHH:mm", as an
 * `<input type="datetime-local">` uses: the reverse of `fromCardRoomLocal`.
 */
export function cardRoomDateTime(instant: Date | string): string {
	const p = wallClockParts(typeof instant === 'string' ? new Date(instant) : instant);
	const two = (n: number) => String(n).padStart(2, '0');
	return `${p.year}-${two(p.month)}-${two(p.day)}T${two(p.hour)}:${two(p.minute)}`;
}

/** A Card Room wall-clock time ("YYYY-MM-DDTHH:mm") the given number of days later, at the same time of day. */
export function addCardRoomDays(local: string, days: number): string {
	const [date, time] = local.split('T');
	const day = new Date(`${date}T00:00:00Z`);
	day.setUTCDate(day.getUTCDate() + days);
	return `${day.toISOString().slice(0, 10)}T${time}`;
}

/**
 * The start the Copy action suggests for a Tournament starting at `startsAt`:
 * 4 weeks later, so the same day of the week, at the same Card Room time.
 */
export function copyStartSuggestion(startsAt: Date | string): string {
	return addCardRoomDays(cardRoomDateTime(startsAt), 28);
}
