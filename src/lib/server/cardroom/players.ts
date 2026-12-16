/** Loose on purpose: something@something.something, with no spaces. */
export const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** A person known to the Card Room. Has no account (ADR 0003). */
export interface Player {
	id: number;
	firstName: string;
	lastName: string;
	/** Trimmed and lowercased. Null for some Players an Admin adds. */
	email: string | null;
	phone: string | null;
}

/** What an Admin enters to add a Player who isn't known yet, such as a walk-in. */
export interface NewPlayerFields {
	firstName: string;
	lastName: string;
	/** Optional; blank when not given. */
	email: string;
}

export type NewPlayerErrors = Partial<Record<keyof NewPlayerFields, string>>;

/** What an Admin enters to edit a Player's details. */
export interface PlayerFields {
	firstName: string;
	lastName: string;
	/** Optional; blank when the Player has none. */
	email: string;
	/** Optional; blank when the Player has none. */
	phone: string;
}

export type PlayerErrors = Partial<Record<keyof PlayerFields, string>>;

export type UpdatePlayerResult =
	| { ok: true; player: Player }
	| { ok: false; errors: PlayerErrors }
	/** The Player doesn't exist. */
	| { ok: false; error: string };

export type AddPlayerResult = { ok: true; player: Player } | { ok: false; errors: NewPlayerErrors };

/** A players row, as selected with PLAYER_COLUMNS. */
export interface PlayerRow {
	id: number;
	first_name: string;
	last_name: string;
	email: string | null;
	phone: string | null;
}

export const PLAYER_COLUMNS = 'id, first_name, last_name, email, phone';

/** The most Players a search returns. */
const SEARCH_LIMIT = 20;

/** Escapes text for a LIKE pattern with a backslash as its ESCAPE character, so % and _ match themselves. */
function likeContains(text: string): string {
	return `%${text.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** A Player's details, validated and tidied for storage. */
interface PlayerDetails {
	firstName: string;
	lastName: string;
	email: string | null;
	phone: string | null;
}

/** Validates and tidies a Player's details as an Admin entered them. Email and phone are optional. */
export function parseDetails(fields: PlayerFields): { ok: true; details: PlayerDetails } | { ok: false; errors: PlayerErrors } {
	const firstName = fields.firstName.trim();
	const lastName = fields.lastName.trim();
	const email = fields.email.trim().toLowerCase() || null;
	const errors: PlayerErrors = {};
	if (firstName === '') errors.firstName = 'Enter a first name.';
	if (lastName === '') errors.lastName = 'Enter a last name.';
	if (email !== null && !EMAIL.test(email)) errors.email = 'Enter a valid email address, or leave it blank.';
	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return { ok: true, details: { firstName, lastName, email, phone: fields.phone.trim() || null } };
}

export function toPlayer(row: PlayerRow): Player {
	return {
		id: row.id,
		firstName: row.first_name,
		lastName: row.last_name,
		email: row.email,
		phone: row.phone
	};
}

/** The Player operations of the card room domain module. */
export function playerOperations(db: D1Database) {
	/** Players matching every word of `query` (all of them when it's blank), in name order. */
	async function findPlayers(query: string, limit: number | null): Promise<Player[]> {
		const words = query.trim().split(/\s+/).filter(Boolean);
		const wordMatches = words.map(
			() => `(first_name LIKE ? ESCAPE '\\' OR last_name LIKE ? ESCAPE '\\' OR email LIKE ? ESCAPE '\\')`
		);
		const { results } = await db
			.prepare(
				`SELECT ${PLAYER_COLUMNS} FROM players
				${words.length > 0 ? `WHERE ${wordMatches.join(' AND ')}` : ''}
				ORDER BY first_name COLLATE NOCASE, last_name COLLATE NOCASE, id
				${limit === null ? '' : `LIMIT ${limit}`}`
			)
			.bind(...words.flatMap((word) => Array(3).fill(likeContains(word))))
			.all<PlayerRow>();
		return results.map(toPlayer);
	}

	return {
		/** Adds a Player an Admin entered by hand, such as a walk-in. Their email is optional. */
		async addPlayer(fields: NewPlayerFields, now: Date): Promise<AddPlayerResult> {
			const parsed = parseDetails({ ...fields, phone: '' });
			if (!parsed.ok) return parsed;
			const { firstName, lastName, email } = parsed.details;

			const row = await db
				.prepare(
					`INSERT INTO players (first_name, last_name, email, created_at) VALUES (?, ?, ?, ?)
					ON CONFLICT (email) DO NOTHING
					RETURNING ${PLAYER_COLUMNS}`
				)
				.bind(firstName, lastName, email, now.toISOString())
				.first<PlayerRow>();
			if (row) return { ok: true, player: toPlayer(row) };

			const existing = await db
				.prepare(`SELECT first_name, last_name FROM players WHERE email = ?`)
				.bind(email)
				.first<{ first_name: string; last_name: string }>();
			const name = existing ? `${existing.first_name} ${existing.last_name}` : 'Another Player';
			return {
				ok: false,
				errors: { email: `${name} already has this email. Pick them from the search instead.` }
			};
		},

		/** A Player, or null if there's none with this ID. */
		async getPlayer(id: number): Promise<Player | null> {
			const row = await db.prepare(`SELECT ${PLAYER_COLUMNS} FROM players WHERE id = ?`).bind(id).first<PlayerRow>();
			return row ? toPlayer(row) : null;
		},

		/** Replaces a Player's name, email and phone with what an Admin entered. */
		async updatePlayer(id: number, fields: PlayerFields): Promise<UpdatePlayerResult> {
			const parsed = parseDetails(fields);
			if (!parsed.ok) return parsed;
			const { firstName, lastName, email, phone } = parsed.details;

			if (email !== null) {
				const other = await db
					.prepare(`SELECT first_name, last_name FROM players WHERE email = ? AND id <> ?`)
					.bind(email, id)
					.first<{ first_name: string; last_name: string }>();
				if (other) {
					return {
						ok: false,
						errors: {
							email: `${other.first_name} ${other.last_name} already has this email. If they are the same person, merge the two Players instead.`
						}
					};
				}
			}

			const row = await db
				.prepare(
					`UPDATE players SET first_name = ?, last_name = ?, email = ?, phone = ? WHERE id = ?
					RETURNING ${PLAYER_COLUMNS}`
				)
				.bind(firstName, lastName, email, phone, id)
				.first<PlayerRow>();
			if (!row) return { ok: false, error: 'Player not found.' };
			return { ok: true, player: toPlayer(row) };
		},

		/**
		 * Players whose first name, last name or email contains every word of `query`, ignoring
		 * case, in name order. A blank query finds nothing.
		 */
		async searchPlayers(query: string): Promise<Player[]> {
			if (query.trim() === '') return [];
			return findPlayers(query, SEARCH_LIMIT);
		},

		/** Every Player for the Admin's list, in name order, narrowed as searchPlayers does when `query` isn't blank. */
		async listPlayers(query: string): Promise<Player[]> {
			return findPlayers(query, null);
		}
	};
}
