import { cancellationStatements } from './cancellations.ts';
import {
	findNamesake,
	nameTaken,
	parseDetails,
	sameName,
	toPlayer,
	type Player,
	type PlayerClashes,
	type PlayerErrors,
	type PlayerRow
} from './players.ts';
import {
	CONFIRMED_COUNT,
	newCancelToken,
	queueConfirmation,
	WAITLIST_POSITION,
	type RegistrationFields,
	type RegistrationStatus
} from './registrations.ts';

/**
 * Who an Admin adds a Registration for: an existing Player picked from a search, or a Player
 * entered by hand (first and last name required, email and phone optional), such as a phone-in.
 */
export type AdminRegistrant = { playerId: number } | RegistrationFields;

export type AddRegistrationResult =
	| { outcome: 'confirmed' }
	| { outcome: 'waitlisted'; waitlistPosition: number }
	/** The Player already has an active Registration for the Tournament; nothing new was created. */
	| {
			outcome: 'already registered';
			status: RegistrationStatus;
			/** Null when confirmed. */
			waitlistPosition: number | null;
	  }
	/** The Tournament isn't Published (a Draft or a Cancelled Tournament), or doesn't exist. */
	| { outcome: 'closed' }
	/** The picked Player doesn't exist, for example because they were merged away. */
	| { outcome: 'player not found' }
	/** `clashes` names the other Player whose name was entered, for a hand-entered Player. */
	| { outcome: 'invalid'; errors: PlayerErrors; clashes?: PlayerClashes };

export type RemoveRegistrationResult =
	/**
	 * `promoted` lists the Players moved up from the Waitlist into the freed seat. Those with an
	 * email are sent a "promoted" email; the Admin has to tell the others.
	 */
	| { outcome: 'removed'; promoted: Player[] }
	/** No such Registration in this Tournament. */
	| { outcome: 'not found' }
	| { outcome: 'already cancelled' }
	/** The Tournament is a Cancelled Tournament, so its Registrations are already void. */
	| { outcome: 'tournament cancelled' };

/** The Admin's Registration operations of the card room domain module. */
export function adminRegistrationOperations(db: D1Database) {
	async function isPublished(tournamentId: number): Promise<boolean> {
		const row = await db
			.prepare(`SELECT 1 FROM tournaments WHERE id = ? AND status = 'published'`)
			.bind(tournamentId)
			.first();
		return row !== null;
	}

	/**
	 * The Player a Registration is for: the picked one, or the one entered by hand. An entered
	 * email is matched as online Registration matches it: a Player who already has it is used,
	 * with their name updated to what was entered, and their phone too unless it was left blank.
	 * Refused when that creates a Player with, or renames one to, another Player's name.
	 */
	async function resolvePlayer(
		registrant: AdminRegistrant,
		at: string
	): Promise<{ ok: true; id: number; email: string | null } | { ok: false; result: AddRegistrationResult }> {
		if ('playerId' in registrant) {
			const row = await db
				.prepare(`SELECT id, email FROM players WHERE id = ?`)
				.bind(registrant.playerId)
				.first<{ id: number; email: string | null }>();
			return row ? { ok: true, ...row } : { ok: false, result: { outcome: 'player not found' } };
		}

		const parsed = parseDetails(registrant);
		if (!parsed.ok) return { ok: false, result: { outcome: 'invalid', errors: parsed.errors } };
		const { firstName, lastName, email, phone } = parsed.details;

		const owner =
			email === null
				? null
				: await db
						.prepare(`SELECT id, first_name AS firstName, last_name AS lastName FROM players WHERE email = ?`)
						.bind(email)
						.first<{ id: number; firstName: string; lastName: string }>();
		// As in updatePlayer, only a new or changed name is checked, so a Player who shares a name
		// through online registration can still be registered by hand under it.
		if (!owner || !sameName(parsed.details, owner)) {
			const namesake = await findNamesake(db, parsed.details, owner?.id ?? null);
			if (namesake) return { ok: false, result: { outcome: 'invalid', ...nameTaken(namesake) } };
		}

		const row = await db
			.prepare(
				`INSERT INTO players (first_name, last_name, email, phone, created_at) VALUES (?, ?, ?, ?, ?)
				ON CONFLICT (email) DO UPDATE SET
					first_name = excluded.first_name,
					last_name = excluded.last_name,
					phone = COALESCE(excluded.phone, players.phone)
				RETURNING id, email`
			)
			.bind(firstName, lastName, email, phone, at)
			.first<{ id: number; email: string | null }>();
		return { ok: true, ...row! };
	}

	return {
		/**
		 * Adds a Registration an Admin entered, such as a phone-in, to a Published Tournament, at
		 * any time: the Registration Deadline only closes online Registration. It is confirmed
		 * while seats are left, and waitlisted otherwise unless the Admin chooses `overSeatLimit`,
		 * which confirms it beyond the Seat Limit. A Player with an email is sent the same
		 * confirmation, with its cancel link, as online Registration sends.
		 */
		async addRegistration(
			tournamentId: number,
			registrant: AdminRegistrant,
			{ overSeatLimit }: { overSeatLimit: boolean },
			now: Date
		): Promise<AddRegistrationResult> {
			const at = now.toISOString();
			if (!(await isPublished(tournamentId))) return { outcome: 'closed' };

			const player = await resolvePlayer(registrant, at);
			if (!player.ok) return player.result;

			const cancelToken = newCancelToken();
			await db.batch([
				db
					.prepare(
						`INSERT INTO registrations (
							tournament_id, player_id, status, source, cancel_token, created_at, confirmation_queued_at
						)
						SELECT t.id, ?,
							CASE WHEN ? OR ${CONFIRMED_COUNT} < t.seat_limit THEN 'confirmed' ELSE 'waitlisted' END,
							'admin', ?, ?, ?
						FROM tournaments t
						WHERE t.id = ? AND t.status = 'published'
							AND NOT EXISTS (SELECT 1 FROM registrations
								WHERE tournament_id = t.id AND player_id = ? AND status <> 'cancelled')`
					)
					.bind(
						player.id,
						overSeatLimit ? 1 : 0,
						cancelToken,
						at,
						player.email === null ? null : at,
						tournamentId,
						player.id
					),
				queueConfirmation(db, 'r.cancel_token = ? AND p.email IS NOT NULL', at, cancelToken)
			]);

			const standing = await db
				.prepare(
					`SELECT r.status, r.cancel_token = ? AS is_new,
						CASE WHEN r.status = 'waitlisted' THEN ${WAITLIST_POSITION} END AS waitlist_position
					FROM registrations r
					WHERE r.tournament_id = ? AND r.player_id = ? AND r.status <> 'cancelled'`
				)
				.bind(cancelToken, tournamentId, player.id)
				.first<{ status: RegistrationStatus; is_new: number; waitlist_position: number | null }>();
			// The Tournament was cancelled between the check above and the write.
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

		/**
		 * Removes a Tournament's Registration by the same cancellation rule as a Player's cancel
		 * link, except that an Admin can do it at any time, even after the start: a confirmed seat
		 * freed before the Registration Deadline moves the oldest waitlisted Registrations up, but
		 * never past the Seat Limit.
		 */
		async removeRegistration(
			tournamentId: number,
			registrationId: number,
			now: Date
		): Promise<RemoveRegistrationResult> {
			const found = await db
				.prepare(
					`SELECT r.status, t.status AS tournament_status
					FROM registrations r JOIN tournaments t ON t.id = r.tournament_id
					WHERE r.id = ? AND r.tournament_id = ?`
				)
				.bind(registrationId, tournamentId)
				.first<{ status: string; tournament_status: string }>();
			if (!found) return { outcome: 'not found' };
			if (found.status === 'cancelled') return { outcome: 'already cancelled' };
			if (found.tournament_status !== 'published') return { outcome: 'tournament cancelled' };

			/** The Tournament's Registrations with this status, with their Players. */
			const withStatus = (status: RegistrationStatus) =>
				db
					.prepare(
						`SELECT r.id AS registration_id, p.id, p.first_name, p.last_name, p.email, p.phone
						FROM registrations r JOIN players p ON p.id = r.player_id
						WHERE r.tournament_id = ? AND r.status = ?
						ORDER BY r.created_at, r.id`
					)
					.bind(tournamentId, status);
			const cancellation = cancellationStatements(db, { id: registrationId }, now.toISOString(), {
				untilStart: false
			});
			const [before, ...rest] = await db.batch<PlayerRow & { registration_id: number }>([
				withStatus('waitlisted'),
				...cancellation,
				withStatus('confirmed')
			]);
			const cancelled = rest[cancellation.length - 1];
			const after = rest[cancellation.length];
			if (cancelled.meta.changes !== 1) return { outcome: 'already cancelled' };

			// Promoted: waitlisted before the cancellation, confirmed after it.
			const waitlistedBefore = new Set(before.results.map((row) => row.registration_id));
			const promoted = after.results.filter((row) => waitlistedBefore.has(row.registration_id)).map(toPlayer);
			return { outcome: 'removed', promoted };
		}
	};
}
