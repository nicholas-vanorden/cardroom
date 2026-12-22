import { adminEntry, logStatement, logStatementIfChanged } from './log.ts';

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
	/** Optional; blank or left out when not given. */
	phone?: string;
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

/**
 * The other Player who already has the email or the name an Admin entered, so the field's error
 * can link to them. Each field's error message names them as "<first name> <last name>".
 */
export type PlayerClashes = Partial<Record<'email' | 'lastName', Player>>;

export type UpdatePlayerResult =
	| { ok: true; player: Player }
	| { ok: false; errors: PlayerErrors; clashes?: PlayerClashes }
	/** The Player doesn't exist. */
	| { ok: false; error: string };

export type AddPlayerResult =
	| { ok: true; player: Player }
	| { ok: false; errors: NewPlayerErrors; clashes?: PlayerClashes };

export type DeletePlayerResult =
	/** `name` is the deleted Player's full name, for the Admin's confirmation. */
	| { ok: true; name: string }
	| { ok: false; error: string };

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

/** Joins phrases as a sentence would: "a", "a and b", "a, b, and c". */
function listed(phrases: string[]): string {
	if (phrases.length <= 2) return phrases.join(' and ');
	return `${phrases.slice(0, -1).join(', ')}, and ${phrases[phrases.length - 1]}`;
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

/** Whether two names are the same Player's name: first and last names equal, trimmed and ignoring case. */
export function sameName(a: { firstName: string; lastName: string }, b: { firstName: string; lastName: string }): boolean {
	const same = (x: string, y: string) => x.trim().toLowerCase() === y.trim().toLowerCase();
	return same(a.firstName, b.firstName) && same(a.lastName, b.lastName);
}

/**
 * The Player, other than `exceptId`, whose name is the same as this one once both are trimmed
 * and compared ignoring case, or null if there's none. An Admin may not add or rename a Player
 * to another Player's name; online registration may (it is never refused for its name).
 */
export async function findNamesake(
	db: D1Database,
	name: { firstName: string; lastName: string },
	exceptId: number | null
): Promise<Player | null> {
	const row = await db
		.prepare(
			`SELECT ${PLAYER_COLUMNS} FROM players
			WHERE TRIM(first_name) = ? COLLATE NOCASE AND TRIM(last_name) = ? COLLATE NOCASE AND id IS NOT ?
			ORDER BY id LIMIT 1`
		)
		.bind(name.firstName.trim(), name.lastName.trim(), exceptId)
		.first<PlayerRow>();
	return row ? toPlayer(row) : null;
}

/** The last-name error for a name `namesake` already has. */
export function nameTaken(namesake: Player): { errors: { lastName: string }; clashes: { lastName: Player } } {
	return {
		errors: {
			lastName: `There's already a Player named ${namesake.firstName} ${namesake.lastName}. Add a last name or initial, or pick them from the search.`
		},
		clashes: { lastName: namesake }
	};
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
		/**
		 * Adds a Player an Admin entered by hand, such as a walk-in. Their email and phone are
		 * optional. Refused when another Player already has the email or the name.
		 */
		async addPlayer(fields: NewPlayerFields, now: Date, adminEmail: string): Promise<AddPlayerResult> {
			const parsed = parseDetails({ ...fields, phone: fields.phone ?? '' });
			if (!parsed.ok) return parsed;
			const { firstName, lastName, email, phone } = parsed.details;

			const emailTaken = async (): Promise<AddPlayerResult | null> => {
				if (email === null) return null;
				const owner = await db
					.prepare(`SELECT ${PLAYER_COLUMNS} FROM players WHERE email = ?`)
					.bind(email)
					.first<PlayerRow>();
				if (!owner) return null;
				return {
					ok: false,
					errors: {
						email: `${owner.first_name} ${owner.last_name} already has this email. Pick them from the search instead.`
					},
					clashes: { email: toPlayer(owner) }
				};
			};

			const taken = await emailTaken();
			if (taken) return taken;
			const namesake = await findNamesake(db, parsed.details, null);
			if (namesake) return { ok: false, ...nameTaken(namesake) };

			const row = await db
				.prepare(
					`INSERT INTO players (first_name, last_name, email, phone, created_at) VALUES (?, ?, ?, ?, ?)
					ON CONFLICT (email) DO NOTHING
					RETURNING ${PLAYER_COLUMNS}`
				)
				.bind(firstName, lastName, email, phone, now.toISOString())
				.first<PlayerRow>();
			if (row) {
				await logStatement(
					db,
					adminEntry(now, adminEmail, `Added Player ${firstName} ${lastName}`, { playerId: row.id })
				).run();
				return { ok: true, player: toPlayer(row) };
			}
			// Another request took the email between the check and the insert.
			return (await emailTaken())!;
		},

		/** A Player, or null if there's none with this ID. */
		async getPlayer(id: number): Promise<Player | null> {
			const row = await db.prepare(`SELECT ${PLAYER_COLUMNS} FROM players WHERE id = ?`).bind(id).first<PlayerRow>();
			return row ? toPlayer(row) : null;
		},

		/**
		 * Replaces a Player's name, email and phone with what an Admin entered. Refused when another
		 * Player has the email, or when the name changes to another Player's name. A save that
		 * leaves the name as it was (ignoring case) isn't checked, so a Player who shares a name
		 * through online registration can still be edited.
		 */
		async updatePlayer(id: number, fields: PlayerFields, now: Date, adminEmail: string): Promise<UpdatePlayerResult> {
			const parsed = parseDetails(fields);
			if (!parsed.ok) return parsed;
			const { firstName, lastName, email, phone } = parsed.details;

			const current = await db
				.prepare(`SELECT ${PLAYER_COLUMNS} FROM players WHERE id = ?`)
				.bind(id)
				.first<PlayerRow>();
			if (!current) return { ok: false, error: 'Player not found.' };

			if (email !== null) {
				const other = await db
					.prepare(`SELECT ${PLAYER_COLUMNS} FROM players WHERE email = ? AND id <> ?`)
					.bind(email, id)
					.first<PlayerRow>();
				if (other) {
					return {
						ok: false,
						errors: {
							email: `${other.first_name} ${other.last_name} already has this email. If they are the same person, merge the two Players instead.`
						},
						clashes: { email: toPlayer(other) }
					};
				}
			}

			if (!sameName(parsed.details, toPlayer(current))) {
				const namesake = await findNamesake(db, parsed.details, id);
				if (namesake) return { ok: false, ...nameTaken(namesake) };
			}

			const row = await db
				.prepare(
					`UPDATE players SET first_name = ?, last_name = ?, email = ?, phone = ? WHERE id = ?
					RETURNING ${PLAYER_COLUMNS}`
				)
				.bind(firstName, lastName, email, phone, id)
				.first<PlayerRow>();
			if (!row) return { ok: false, error: 'Player not found.' };
			const previousName = `${current.first_name} ${current.last_name}`;
			const name = `${firstName} ${lastName}`;
			const message = name === previousName ? `Edited Player ${name}` : `Renamed Player ${previousName} to ${name}`;
			await logStatement(db, adminEntry(now, adminEmail, message, { playerId: id })).run();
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

		/**
		 * Deletes a Player, such as a test Player, along with their remaining Registrations and the
		 * emails still waiting to be sent to them. Refused, with every reason named and nothing
		 * changed, while they're in any Tournament's Results, on any Weekly Result, or holding a
		 * seat or Waitlist spot for a Published Tournament that hasn't started.
		 */
		async deletePlayer(id: number, now: Date, adminEmail: string): Promise<DeletePlayerResult> {
			const player = await db.prepare(`SELECT ${PLAYER_COLUMNS} FROM players WHERE id = ?`).bind(id).first<PlayerRow>();
			if (!player) return { ok: false, error: 'Player not found.' };
			const name = `${player.first_name} ${player.last_name}`;

			const [inResults, weeklyResults, registeredFor] = await db.batch<{ name: string } & { count: number }>([
				db
					.prepare(
						`SELECT t.name FROM entries e JOIN tournaments t ON t.id = e.tournament_id
						WHERE e.player_id = ? ORDER BY t.starts_at, t.id`
					)
					.bind(id),
				db.prepare(`SELECT COUNT(*) AS count FROM weekly_result_players WHERE player_id = ?`).bind(id),
				db
					.prepare(
						`SELECT t.name FROM registrations r JOIN tournaments t ON t.id = r.tournament_id
						WHERE r.player_id = ? AND r.status IN ('confirmed', 'waitlisted')
							AND t.status = 'published' AND t.starts_at > ?
						ORDER BY t.starts_at, t.id`
					)
					.bind(id, now.toISOString())
			]);
			const reasons: string[] = [];
			if (inResults.results.length > 0) reasons.push(`in the Results for ${listed(inResults.results.map((r) => r.name))}`);
			const weeklyCount = weeklyResults.results[0].count;
			if (weeklyCount > 0) reasons.push(`on ${weeklyCount} Weekly ${weeklyCount === 1 ? 'Result' : 'Results'}`);
			if (registeredFor.results.length > 0) {
				reasons.push(`registered for ${listed(registeredFor.results.map((r) => r.name))}`);
			}
			if (reasons.length > 0) {
				return { ok: false, error: `${name} can't be deleted: they're ${listed(reasons)}. Remove those first.` };
			}

			// Foreign keys don't cascade, so the Registrations go before the Player. If anything was
			// recorded against the Player since the checks, deleting them fails and nothing changes.
			await db.batch([
				db.prepare(`DELETE FROM registrations WHERE player_id = ?`).bind(id),
				...(player.email === null
					? []
					: [db.prepare(`DELETE FROM outbox_emails WHERE recipient = ? AND sent_at IS NULL`).bind(player.email)]),
				db.prepare(`DELETE FROM players WHERE id = ?`).bind(id),
				// No link: the Player is gone.
				logStatementIfChanged(db, adminEntry(now, adminEmail, `Deleted Player ${name}`))
			]);
			return { ok: true, name };
		},

		/** Every Player for the Admin's list, in name order, narrowed as searchPlayers does when `query` isn't blank. */
		async listPlayers(query: string): Promise<Player[]> {
			return findPlayers(query, null);
		}
	};
}
