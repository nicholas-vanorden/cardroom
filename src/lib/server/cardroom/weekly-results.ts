import { cardRoomDate } from '#lib/time.ts';
import { formatCalendarDate } from '#lib/weekly.ts';
import { adminEntry, logStatement, logStatementIfChanged } from './log.ts';
import { toPlayer, type Player, type PlayerRow } from './players.ts';
import { ordinal, placeLabel } from './results.ts';
import { findSeries, SERIES_COLUMNS, toSeries, type Series, type SeriesRow } from './series.ts';
import { parseCount } from './tournament-fields.ts';

/** One Player on a Weekly Result, as the admin form submits it. */
export interface WeeklyResultPlayerFields {
	playerId: number;
	/** A positive whole number for a Player who cashed; blank for "None". */
	place: string;
}

/** What an Admin enters for a Weekly Result, as the admin form submits it. */
export interface WeeklyResultFields {
	weeklyTournamentId: string;
	/** A Card Room calendar date, "YYYY-MM-DD". */
	date: string;
	players: WeeklyResultPlayerFields[];
}

export type WeeklyResultErrors = Partial<Record<'weeklyTournamentId' | 'date' | 'players', string>>;

/** What's wrong with a Weekly Result as entered. placeErrors is keyed by Player ID. */
export type InvalidWeeklyResult = { ok: false; errors: WeeklyResultErrors; placeErrors: Record<number, string> };

export type SaveWeeklyResultResult = { ok: true; id: number } | InvalidWeeklyResult | { ok: false; error: string };

export type DeleteWeeklyResultResult = { ok: true } | { ok: false; error: string };

/** One Player on a saved Weekly Result. */
export interface WeeklyResultPlayer {
	player: Player;
	/** Null when the Player didn't cash ("None"). */
	place: number | null;
	/** How the place reads, e.g. "1st" or "T-2nd"; null when the Player didn't cash. */
	placeLabel: string | null;
}

/** A saved Weekly Result, as an Admin edits it. Never shown publicly. */
export interface WeeklyResult {
	id: number;
	weeklyTournament: { id: number; name: string };
	date: string;
	/** The Series it joined when first posted. */
	seriesNumber: number;
	/** Cashing Players by place, then the rest by name. */
	players: WeeklyResultPlayer[];
}

/** A Weekly Result as the admin list shows it. */
export interface WeeklyResultSummary {
	id: number;
	weeklyTournament: { id: number; name: string };
	date: string;
	/** How many Players played. */
	players: number;
}

export interface SeriesWeeklyResults {
	series: Series;
	/** Newest first. */
	weeklyResults: WeeklyResultSummary[];
}

/** One row of a Series Leaderboard. Public, so it carries only the Player's name. */
export interface SeriesLeaderboardRow {
	/** Players with equal Points share a rank, and the ranks they fill are skipped: 1, 2, 2, 4. */
	rank: number;
	/** The rank as shown: "2", or "T-2" when it's shared. */
	rankLabel: string;
	playerId: number;
	firstName: string;
	lastName: string;
	points: number;
	/** Weekly Results played. */
	played: number;
	/** Weekly Results with a place. */
	cashes: number;
	/** Weekly Results in 1st place, shared or not. */
	wins: number;
}

/** A Series Leaderboard: its Players by total Points, highest first. */
export interface SeriesLeaderboard {
	series: Series;
	rows: SeriesLeaderboardRow[];
}

/** Points for a top-5 finishing place, with no participation Point on top. */
const PLACE_POINTS: Record<number, number> = { 1: 10, 2: 7, 3: 5, 4: 3, 5: 2 };

/** Points for taking part: 6th or lower, or no place. */
const PARTICIPATION_POINTS = 1;

function placePoints(place: number): number {
	return PLACE_POINTS[place] ?? PARTICIPATION_POINTS;
}

/**
 * Each Player's Points on one Weekly Result, keyed by Player ID. Players who share place `p` are a
 * Chop: `n` of them cover places `p` to `p+n-1` and each get the average of those places' Points,
 * rounded up (ADR 0011).
 */
function weeklyResultPoints(players: { playerId: number; place: number | null }[]): Map<number, number> {
	const sharing = new Map<number, number>();
	for (const { place } of players) if (place !== null) sharing.set(place, (sharing.get(place) ?? 0) + 1);

	const points = new Map<number, number>();
	for (const { playerId, place } of players) {
		if (place === null) {
			points.set(playerId, PARTICIPATION_POINTS);
			continue;
		}
		const n = sharing.get(place)!;
		let covered = 0;
		for (let p = place; p < place + n; p++) covered += placePoints(p);
		points.set(playerId, Math.ceil(covered / n));
	}
	return points;
}

/**
 * The first place on a Weekly Result that falls inside a Chop above it, numbered the usual way:
 * after `n` Players share place `p`, the next place is at least `p+n`. Gaps are fine. Null when the
 * places are all right.
 */
function chopNumberingError(
	players: { playerId: number; place: number | null; name: string }[]
): { message: string; placeErrors: Record<number, string> } | null {
	const places = [...new Set(players.flatMap((p) => (p.place === null ? [] : [p.place])))].sort((a, b) => a - b);
	for (const place of places) {
		const chop = players.filter((p) => p.place === place);
		const next = place + chop.length;
		const inside = players.filter((p) => p.place !== null && p.place > place && p.place < next);
		if (inside.length === 0) continue;
		const names = chop.map((p) => p.name);
		const named = `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
		return {
			message: `${named} share ${ordinal(place)}, so the next place is ${ordinal(next)}.`,
			placeErrors: Object.fromEntries(inside.map((p) => [p.playerId, `Use a place of ${next} or more.`]))
		};
	}
	return null;
}

/** A Weekly Result, validated and converted for storage. */
interface WeeklyResultSettings {
	weeklyTournamentId: number;
	/** The Weekly Tournament's name, for the Log. */
	weeklyTournamentName: string;
	date: string;
	players: { playerId: number; place: number | null }[];
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const NOT_FOUND = 'Weekly Result not found.';
const PLACE_ERROR = 'Enter a place of 1 or more, or leave it blank for None.';

/** How the Log names a Weekly Result: "the Weekly Result for 'Sunday Noon' on Sun, Dec 13, 2026". */
function describeWeeklyResult(weeklyTournamentName: string, date: string): string {
	return `the Weekly Result for '${weeklyTournamentName}' on ${formatCalendarDate(date)}`;
}

/** Whether `text` is a real calendar date, "YYYY-MM-DD". */
function isCalendarDate(text: string): boolean {
	const match = ISO_DATE.exec(text);
	if (!match) return false;
	const [year, month, day] = match.slice(1).map(Number);
	const date = new Date(Date.UTC(year, month - 1, day));
	return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** The Weekly Result and Series operations of the card room domain module. */
export function weeklyResultOperations(db: D1Database) {
	/**
	 * Validates a Weekly Result as the Admin entered it. `id` is the Weekly Result being edited,
	 * or null for a new one.
	 */
	async function parseWeeklyResult(
		id: number | null,
		fields: WeeklyResultFields,
		now: Date
	): Promise<{ ok: true; settings: WeeklyResultSettings } | InvalidWeeklyResult> {
		const errors: WeeklyResultErrors = {};
		const placeErrors: Record<number, string> = {};

		const idText = fields.weeklyTournamentId.trim();
		// A Retired Weekly Tournament takes no new Weekly Results, but one it already has can be edited.
		const weekly = /^\d+$/.test(idText)
			? await db
					.prepare(
						`SELECT id, name, retired,
							id IN (SELECT weekly_tournament_id FROM weekly_results WHERE id = ?) AS already_its_own
						FROM weekly_tournaments WHERE id = ?`
					)
					.bind(id, Number(idText))
					.first<{ id: number; name: string; retired: number; already_its_own: number }>()
			: null;
		if (!weekly) errors.weeklyTournamentId = 'Choose a Weekly Tournament.';
		else if (weekly.retired === 1 && weekly.already_its_own === 0) {
			errors.weeklyTournamentId = `${weekly.name} is Retired. Restore it to post Weekly Results for it.`;
		}

		const date = fields.date.trim();
		if (date === '') errors.date = 'Enter the date it was played.';
		else if (!isCalendarDate(date)) errors.date = 'Enter a date, like 2026-12-13.';
		else if (date > cardRoomDate(now)) {
			errors.date = 'That date is in the future. Post a Weekly Result after it’s played.';
		} else if (weekly) {
			const taken = await db
				.prepare(`SELECT 1 FROM weekly_results WHERE weekly_tournament_id = ? AND date = ? AND id IS NOT ?`)
				.bind(weekly.id, date, id)
				.first();
			if (taken) errors.date = `${weekly.name} already has a Weekly Result for this date.`;
		}

		const playerIds = fields.players.map((p) => p.playerId);
		const { results: known } = await db
			.prepare(`SELECT id, first_name, last_name FROM players WHERE id IN (SELECT value FROM json_each(?))`)
			.bind(JSON.stringify(playerIds))
			.all<{ id: number; first_name: string; last_name: string }>();
		const repeated = known.find((p) => playerIds.indexOf(p.id) !== playerIds.lastIndexOf(p.id));
		const players: WeeklyResultSettings['players'] = [];
		for (const p of fields.players) {
			const place = parseCount(p.place);
			if (place.error) placeErrors[p.playerId] = PLACE_ERROR;
			else players.push({ playerId: p.playerId, place: place.value });
		}
		if (playerIds.length === 0) errors.players = 'Add at least one Player.';
		else if (known.length < new Set(playerIds).size) errors.players = 'A Player on the list no longer exists.';
		else if (repeated) errors.players = `${repeated.first_name} ${repeated.last_name} is on the list more than once.`;
		else if (Object.keys(placeErrors).length > 0) errors.players = 'Please fix the highlighted places.';
		else {
			const names = new Map(known.map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
			const misnumbered = chopNumberingError(players.map((p) => ({ ...p, name: names.get(p.playerId)! })));
			if (misnumbered) {
				errors.players = misnumbered.message;
				Object.assign(placeErrors, misnumbered.placeErrors);
			}
		}

		if (Object.keys(errors).length > 0) return { ok: false, errors, placeErrors };
		return { ok: true, settings: { weeklyTournamentId: weekly!.id, weeklyTournamentName: weekly!.name, date, players } };
	}

	return {
		/**
		 * The date a new Weekly Result starts with: the most recent day on or before today (in
		 * Mountain time) that falls on the Weekly Tournament's day of the week. Null if there's no
		 * such Weekly Tournament.
		 */
		async defaultWeeklyResultDate(weeklyTournamentId: number, now: Date): Promise<string | null> {
			const weekly = await db
				.prepare(`SELECT day_of_week FROM weekly_tournaments WHERE id = ?`)
				.bind(weeklyTournamentId)
				.first<{ day_of_week: number }>();
			if (!weekly) return null;
			const today = new Date(`${cardRoomDate(now)}T00:00:00Z`);
			const daysBack = (today.getUTCDay() - weekly.day_of_week + 7) % 7;
			today.setUTCDate(today.getUTCDate() - daysBack);
			return today.toISOString().slice(0, 10);
		},

		/**
		 * Posts a new Weekly Result (`id` null) into the current Series, starting the next Series if
		 * none is current. The whole Player list is written at once.
		 */
		async saveWeeklyResult(
			id: number | null,
			fields: WeeklyResultFields,
			now: Date,
			adminEmail: string
		): Promise<SaveWeeklyResultResult> {
			const parsed = await parseWeeklyResult(id, fields, now);
			if (!parsed.ok) return parsed;
			const { weeklyTournamentId, weeklyTournamentName, date, players } = parsed.settings;
			const logged = (verb: string) =>
				logStatement(db, adminEntry(now, adminEmail, `${verb} ${describeWeeklyResult(weeklyTournamentName, date)}`));

			const insertPlayers = (weeklyResultId: string, ...bindings: unknown[]) =>
				players.map((p) =>
					db
						.prepare(
							`INSERT INTO weekly_result_players (weekly_result_id, player_id, place)
							VALUES (${weeklyResultId}, ?, ?)`
						)
						.bind(...bindings, p.playerId, p.place)
				);

			if (id !== null) {
				const exists = await db.prepare(`SELECT 1 FROM weekly_results WHERE id = ?`).bind(id).first();
				if (!exists) return { ok: false, error: NOT_FOUND };
				// The Series is left alone: an edit never moves a Weekly Result (ADR 0006).
				await db.batch([
					db
						.prepare(`UPDATE weekly_results SET weekly_tournament_id = ?, date = ? WHERE id = ?`)
						.bind(weeklyTournamentId, date, id),
					db.prepare(`DELETE FROM weekly_result_players WHERE weekly_result_id = ?`).bind(id),
					...insertPlayers('?', id),
					logged('Edited')
				]);
				return { ok: true, id };
			}

			const [, inserted] = await db.batch<{ id: number }>([
				// Start the next Series if none is current.
				db.prepare(
					`INSERT INTO series (number)
					SELECT coalesce((SELECT max(number) FROM series), 0) + 1
					WHERE NOT EXISTS (SELECT 1 FROM series WHERE ended_at IS NULL)`
				),
				db
					.prepare(
						`INSERT INTO weekly_results (weekly_tournament_id, date, series_id, created_at)
						VALUES (?, ?, (SELECT id FROM series WHERE ended_at IS NULL), ?)
						RETURNING id`
					)
					.bind(weeklyTournamentId, date, now.toISOString()),
				...insertPlayers(
					`(SELECT id FROM weekly_results WHERE weekly_tournament_id = ? AND date = ?)`,
					weeklyTournamentId,
					date
				),
				logged('Posted')
			]);
			return { ok: true, id: inserted.results[0].id };
		},

		/** Deletes a Weekly Result. A Series left with no Weekly Results is removed too. */
		async deleteWeeklyResult(id: number, now: Date, adminEmail: string): Promise<DeleteWeeklyResultResult> {
			const found = await db
				.prepare(
					`SELECT w.name, r.date FROM weekly_results r
					JOIN weekly_tournaments w ON w.id = r.weekly_tournament_id
					WHERE r.id = ?`
				)
				.bind(id)
				.first<{ name: string; date: string }>();
			if (!found) return { ok: false, error: NOT_FOUND };

			const [, deleted] = await db.batch([
				db.prepare(`DELETE FROM weekly_result_players WHERE weekly_result_id = ?`).bind(id),
				db.prepare(`DELETE FROM weekly_results WHERE id = ?`).bind(id),
				logStatementIfChanged(
					db,
					adminEntry(now, adminEmail, `Deleted ${describeWeeklyResult(found.name, found.date)}`)
				),
				db.prepare(`DELETE FROM series WHERE id NOT IN (SELECT series_id FROM weekly_results)`)
			]);
			return deleted.meta.changes === 1 ? { ok: true } : { ok: false, error: NOT_FOUND };
		},

		/** A Weekly Result as an Admin edits it, or null if there's none with that ID. */
		async getWeeklyResult(id: number): Promise<WeeklyResult | null> {
			const result = await db
				.prepare(
					`SELECT r.id, r.date, w.id AS weekly_tournament_id, w.name, s.number AS series_number
					FROM weekly_results r
					JOIN weekly_tournaments w ON w.id = r.weekly_tournament_id
					JOIN series s ON s.id = r.series_id
					WHERE r.id = ?`
				)
				.bind(id)
				.first<{ id: number; date: string; weekly_tournament_id: number; name: string; series_number: number }>();
			if (!result) return null;

			const { results: players } = await db
				.prepare(
					`SELECT p.id, p.first_name, p.last_name, p.email, p.phone, wp.place,
						EXISTS (SELECT 1 FROM weekly_result_players o WHERE o.weekly_result_id = wp.weekly_result_id
							AND o.place = wp.place AND o.player_id <> wp.player_id) AS tied
					FROM weekly_result_players wp JOIN players p ON p.id = wp.player_id
					WHERE wp.weekly_result_id = ?
					ORDER BY wp.place IS NULL, wp.place, p.first_name, p.last_name, p.id`
				)
				.bind(id)
				.all<PlayerRow & { place: number | null; tied: number }>();

			return {
				id: result.id,
				weeklyTournament: { id: result.weekly_tournament_id, name: result.name },
				date: result.date,
				seriesNumber: result.series_number,
				players: players.map((row) => ({
					player: toPlayer(row),
					place: row.place,
					placeLabel: row.place === null ? null : placeLabel(row.place, row.tied === 1)
				}))
			};
		},

		/**
		 * The Series Leaderboard of the Series with that number, or by default of the current Series, or
		 * when none is current of the most recent one. Null when there's no such Series.
		 */
		async getSeriesLeaderboard(seriesNumber?: number): Promise<SeriesLeaderboard | null> {
			const series = await findSeries(db, seriesNumber);
			if (!series) return null;

			const { results } = await db
				.prepare(
					`SELECT wp.weekly_result_id, p.id, p.first_name, p.last_name, wp.place
					FROM weekly_result_players wp
					JOIN weekly_results r ON r.id = wp.weekly_result_id
					JOIN players p ON p.id = wp.player_id
					WHERE r.series_id = ?`
				)
				.bind(series.id)
				.all<{ weekly_result_id: number; id: number; first_name: string; last_name: string; place: number | null }>();

			// A Chop splits Points among the Players on the same Weekly Result, so work them out per Weekly Result.
			const byWeeklyResult = new Map<number, { playerId: number; place: number | null }[]>();
			for (const row of results) {
				const players = byWeeklyResult.get(row.weekly_result_id) ?? [];
				players.push({ playerId: row.id, place: row.place });
				byWeeklyResult.set(row.weekly_result_id, players);
			}
			const pointsOn = new Map([...byWeeklyResult].map(([id, players]) => [id, weeklyResultPoints(players)]));

			const byPlayer = new Map<number, Omit<SeriesLeaderboardRow, 'rank' | 'rankLabel'>>();
			for (const row of results) {
				let total = byPlayer.get(row.id);
				if (!total) {
					total = { playerId: row.id, firstName: row.first_name, lastName: row.last_name, points: 0, played: 0, cashes: 0, wins: 0 };
					byPlayer.set(row.id, total);
				}
				total.points += pointsOn.get(row.weekly_result_id)!.get(row.id)!;
				total.played += 1;
				if (row.place !== null) total.cashes += 1;
				if (row.place === 1) total.wins += 1;
			}

			const sorted = [...byPlayer.values()].sort(
				(a, b) =>
					b.points - a.points ||
					a.firstName.localeCompare(b.firstName) ||
					a.lastName.localeCompare(b.lastName) ||
					a.playerId - b.playerId
			);
			const playersWith = new Map<number, number>();
			for (const total of sorted) playersWith.set(total.points, (playersWith.get(total.points) ?? 0) + 1);
			// Equal Points share the rank of the first of them, and the ranks they fill are skipped.
			let rank = 0;
			const rows = sorted.map((total, index) => {
				if (index === 0 || sorted[index - 1].points !== total.points) rank = index + 1;
				const tied = playersWith.get(total.points)! > 1;
				return { rank, rankLabel: `${tied ? 'T-' : ''}${rank}`, ...total };
			});
			return { series, rows };
		},

		/** Every Weekly Result, grouped by Series, newest Series first and newest Weekly Result first. */
		async listWeeklyResultsBySeries(): Promise<SeriesWeeklyResults[]> {
			const { results } = await db
				.prepare(
					`SELECT ${SERIES_COLUMNS},
						r.id, r.date, w.id AS weekly_tournament_id, w.name,
						(SELECT count(*) FROM weekly_result_players p WHERE p.weekly_result_id = r.id) AS players
					FROM series s
					JOIN weekly_results r ON r.series_id = s.id
					JOIN weekly_tournaments w ON w.id = r.weekly_tournament_id
					ORDER BY s.number DESC, r.date DESC, w.start_time DESC, r.id DESC`
				)
				.all<
					SeriesRow & {
						id: number;
						date: string;
						weekly_tournament_id: number;
						name: string;
						players: number;
					}
				>();

			const groups: SeriesWeeklyResults[] = [];
			for (const row of results) {
				let group = groups.at(-1);
				if (group?.series.id !== row.series_id) {
					group = {
						series: toSeries(row),
						weeklyResults: []
					};
					groups.push(group);
				}
				group.weeklyResults.push({
					id: row.id,
					weeklyTournament: { id: row.weekly_tournament_id, name: row.name },
					date: row.date,
					players: row.players
				});
			}
			return groups;
		}
	};
}
