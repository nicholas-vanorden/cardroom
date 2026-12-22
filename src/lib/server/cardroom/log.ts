/**
 * The Log (ADR 0009): a record of what Admins, Players and the system did, kept for 90 days.
 * Entries hold a short plain sentence and the ids of what they're about, never whole records,
 * email bodies, cancel tokens or Turnstile data.
 */

export type LogKind = 'admin' | 'player' | 'system';
export type LogLevel = 'info' | 'warning' | 'error';

/** The levels, least serious first. */
export const LOG_LEVELS: readonly LogLevel[] = ['info', 'warning', 'error'];

/** How long a Log entry is kept. */
export const LOG_RETENTION_DAYS = 90;

/** A Log entry to record. */
export interface NewLogEntry {
	/** When it happened. */
	at: Date;
	kind: LogKind;
	/** Defaults to info. */
	level?: LogLevel;
	/** The Admin's email for an admin entry, the Player's name for a player entry; null for the system. */
	actor?: string | null;
	/** A short plain sentence, e.g. "Cancelled Thursday Night Hold'em." */
	message: string;
	tournamentId?: number | null;
	playerId?: number | null;
	/** A second Player the entry is about, such as the other Player in a possible duplicate. */
	relatedPlayerId?: number | null;
}

/** A recorded Log entry. `at` is ISO-8601 UTC. */
export interface LogEntry {
	id: number;
	at: string;
	kind: LogKind;
	level: LogLevel;
	actor: string | null;
	message: string;
	tournamentId: number | null;
	playerId: number | null;
	relatedPlayerId: number | null;
}

/** A position in the Log, between pages: an entry's time and id. */
export interface LogCursor {
	at: string;
	id: number;
}

export interface ListLogOptions {
	kind?: LogKind;
	/** Only entries at this level or more serious. */
	minLevel?: LogLevel;
	/** Text to find in the message or the actor, ignoring case. */
	query?: string;
	/** Entries older than this; a page's `older` cursor. */
	before?: LogCursor;
	/** Entries newer than this; a page's `newer` cursor. Ignored if `before` is given. */
	after?: LogCursor;
	limit: number;
}

/** A page of the Log, newest first, with cursors to the pages either side, or null at either end. */
export interface LogPage {
	entries: LogEntry[];
	older: LogCursor | null;
	newer: LogCursor | null;
}

interface LogRow {
	id: number;
	at: string;
	kind: LogKind;
	level: LogLevel;
	actor: string | null;
	message: string;
	tournament_id: number | null;
	player_id: number | null;
	related_player_id: number | null;
}

/**
 * A listed entry's columns. Its ids have no foreign keys (ADR 0009), so each link is given only
 * while its Tournament or Player still exists; the stored id is kept as it was.
 */
const LISTED_COLUMNS = `id, at, kind, level, actor, message,
	(SELECT t.id FROM tournaments t WHERE t.id = log_entries.tournament_id) AS tournament_id,
	(SELECT p.id FROM players p WHERE p.id = log_entries.player_id) AS player_id,
	(SELECT p.id FROM players p WHERE p.id = log_entries.related_player_id) AS related_player_id`;

function toLogEntry(row: LogRow): LogEntry {
	return {
		id: row.id,
		at: row.at,
		kind: row.kind,
		level: row.level,
		actor: row.actor,
		message: row.message,
		tournamentId: row.tournament_id,
		playerId: row.player_id,
		relatedPlayerId: row.related_player_id
	};
}

/**
 * The statement that records `entry`, for a domain operation to run in the same `db.batch`
 * as the change the entry describes.
 */
export function logStatement(db: D1Database, entry: NewLogEntry): D1PreparedStatement {
	return insertEntry(db, entry, 'VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
}

/**
 * Like `logStatement`, but the entry is recorded only if the statement just before it in the
 * batch changed a row. For a change that is guarded in SQL, such as "cancel it if it's
 * Published", so a refused change writes no entry.
 */
export function logStatementIfChanged(db: D1Database, entry: NewLogEntry): D1PreparedStatement {
	return insertEntry(db, entry, 'SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE changes() > 0');
}

function insertEntry(db: D1Database, entry: NewLogEntry, values: string): D1PreparedStatement {
	return db
		.prepare(
			`INSERT INTO log_entries (at, kind, level, actor, message, tournament_id, player_id, related_player_id)
			${values}`
		)
		.bind(
			entry.at.toISOString(),
			entry.kind,
			entry.level ?? 'info',
			entry.actor ?? null,
			entry.message,
			entry.tournamentId ?? null,
			entry.playerId ?? null,
			entry.relatedPlayerId ?? null
		);
}

/**
 * The info entry for something the Admin with this email did at `now` (ADR 0009), linking the
 * Tournament or Player it was about, if any.
 */
export function adminEntry(
	now: Date,
	adminEmail: string,
	message: string,
	links: Pick<NewLogEntry, 'tournamentId' | 'playerId'> = {}
): NewLogEntry {
	return { at: now, kind: 'admin', level: 'info', actor: adminEmail, message, ...links };
}

/** Escapes text for a LIKE pattern with a backslash as its ESCAPE character, so % and _ match themselves. */
function likeContains(text: string): string {
	return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** The WHERE conditions and their values for a listing's filters, without its cursor. */
function filterConditions({ kind, minLevel, query }: ListLogOptions) {
	const conditions: string[] = [];
	const values: (string | number)[] = [];
	if (kind) {
		conditions.push('kind = ?');
		values.push(kind);
	}
	if (minLevel && minLevel !== 'info') {
		const levels = LOG_LEVELS.slice(LOG_LEVELS.indexOf(minLevel));
		conditions.push(`level IN (${levels.map(() => '?').join(', ')})`);
		values.push(...levels);
	}
	const text = query?.trim();
	if (text) {
		conditions.push(`(message LIKE ? ESCAPE '\\' OR actor LIKE ? ESCAPE '\\')`);
		values.push(likeContains(text), likeContains(text));
	}
	return { conditions, values };
}

function where(conditions: string[]): string {
	return conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
}

const cursorOf = (entry: LogEntry): LogCursor => ({ at: entry.at, id: entry.id });

/** The Log operations of the card room domain module. */
export function logOperations(db: D1Database) {
	/** Whether any entry matching the filters lies beyond `cursor` in the given direction. */
	async function anyBeyond(options: ListLogOptions, cursor: LogCursor, direction: '<' | '>') {
		const { conditions, values } = filterConditions(options);
		const row = await db
			.prepare(
				`SELECT 1 FROM log_entries ${where([...conditions, `(at, id) ${direction} (?, ?)`])} LIMIT 1`
			)
			.bind(...values, cursor.at, cursor.id)
			.first();
		return row !== null;
	}

	return {
		/** Records a Log entry on its own. To record it along with a change, use `logStatement`. */
		async record(entry: NewLogEntry): Promise<void> {
			await logStatement(db, entry).run();
		},

		/**
		 * A page of the Log, newest first, filtered by kind, minimum level and text. Pages are
		 * found by `at` and then `id`, so entries made at the same moment are neither skipped nor
		 * repeated. A Tournament or Player link that no longer exists comes back as null.
		 */
		async listLog(options: ListLogOptions): Promise<LogPage> {
			const { before, limit } = options;
			const after = before ? undefined : options.after;
			const { conditions, values } = filterConditions(options);
			const cursor = before ?? after;
			if (cursor) {
				conditions.push(`(at, id) ${before ? '<' : '>'} (?, ?)`);
				values.push(cursor.at, cursor.id);
			}
			// Paging forward reads the oldest of the newer entries first, then turns them around.
			const order = after ? 'ASC' : 'DESC';
			const { results } = await db
				.prepare(
					`SELECT ${LISTED_COLUMNS} FROM log_entries ${where(conditions)}
					ORDER BY at ${order}, id ${order} LIMIT ?`
				)
				.bind(...values, limit + 1)
				.all<LogRow>();

			const more = results.length > limit;
			const rows = results.slice(0, limit);
			if (after) rows.reverse();
			const entries = rows.map(toLogEntry);
			if (entries.length === 0) return { entries, older: null, newer: null };

			const first = cursorOf(entries[0]);
			const last = cursorOf(entries[entries.length - 1]);
			const hasOlder = after ? await anyBeyond(options, last, '<') : more;
			const hasNewer = after ? more : before ? await anyBeyond(options, first, '>') : false;
			return { entries, older: hasOlder ? last : null, newer: hasNewer ? first : null };
		},

		/** Deletes entries more than 90 days older than `now`. Returns how many it deleted. */
		async pruneLog(now: Date): Promise<number> {
			const cutoff = new Date(now.getTime() - LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000);
			const { meta } = await db
				.prepare(`DELETE FROM log_entries WHERE at < ?`)
				.bind(cutoff.toISOString())
				.run();
			return meta.changes;
		}
	};
}
