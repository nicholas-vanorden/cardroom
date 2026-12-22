import { adminEntry, logStatement } from './log.ts';

/** A Series, labelled by its number and the dates of its first and last Weekly Results. */
export interface Series {
	id: number;
	number: number;
	/** Whether this is the Series new Weekly Results go into. When false, the Series is final. */
	current: boolean;
	/** The date of its earliest Weekly Result, "YYYY-MM-DD". */
	firstDate: string;
	/** The date of its latest Weekly Result, "YYYY-MM-DD". */
	lastDate: string;
	/** For example "Series 3 · Jan 4 – Mar 30, 2026". */
	label: string;
}

/** The outcome of ending or reopening a Series. */
export type SeriesChangeResult = { ok: true } | { ok: false; error: string };

/** The columns `toSeries` reads, from `series s`. A Series always has a Weekly Result. */
export const SERIES_COLUMNS = `s.id AS series_id, s.number AS series_number,
	s.ended_at IS NULL AS series_current,
	(SELECT min(date) FROM weekly_results WHERE series_id = s.id) AS series_first_date,
	(SELECT max(date) FROM weekly_results WHERE series_id = s.id) AS series_last_date`;

export interface SeriesRow {
	series_id: number;
	series_number: number;
	series_current: number;
	series_first_date: string;
	series_last_date: string;
}

const monthDay = new Intl.DateTimeFormat('en-US', {
	timeZone: 'UTC',
	month: 'short',
	day: 'numeric'
});

/** "Jan 4" for a Card Room calendar date, "2026-01-04". */
function formatMonthDay(date: string): string {
	return monthDay.format(new Date(`${date}T00:00:00Z`));
}

/** "Jan 4 – Mar 30, 2026", "Dec 28, 2025 – Jan 11, 2026", or "Dec 13, 2026" for a single date. */
function formatDateRange(first: string, last: string): string {
	const [firstYear, lastYear] = [first.slice(0, 4), last.slice(0, 4)];
	if (first === last) return `${formatMonthDay(first)}, ${firstYear}`;
	if (firstYear === lastYear) return `${formatMonthDay(first)} – ${formatMonthDay(last)}, ${lastYear}`;
	return `${formatMonthDay(first)}, ${firstYear} – ${formatMonthDay(last)}, ${lastYear}`;
}

export function toSeries(row: SeriesRow): Series {
	return {
		id: row.series_id,
		number: row.series_number,
		current: row.series_current === 1,
		firstDate: row.series_first_date,
		lastDate: row.series_last_date,
		label: `Series ${row.series_number} · ${formatDateRange(row.series_first_date, row.series_last_date)}`
	};
}

/**
 * The Series with that number, or by default the current Series, or when none is current the most
 * recent one. Null when there's no such Series.
 */
export async function findSeries(db: D1Database, number?: number): Promise<Series | null> {
	const row = await db
		.prepare(
			`SELECT ${SERIES_COLUMNS} FROM series s
			WHERE ?1 IS NULL OR s.number = ?1
			ORDER BY s.ended_at IS NULL DESC, s.number DESC
			LIMIT 1`
		)
		.bind(number ?? null)
		.first<SeriesRow>();
	return row ? toSeries(row) : null;
}

/** The Series operations of the card room domain module: ending, reopening and listing Series. */
export function seriesOperations(db: D1Database) {
	return {
		/**
		 * Ends the current Series. The next Weekly Result posted, whatever its date, starts the next
		 * Series (ADR 0006).
		 */
		async endCurrentSeries(now: Date, adminEmail: string): Promise<SeriesChangeResult> {
			const ended = await db
				.prepare(`UPDATE series SET ended_at = ? WHERE ended_at IS NULL RETURNING number`)
				.bind(now.toISOString())
				.first<{ number: number }>();
			if (!ended) return { ok: false, error: 'No Series is current.' };
			await logStatement(db, adminEntry(now, adminEmail, `Ended Series ${ended.number}`)).run();
			return { ok: true };
		},

		/** Makes an ended Series current again. Only the most recent Series, while none is current. */
		async reopenSeries(id: number, now: Date, adminEmail: string): Promise<SeriesChangeResult> {
			const reopened = await db
				.prepare(
					`UPDATE series SET ended_at = NULL
					WHERE id = ? AND number = (SELECT max(number) FROM series)
						AND NOT EXISTS (SELECT 1 FROM series WHERE ended_at IS NULL)
					RETURNING number`
				)
				.bind(id)
				.first<{ number: number }>();
			if (reopened) {
				await logStatement(db, adminEntry(now, adminEmail, `Reopened Series ${reopened.number}`)).run();
				return { ok: true };
			}

			const series = await db
				.prepare(
					`SELECT number, ended_at IS NULL AS current, (SELECT max(number) FROM series) AS newest
					FROM series WHERE id = ?`
				)
				.bind(id)
				.first<{ number: number; current: number; newest: number }>();
			if (!series) return { ok: false, error: 'Series not found.' };
			if (series.current === 1)
				return {
					ok: false,
					error: `Series ${series.number} is already current.`
				};
			// Series never overlap, so once a newer one exists this one stays ended (ADR 0006).
			return {
				ok: false,
				error: `Series ${series.number} can’t be reopened because Series ${series.newest} came after it.`
			};
		},

		/** Every Series, newest first. */
		async listSeries(): Promise<Series[]> {
			const { results } = await db
				.prepare(`SELECT ${SERIES_COLUMNS} FROM series s ORDER BY s.number DESC`)
				.all<SeriesRow>();
			return results.map(toSeries);
		}
	};
}
