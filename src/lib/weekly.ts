/** Day-of-week names, indexed 0 (Sunday) to 6 (Saturday), as Weekly Tournaments store them. */
export const DAYS_OF_WEEK = [
	'Sunday',
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday'
] as const;

/** Formats a Card Room wall-clock time ("17:00") for people to read, e.g. "5:00 PM". */
export function formatWallClockTime(time: string): string {
	const [hour, minute] = time.split(':').map(Number);
	const suffix = hour < 12 ? 'AM' : 'PM';
	return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${suffix}`;
}

const calendarDateFormatter = new Intl.DateTimeFormat('en-US', {
	timeZone: 'UTC',
	weekday: 'short',
	month: 'short',
	day: 'numeric',
	year: 'numeric'
});

/** Formats a Card Room calendar date ("2026-12-13") for people to read, e.g. "Sun, Dec 13, 2026". */
export function formatCalendarDate(date: string): string {
	return calendarDateFormatter.format(new Date(`${date}T00:00:00Z`));
}
