/** What an Admin enters for a Weekly Tournament, as the admin form submits it. */
export interface WeeklyTournamentFields {
	name: string;
	/** "0" (Sunday) to "6" (Saturday). */
	dayOfWeek: string;
	/** Card Room wall-clock time, "HH:mm". */
	startTime: string;
	/** Optional public note. */
	note: string;
}

export type WeeklyTournamentFieldErrors = Partial<Record<keyof WeeklyTournamentFields, string>>;

/** A recurring Weekly Tournament. It is not a Tournament (ADR 0006). */
export interface WeeklyTournament {
	id: number;
	name: string;
	/** 0 (Sunday) to 6 (Saturday). */
	dayOfWeek: number;
	/** Card Room wall-clock time, "HH:mm". */
	startTime: string;
	note: string;
}

export type SaveWeeklyTournamentResult =
	| { ok: true; weeklyTournament: WeeklyTournament }
	| { ok: false; errors: WeeklyTournamentFieldErrors };

export type DeleteWeeklyTournamentResult = { ok: true } | { ok: false; error: string };

export type EditWeeklyTournamentResult = SaveWeeklyTournamentResult | { ok: false; error: string };

interface WeeklyTournamentRow {
	id: number;
	name: string;
	day_of_week: number;
	start_time: string;
	note: string;
}

const COLUMNS = 'id, name, day_of_week, start_time, note';

/** The week reads Sunday first, then by start time. */
const WEEK_ORDER = 'ORDER BY day_of_week, start_time, name, id';

function toWeeklyTournament(row: WeeklyTournamentRow): WeeklyTournament {
	return {
		id: row.id,
		name: row.name,
		dayOfWeek: row.day_of_week,
		startTime: row.start_time,
		note: row.note
	};
}

interface WeeklyTournamentSettings {
	name: string;
	dayOfWeek: number;
	startTime: string;
	note: string;
}

const DAY_OF_WEEK = /^[0-6]$/;
const WALL_CLOCK_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Validates what an Admin entered for a Weekly Tournament. */
function parseWeeklyTournamentFields(
	fields: WeeklyTournamentFields
): { ok: true; settings: WeeklyTournamentSettings } | { ok: false; errors: WeeklyTournamentFieldErrors } {
	const errors: WeeklyTournamentFieldErrors = {};

	const name = fields.name.trim();
	if (name === '') errors.name = 'Enter a name.';

	const dayOfWeek = fields.dayOfWeek.trim();
	if (!DAY_OF_WEEK.test(dayOfWeek)) errors.dayOfWeek = 'Choose a day of the week.';

	const startTime = fields.startTime.trim();
	if (startTime === '') errors.startTime = 'Enter the start time.';
	else if (!WALL_CLOCK_TIME.test(startTime)) errors.startTime = 'Enter a time, like 12:00 or 17:30.';

	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return {
		ok: true,
		settings: { name, dayOfWeek: Number(dayOfWeek), startTime, note: fields.note.trim() }
	};
}

/** Weekly Tournament operations, over the card room's D1 database. */
export function weeklyTournaments(db: D1Database) {
	async function listInWeekOrder(): Promise<WeeklyTournament[]> {
		const { results } = await db
			.prepare(`SELECT ${COLUMNS} FROM weekly_tournaments ${WEEK_ORDER}`)
			.all<WeeklyTournamentRow>();
		return results.map(toWeeklyTournament);
	}

	return {
		/** Adds a Weekly Tournament from what an Admin entered, or reports what's wrong with it. */
		async addWeeklyTournament(fields: WeeklyTournamentFields): Promise<SaveWeeklyTournamentResult> {
			const parsed = parseWeeklyTournamentFields(fields);
			if (!parsed.ok) return parsed;
			const w = parsed.settings;

			const row = await db
				.prepare(
					`INSERT INTO weekly_tournaments (name, day_of_week, start_time, note)
					VALUES (?, ?, ?, ?) RETURNING ${COLUMNS}`
				)
				.bind(w.name, w.dayOfWeek, w.startTime, w.note)
				.first<WeeklyTournamentRow>();
			return { ok: true, weeklyTournament: toWeeklyTournament(row!) };
		},

		/** Changes a Weekly Tournament's name, day, start time and note. */
		async editWeeklyTournament(
			id: number,
			fields: WeeklyTournamentFields
		): Promise<EditWeeklyTournamentResult> {
			const parsed = parseWeeklyTournamentFields(fields);
			if (!parsed.ok) return parsed;
			const w = parsed.settings;

			const row = await db
				.prepare(
					`UPDATE weekly_tournaments SET name = ?, day_of_week = ?, start_time = ?, note = ?
					WHERE id = ? RETURNING ${COLUMNS}`
				)
				.bind(w.name, w.dayOfWeek, w.startTime, w.note, id)
				.first<WeeklyTournamentRow>();
			if (!row) return { ok: false, error: 'Weekly Tournament not found.' };
			return { ok: true, weeklyTournament: toWeeklyTournament(row) };
		},

		/**
		 * Deletes a Weekly Tournament. One with Weekly Results is refused, so its Points still count;
		 * retiring it instead comes later.
		 */
		async deleteWeeklyTournament(id: number): Promise<DeleteWeeklyTournamentResult> {
			const used = await db
				.prepare(
					`SELECT name FROM weekly_tournaments w
					WHERE id = ? AND EXISTS (SELECT 1 FROM weekly_results r WHERE r.weekly_tournament_id = w.id)`
				)
				.bind(id)
				.first<{ name: string }>();
			if (used) return { ok: false, error: `${used.name} has Weekly Results, so it can’t be deleted.` };
			const { meta } = await db.prepare(`DELETE FROM weekly_tournaments WHERE id = ?`).bind(id).run();
			return meta.changes === 1 ? { ok: true } : { ok: false, error: 'Weekly Tournament not found.' };
		},

		/** A Weekly Tournament as an Admin sees it, or null if there's none with that ID. */
		async getWeeklyTournament(id: number): Promise<WeeklyTournament | null> {
			const row = await db
				.prepare(`SELECT ${COLUMNS} FROM weekly_tournaments WHERE id = ?`)
				.bind(id)
				.first<WeeklyTournamentRow>();
			return row ? toWeeklyTournament(row) : null;
		},

		/** Every Weekly Tournament, as an Admin sees them, in day-of-week order. */
		listWeeklyTournaments: listInWeekOrder,

		/**
		 * The Weekly Tournaments on the public page, in day-of-week order. For now that's all of
		 * them; Retired ones will be left off once retiring exists.
		 */
		listPublicWeeklyTournaments: listInWeekOrder
	};
}
