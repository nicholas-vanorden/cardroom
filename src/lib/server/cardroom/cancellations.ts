import {
	CONFIRMED_COUNT,
	REGISTRATION_EMAIL_FIELDS,
	WAITLIST_POSITION,
	type RegistrationStatus
} from './registrations.ts';

/**
 * Whether a Registration can be cancelled from its cancel link: it can until the Tournament's
 * start time, unless it is already cancelled or the Tournament is a Cancelled Tournament.
 */
export type CancelState = 'cancellable' | 'already cancelled' | 'too late' | 'tournament cancelled';

/** What a Player sees on their Registration's cancel link page. */
export interface CancelView {
	tournament: {
		id: number;
		name: string;
		/** ISO-8601 UTC. */
		startsAt: string;
	};
	firstName: string;
	lastName: string;
	status: RegistrationStatus | 'cancelled';
	/** Null unless waitlisted. */
	waitlistPosition: number | null;
	state: CancelState;
}

export type CancelResult =
	| { outcome: 'cancelled' }
	| { outcome: 'not found' }
	| { outcome: Exclude<CancelState, 'cancellable'> };

/** Which Registration to cancel: by its cancel link's token, or (for an Admin) by its ID. */
type RegistrationMatch = { cancelToken: string } | { id: number };

/**
 * The promotion rule. Returns the statements that, run in a batch, move the oldest waitlisted
 * Registrations of each Tournament `t` matching `trigger` up to confirmed until its confirmed
 * count reaches the Seat Limit, queueing a "promoted" email for each, but only while the
 * Tournament is Published and `now` is before its Registration Deadline. `trigger` is SQL about
 * the Tournament `t`, with its parameters. `seatsFreed` is how many confirmed seats a later
 * statement in the same batch frees. Promotion only ever fills up to the Seat Limit.
 * A promoted Player without an email address (a phone-in) is moved up but not emailed. Each
 * Player moved up gets a system Log entry.
 */
export function promotionStatements(
	db: D1Database,
	now: string,
	trigger: { sql: string; params: unknown[] },
	{ seatsFreed = 0 }: { seatsFreed?: number } = {}
): D1PreparedStatement[] {
	/** The waitlisted Registration `r` fits in the seats its Tournament has left. */
	const promotable = `r.status = 'waitlisted' AND EXISTS (
		SELECT 1 FROM tournaments t
		WHERE t.id = r.tournament_id AND t.status = 'published' AND ? < t.registration_deadline
			AND (${trigger.sql})
			AND ${WAITLIST_POSITION} <= t.seat_limit - (${CONFIRMED_COUNT} - ${seatsFreed}))`;
	const promotableParams = [now, ...trigger.params];

	return [
		db
			.prepare(
				`INSERT INTO outbox_emails (recipient, kind, data, created_at)
				SELECT p.email, 'promoted', json_object(${REGISTRATION_EMAIL_FIELDS}), ?
				FROM registrations r
				JOIN players p ON p.id = r.player_id
				JOIN tournaments t ON t.id = r.tournament_id
				WHERE p.email IS NOT NULL AND ${promotable}`
			)
			.bind(now, ...promotableParams),
		// The Log (ADR 0009): a system entry for each Player moved up, emailed or not.
		db
			.prepare(
				`INSERT INTO log_entries (at, kind, level, actor, message, tournament_id, player_id)
				SELECT ?, 'system', 'info', NULL,
					'Moved ' || p.first_name || ' ' || p.last_name || ' up from the Waitlist for ' || t.name || '.',
					t.id, p.id
				FROM registrations r
				JOIN players p ON p.id = r.player_id
				JOIN tournaments t ON t.id = r.tournament_id
				WHERE ${promotable}`
			)
			.bind(now, ...promotableParams),
		db
			.prepare(`UPDATE registrations AS r SET status = 'confirmed' WHERE ${promotable}`)
			.bind(...promotableParams)
	];
}

/**
 * The cancellation rule, shared by a Player's cancel link and an Admin removing a Registration.
 * Returns the statements that, run as one batch, cancel the active Registration matching `match`
 * in a Published Tournament and, when it held a confirmed seat, apply the promotion rule to
 * fill the seat it frees. Cancelling a waitlisted Registration moves no one up. With
 * `untilStart`, nothing happens once the Tournament has started: a Player's cancel link passes
 * it, an Admin's removal won't. The last statement is the cancellation itself.
 */
export function cancellationStatements(
	db: D1Database,
	match: RegistrationMatch,
	now: string,
	{ untilStart }: { untilStart: boolean }
): D1PreparedStatement[] {
	const [column, value] = 'cancelToken' in match ? ['cancel_token', match.cancelToken] : ['id', match.id];
	const startCheck = untilStart ? 'AND ? < t.starts_at' : '';
	const startParams = untilStart ? [now] : [];

	/** The Registration being cancelled holds a confirmed seat in Tournament `t`. */
	const freesASeat = `EXISTS (SELECT 1 FROM registrations c
		WHERE c.${column} = ? AND c.status = 'confirmed' AND c.tournament_id = t.id) ${startCheck}`;

	return [
		...promotionStatements(db, now, { sql: freesASeat, params: [value, ...startParams] }, { seatsFreed: 1 }),
		db
			.prepare(
				`UPDATE registrations AS c SET status = 'cancelled', cancelled_at = ?
				WHERE c.${column} = ? AND c.status <> 'cancelled' AND EXISTS (
					SELECT 1 FROM tournaments t
					WHERE t.id = c.tournament_id AND t.status = 'published' ${startCheck})`
			)
			.bind(now, value, ...startParams)
	];
}

interface CancelViewRow {
	status: CancelView['status'];
	waitlist_position: number | null;
	tournament_id: number;
	tournament_name: string;
	starts_at: string;
	tournament_status: string;
	first_name: string;
	last_name: string;
}

function cancelState(row: CancelViewRow, now: Date): CancelState {
	if (row.status === 'cancelled') return 'already cancelled';
	if (row.tournament_status === 'cancelled') return 'tournament cancelled';
	if (now.toISOString() >= row.starts_at) return 'too late';
	return 'cancellable';
}

/** The cancel-link operations of the card room domain module. */
export function cancellationOperations(db: D1Database) {
	async function getCancelView(token: string, now: Date): Promise<CancelView | null> {
		const row = await db
			.prepare(
				`SELECT r.status,
					CASE WHEN r.status = 'waitlisted' THEN ${WAITLIST_POSITION} END AS waitlist_position,
					t.id AS tournament_id, t.name AS tournament_name, t.starts_at,
					t.status AS tournament_status, p.first_name, p.last_name
				FROM registrations r
				JOIN tournaments t ON t.id = r.tournament_id
				JOIN players p ON p.id = r.player_id
				WHERE r.cancel_token = ?`
			)
			.bind(token)
			.first<CancelViewRow>();
		if (!row) return null;
		return {
			tournament: { id: row.tournament_id, name: row.tournament_name, startsAt: row.starts_at },
			firstName: row.first_name,
			lastName: row.last_name,
			status: row.status,
			waitlistPosition: row.waitlist_position,
			state: cancelState(row, now)
		};
	}

	return {
		/** The Registration behind a cancel link, or null if there is none. Changes nothing. */
		getCancelView,

		/**
		 * Cancels the Registration behind a cancel link, which a Player can do until the
		 * Tournament's start time, moving the Waitlist up if a confirmed seat opens before the
		 * Registration Deadline.
		 */
		async cancelByToken(token: string, now: Date): Promise<CancelResult> {
			const at = now.toISOString();
			const statements = cancellationStatements(db, { cancelToken: token }, at, { untilStart: true });
			const results = await db.batch([
				...statements,
				// Recorded only if the cancellation just before it changed the Registration.
				db
					.prepare(
						`INSERT INTO log_entries (at, kind, level, actor, message, tournament_id, player_id)
						SELECT ?, 'player', 'info', p.first_name || ' ' || p.last_name,
							'Cancelled their Registration for ' || t.name || '.', t.id, p.id
						FROM registrations r
						JOIN players p ON p.id = r.player_id
						JOIN tournaments t ON t.id = r.tournament_id
						WHERE r.cancel_token = ? AND changes() = 1`
					)
					.bind(at, token)
			]);
			if (results[statements.length - 1].meta.changes === 1) return { outcome: 'cancelled' };

			const view = await getCancelView(token, now);
			if (!view) return { outcome: 'not found' };
			// Cancellable a moment ago but not now: someone else cancelled it in between.
			if (view.state === 'cancellable') return { outcome: 'already cancelled' };
			return { outcome: view.state };
		}
	};
}
