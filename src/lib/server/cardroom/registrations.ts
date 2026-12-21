import { EMAIL, PLAYER_COLUMNS, findNamesake, sameName, toPlayer, type Player, type PlayerRow } from './players.ts';

/** What a Player enters on the online registration form. */
export interface RegistrationFields {
	firstName: string;
	lastName: string;
	email: string;
	/** Optional; blank when not given. */
	phone: string;
}

/** The status of a Registration that isn't cancelled: it holds a seat, or is on the Waitlist. */
export type RegistrationStatus = 'confirmed' | 'waitlisted';

export type RegisterResult =
	| { outcome: 'confirmed' }
	| { outcome: 'waitlisted'; waitlistPosition: number }
	/** The email already has an active Registration; nothing new was created. */
	| {
			outcome: 'already registered';
			status: RegistrationStatus;
			/** Null when confirmed. */
			waitlistPosition: number | null;
	  }
	/** The Tournament isn't Published, its Registration Deadline has passed, or it doesn't exist. */
	| { outcome: 'closed' }
	| { outcome: 'invalid'; errors: RegistrationErrors };

export type RegistrationErrors = Partial<Record<keyof RegistrationFields, string>>;

/** Validates and tidies what a Player entered. Email is matched trimmed and lowercased. */
function parseRegistrationFields(
	fields: RegistrationFields
):
	| { ok: true; player: { firstName: string; lastName: string; email: string; phone: string | null } }
	| { ok: false; errors: RegistrationErrors } {
	const firstName = fields.firstName.trim();
	const lastName = fields.lastName.trim();
	const email = fields.email.trim().toLowerCase();
	const errors: RegistrationErrors = {};
	if (firstName === '') errors.firstName = 'Enter your first name.';
	if (lastName === '') errors.lastName = 'Enter your last name.';
	if (email === '') errors.email = 'Enter your email address.';
	else if (!EMAIL.test(email)) errors.email = 'Enter a valid email address.';
	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return { ok: true, player: { firstName, lastName, email, phone: fields.phone.trim() || null } };
}

/** A Registration's confirmation email is queued again at most this often. */
const CONFIRMATION_RESEND_INTERVAL_MS = 10 * 60 * 1000;

/** SQL: the number of confirmed Registrations in Tournament `t` (the query must alias it `t`). */
export const CONFIRMED_COUNT = `(SELECT COUNT(*) FROM registrations
	WHERE tournament_id = t.id AND status = 'confirmed')`;

/** SQL: online Registration is open for Tournament `t` at the instant bound to `?`. */
const REGISTRATION_OPEN = `t.status = 'published' AND ? < t.registration_deadline`;

/**
 * SQL for the Waitlist position of the waitlisted Registration `r`: first come, first served,
 * by creation time and then ID. The query must alias the Registration `r`.
 */
export const WAITLIST_POSITION = `(SELECT COUNT(*) FROM registrations w
	WHERE w.tournament_id = r.tournament_id AND w.status = 'waitlisted'
	AND (w.created_at < r.created_at OR (w.created_at = r.created_at AND w.id <= r.id)))`;

/** A Registration that isn't cancelled, as an Admin sees it. */
export interface Registration {
	id: number;
	status: RegistrationStatus;
	/** ISO-8601 UTC. Sets the Waitlist order. */
	createdAt: string;
	player: Player;
}

interface RegistrationRow {
	id: number;
	status: RegistrationStatus;
	created_at: string;
	player_id: number;
	first_name: string;
	last_name: string;
	email: string | null;
	phone: string | null;
}

/** How full a Tournament is, as the public sees it. */
export interface Seats {
	/** Confirmed Registrations. */
	registered: number;
	seatsLeft: number;
	waitlisted: number;
}

/** A random, unguessable token for a Registration's cancel link. */
export function newCancelToken(): string {
	const bytes = crypto.getRandomValues(new Uint8Array(32));
	return btoa(String.fromCharCode(...bytes))
		.replaceAll('+', '-')
		.replaceAll('/', '_')
		.replace(/=+$/, '');
}

/**
 * SQL: the `json_object` arguments every email about Registration `r` carries: its Tournament `t`,
 * its Player `p` and its cancel link.
 */
export const REGISTRATION_EMAIL_FIELDS = `'tournamentId', t.id,
	'tournamentName', t.name,
	'startsAt', t.starts_at,
	'firstName', p.first_name,
	'lastName', p.last_name,
	'cancelPath', '/cancel/' || r.cancel_token`;

/**
 * A statement that queues a confirmation email for each Registration `r` matching `where`,
 * which uses the parameters after `now`.
 */
export function queueConfirmation(db: D1Database, where: string, now: string, ...params: unknown[]) {
	return db
		.prepare(
			`INSERT INTO outbox_emails (recipient, kind, data, created_at)
			SELECT p.email, 'confirmation', json_object(
				${REGISTRATION_EMAIL_FIELDS},
				'status', r.status,
				'waitlistPosition', CASE WHEN r.status = 'waitlisted' THEN ${WAITLIST_POSITION} END
			), ?
			FROM registrations r
			JOIN players p ON p.id = r.player_id
			JOIN tournaments t ON t.id = r.tournament_id
			WHERE ${where}`
		)
		.bind(now, ...params);
}

/** The Registration operations of the card room domain module. */
export function registrationOperations(db: D1Database) {
	/** Whether online Registration is open: the Tournament is Published and `now` is before its deadline. */
	async function isRegistrationOpen(tournamentId: number, now: Date): Promise<boolean> {
		const row = await db
			.prepare(`SELECT 1 FROM tournaments t WHERE t.id = ? AND ${REGISTRATION_OPEN}`)
			.bind(tournamentId, now.toISOString())
			.first();
		return row !== null;
	}

	return {
		isRegistrationOpen,

		/** Whether online Registration is open for any Tournament at `now`. */
		async hasOpenRegistration(now: Date): Promise<boolean> {
			const row = await db
				.prepare(`SELECT 1 FROM tournaments t WHERE ${REGISTRATION_OPEN} LIMIT 1`)
				.bind(now.toISOString())
				.first();
			return row !== null;
		},

		/** Registers a Player online for a Published Tournament. */
		async register(tournamentId: number, fields: RegistrationFields, now: Date): Promise<RegisterResult> {
			const at = now.toISOString();
			if (!(await isRegistrationOpen(tournamentId, now))) return { outcome: 'closed' };

			const parsed = parseRegistrationFields(fields);
			if (!parsed.ok) return { outcome: 'invalid', errors: parsed.errors };
			const { firstName, lastName, email, phone } = parsed.player;

			const cancelToken = newCancelToken();
			const resendCutoff = new Date(now.getTime() - CONFIRMATION_RESEND_INTERVAL_MS).toISOString();
			/** This Player's earlier active Registration for the Tournament, whose email may be resent. */
			const earlierDueForResend = `r.tournament_id = ? AND r.status <> 'cancelled' AND r.cancel_token <> ?
				AND r.player_id = (SELECT id FROM players WHERE email = ?)
				AND (r.confirmation_queued_at IS NULL OR r.confirmation_queued_at <= ?)`;
			const earlierParams = [tournamentId, cancelToken, email, resendCutoff];

			// The Player this email belongs to, before the registration creates or renames them.
			const existing = await db
				.prepare(`SELECT ${PLAYER_COLUMNS} FROM players WHERE email = ?`)
				.bind(email)
				.first<PlayerRow>();
			const takesNewName = !existing || !sameName(toPlayer(existing), { firstName, lastName });
			const namesake = takesNewName ? await findNamesake(db, { firstName, lastName }, existing?.id ?? null) : null;

			const actor = `${firstName} ${lastName}`;
			/** A statement recording a Player entry by this Player, `message` being SQL over `t`, `p` and `r`. */
			const logRegistration = (message: string, where: string, ...params: unknown[]) =>
				db
					.prepare(
						`INSERT INTO log_entries (at, kind, level, actor, message, tournament_id, player_id)
						SELECT ?, 'player', 'info', ?, ${message}, t.id, p.id
						FROM registrations r
						JOIN players p ON p.id = r.player_id
						JOIN tournaments t ON t.id = r.tournament_id
						WHERE ${where}`
					)
					.bind(at, actor, ...params);

			await db.batch([
				db
					.prepare(
						`INSERT INTO players (first_name, last_name, email, phone, created_at)
						VALUES (?, ?, ?, ?, ?)
						ON CONFLICT (email) DO UPDATE SET
							first_name = excluded.first_name,
							last_name = excluded.last_name,
							phone = COALESCE(excluded.phone, players.phone)`
					)
					.bind(firstName, lastName, email, phone, at),
				// Online registration may give a Player another Player's name, but an Admin should know.
				...(namesake
					? [
							db
								.prepare(
									`INSERT INTO log_entries (at, kind, level, actor, message, tournament_id, player_id, related_player_id)
									SELECT ?, 'player', 'warning', ?, ?, ?, id, ? FROM players WHERE email = ?`
								)
								.bind(at, actor, `Possible duplicate Player: ${actor}`, tournamentId, namesake.id, email)
						]
					: []),
				db
					.prepare(
						`INSERT INTO registrations (
							tournament_id, player_id, status, source, cancel_token, created_at, confirmation_queued_at
						)
						SELECT t.id, p.id,
							CASE WHEN ${CONFIRMED_COUNT} < t.seat_limit THEN 'confirmed' ELSE 'waitlisted' END,
							'online', ?, ?, ?
						FROM tournaments t, players p
						WHERE t.id = ? AND ${REGISTRATION_OPEN} AND p.email = ?
							AND NOT EXISTS (SELECT 1 FROM registrations
								WHERE tournament_id = t.id AND player_id = p.id AND status <> 'cancelled')`
					)
					.bind(cancelToken, at, at, tournamentId, at, email),
				logRegistration(
					`'Registered for ' || t.name || CASE r.status WHEN 'confirmed' THEN ': confirmed.'
						ELSE ': waitlisted at position ' || ${WAITLIST_POSITION} || '.' END`,
					'r.cancel_token = ?',
					cancelToken
				),
				queueConfirmation(db, 'r.cancel_token = ?', at, cancelToken),
				// A repeat registration, recorded before the resend below marks it as sent.
				logRegistration(
					`'Registered again for ' || t.name || ', already ' || r.status || ': ' || CASE
						WHEN r.confirmation_queued_at IS NULL OR r.confirmation_queued_at <= ?
						THEN 'resent the confirmation email.'
						ELSE 'the confirmation email went out in the last 10 minutes, so it wasn''t resent.' END`,
					`r.tournament_id = ? AND r.status <> 'cancelled' AND r.cancel_token <> ?
						AND r.player_id = (SELECT id FROM players WHERE email = ?)`,
					resendCutoff,
					tournamentId,
					cancelToken,
					email
				),
				queueConfirmation(db, earlierDueForResend, at, ...earlierParams),
				db
					.prepare(`UPDATE registrations AS r SET confirmation_queued_at = ? WHERE ${earlierDueForResend}`)
					.bind(at, ...earlierParams)
			]);

			const standing = await db
				.prepare(
					`SELECT r.status, r.cancel_token = ? AS is_new,
						CASE WHEN r.status = 'waitlisted' THEN ${WAITLIST_POSITION} END AS waitlist_position
					FROM registrations r
					WHERE r.tournament_id = ? AND r.status <> 'cancelled'
						AND r.player_id = (SELECT id FROM players WHERE email = ?)`
				)
				.bind(cancelToken, tournamentId, email)
				.first<{ status: RegistrationStatus; is_new: number; waitlist_position: number | null }>();
			// Registration closed between the check above and the write.
			if (!standing) return { outcome: 'closed' };
			if (!standing.is_new) {
				return {
					outcome: 'already registered',
					status: standing.status,
					waitlistPosition: standing.waitlist_position
				};
			}
			if (standing.status === 'confirmed') return { outcome: 'confirmed' };
			return { outcome: 'waitlisted', waitlistPosition: standing.waitlist_position! };
		},

		/** A Tournament's confirmed Registrations, then its Waitlist, each in order. */
		async listRegistrations(tournamentId: number): Promise<Registration[]> {
			const { results } = await db
				.prepare(
					`SELECT r.id, r.status, r.created_at,
						p.id AS player_id, p.first_name, p.last_name, p.email, p.phone
					FROM registrations r JOIN players p ON p.id = r.player_id
					WHERE r.tournament_id = ? AND r.status <> 'cancelled'
					ORDER BY r.status = 'waitlisted', r.created_at, r.id`
				)
				.bind(tournamentId)
				.all<RegistrationRow>();
			return results.map((row) => ({
				id: row.id,
				status: row.status,
				createdAt: row.created_at,
				player: {
					id: row.player_id,
					firstName: row.first_name,
					lastName: row.last_name,
					email: row.email,
					phone: row.phone
				}
			}));
		},

		/** How many seats a Tournament has taken and left, and how many are on its Waitlist. */
		async getSeats(tournamentId: number): Promise<Seats> {
			const row = await db
				.prepare(
					`SELECT t.seat_limit,
						${CONFIRMED_COUNT} AS registered,
						(SELECT COUNT(*) FROM registrations WHERE tournament_id = t.id AND status = 'waitlisted') AS waitlisted
					FROM tournaments t WHERE t.id = ?`
				)
				.bind(tournamentId)
				.first<{ seat_limit: number; registered: number; waitlisted: number }>();
			if (!row) return { registered: 0, seatsLeft: 0, waitlisted: 0 };
			return {
				registered: row.registered,
				seatsLeft: Math.max(0, row.seat_limit - row.registered),
				waitlisted: row.waitlisted
			};
		}
	};
}
