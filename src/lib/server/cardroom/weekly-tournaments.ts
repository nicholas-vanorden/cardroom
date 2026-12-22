import { adminEntry, logStatement, logStatementIfChanged } from './log.ts';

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
	/** No longer held: off the public page and out of the choices for a new Weekly Result. */
	retired: boolean;
}

export type SaveWeeklyTournamentResult =
	| { ok: true; weeklyTournament: WeeklyTournament }
	| { ok: false; errors: WeeklyTournamentFieldErrors };

/**
 * What removing a Weekly Tournament did: one with Weekly Results is retired, so its Points still
 * count, and one with none is deleted.
 */
export type RemoveWeeklyTournamentOutcome = 'retired' | 'deleted';

export type RemoveWeeklyTournamentResult =
	| { ok: true; removed: RemoveWeeklyTournamentOutcome; name: string }
	| { ok: false; error: string };

export type RestoreWeeklyTournamentResult = { ok: true } | { ok: false; error: string };

export type EditWeeklyTournamentResult = SaveWeeklyTournamentResult | { ok: false; error: string };

interface WeeklyTournamentRow {
	id: number;
	name: string;
	day_of_week: number;
	start_time: string;
	note: string;
	retired: number;
}

const COLUMNS = 'id, name, day_of_week, start_time, note, retired';

/** The week reads Sunday first, then by start time. */
const WEEK_ORDER = 'ORDER BY day_of_week, start_time, name, id';

function toWeeklyTournament(row: WeeklyTournamentRow): WeeklyTournament {
	return {
		id: row.id,
		name: row.name,
		dayOfWeek: row.day_of_week,
		startTime: row.start_time,
		note: row.note,
		retired: row.retired === 1
	};
}

interface WeeklyTournamentSettings {
	name: string;
	dayOfWeek: number;
	startTime: string;
	note: string;
}

const NOT_FOUND = 'Weekly Tournament not found.';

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
	async function listInWeekOrder(where = '', ...bindings: unknown[]): Promise<WeeklyTournament[]> {
		const { results } = await db
			.prepare(`SELECT ${COLUMNS} FROM weekly_tournaments ${where} ${WEEK_ORDER}`)
			.bind(...bindings)
			.all<WeeklyTournamentRow>();
		return results.map(toWeeklyTournament);
	}

	return {
		/** Adds a Weekly Tournament from what an Admin entered, or reports what's wrong with it. */
		async addWeeklyTournament(
			fields: WeeklyTournamentFields,
			now: Date,
			adminEmail: string
		): Promise<SaveWeeklyTournamentResult> {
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
			await logStatement(db, adminEntry(now, adminEmail, `Added Weekly Tournament '${w.name}'`)).run();
			return { ok: true, weeklyTournament: toWeeklyTournament(row!) };
		},

		/** Changes a Weekly Tournament's name, day, start time and note. */
		async editWeeklyTournament(
			id: number,
			fields: WeeklyTournamentFields,
			now: Date,
			adminEmail: string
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
			if (!row) return { ok: false, error: NOT_FOUND };
			await logStatement(db, adminEntry(now, adminEmail, `Edited Weekly Tournament '${w.name}'`)).run();
			return { ok: true, weeklyTournament: toWeeklyTournament(row) };
		},

		/**
		 * Removes a Weekly Tournament. One with Weekly Results is retired, so its Points still count;
		 * one with none is deleted.
		 */
		async removeWeeklyTournament(id: number, now: Date, adminEmail: string): Promise<RemoveWeeklyTournamentResult> {
			const found = await db.prepare(`SELECT name FROM weekly_tournaments WHERE id = ?`).bind(id).first<{ name: string }>();
			if (!found) return { ok: false, error: NOT_FOUND };
			const logged = (message: string) => logStatementIfChanged(db, adminEntry(now, adminEmail, message));

			const [retired, , deleted] = await db.batch<{ name: string }>([
				db
					.prepare(
						`UPDATE weekly_tournaments SET retired = 1
						WHERE id = ? AND EXISTS (SELECT 1 FROM weekly_results r WHERE r.weekly_tournament_id = weekly_tournaments.id)
						RETURNING name`
					)
					.bind(id),
				logged(`Retired Weekly Tournament '${found.name}'`),
				db
					.prepare(
						`DELETE FROM weekly_tournaments
						WHERE id = ? AND NOT EXISTS (SELECT 1 FROM weekly_results r WHERE r.weekly_tournament_id = weekly_tournaments.id)
						RETURNING name`
					)
					.bind(id),
				logged(`Deleted Weekly Tournament '${found.name}'`)
			]);
			if (retired.results[0]) return { ok: true, removed: 'retired', name: retired.results[0].name };
			if (deleted.results[0]) return { ok: true, removed: 'deleted', name: deleted.results[0].name };
			return { ok: false, error: NOT_FOUND };
		},

		/** Restores a Retired Weekly Tournament, putting it back on the public page and open to new Weekly Results. */
		async restoreWeeklyTournament(
			id: number,
			now: Date,
			adminEmail: string
		): Promise<RestoreWeeklyTournamentResult> {
			const restored = await db
				.prepare(`UPDATE weekly_tournaments SET retired = 0 WHERE id = ? AND retired = 1 RETURNING name`)
				.bind(id)
				.first<{ name: string }>();
			if (restored) {
				await logStatement(db, adminEntry(now, adminEmail, `Restored Weekly Tournament '${restored.name}'`)).run();
				return { ok: true };
			}

			const row = await db.prepare(`SELECT name FROM weekly_tournaments WHERE id = ?`).bind(id).first<{ name: string }>();
			return { ok: false, error: row ? `${row.name} isn’t Retired.` : NOT_FOUND };
		},

		/** A Weekly Tournament as an Admin sees it, or null if there's none with that ID. */
		async getWeeklyTournament(id: number): Promise<WeeklyTournament | null> {
			const row = await db
				.prepare(`SELECT ${COLUMNS} FROM weekly_tournaments WHERE id = ?`)
				.bind(id)
				.first<WeeklyTournamentRow>();
			return row ? toWeeklyTournament(row) : null;
		},

		/** Every Weekly Tournament, Retired ones included, as an Admin sees them, in day-of-week order. */
		listWeeklyTournaments: () => listInWeekOrder(),

		/** The Weekly Tournaments on the public page: those not Retired, in day-of-week order. */
		listPublicWeeklyTournaments: () => listInWeekOrder('WHERE retired = 0'),

		/**
		 * The Weekly Tournaments a Weekly Result can be posted for, in day-of-week order: those not
		 * Retired, plus, when editing (`weeklyResultId` set), the Weekly Result's own even if Retired.
		 */
		listWeeklyTournamentChoices: (weeklyResultId: number | null) =>
			listInWeekOrder(
				'WHERE retired = 0 OR id = (SELECT weekly_tournament_id FROM weekly_results WHERE id = ?)',
				weeklyResultId
			)
	};
}
