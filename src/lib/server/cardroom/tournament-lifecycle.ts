import { fromCardRoomLocal } from '#lib/time.ts';

/** The outcome of publishing, cancelling or deleting a Tournament: done, or refused with an explanation. */
export type LifecycleResult = { ok: true } | { ok: false; error: string };

export type CopyTournamentResult = { ok: true; tournamentId: number } | { ok: false; error: string };

/**
 * The columns a copy takes from the original Tournament unchanged: every field an Admin sets,
 * except the start time and Registration Deadline. A new Tournament column an Admin sets
 * belongs here too.
 */
const COPIED_COLUMNS = `name, buy_in_cents, rebuy_price_cents, rebuy_chips, rebuy_period, add_on_price_cents,
	add_on_chips, starting_chips, notes, seat_limit, show_registrant_names, counts_toward_leaderboard`;

/** The Tournament lifecycle operations of the card room domain module: copy, cancel and delete. */
export function tournamentLifecycleOperations(db: D1Database) {
	/** The refusal for a Tournament that isn't in the status an operation needs, or doesn't exist. */
	async function refusal(id: number, wrongStatus: string): Promise<Extract<LifecycleResult, { ok: false }>> {
		const exists = await db.prepare(`SELECT 1 FROM tournaments WHERE id = ?`).bind(id).first();
		return { ok: false, error: exists ? wrongStatus : 'Tournament not found.' };
	}

	return {
		/**
		 * Cancels a Published Tournament, making it a Cancelled Tournament: online Registration
		 * closes and its Registrations are void. In the same write, queues a "tournament cancelled"
		 * email for every confirmed and waitlisted Player who has an email address.
		 */
		async cancelTournament(id: number, now: Date): Promise<LifecycleResult> {
			const [, cancelled] = await db.batch([
				db
					.prepare(
						`INSERT INTO outbox_emails (recipient, kind, data, created_at)
						SELECT p.email, 'tournament cancelled', json_object(
							'tournamentId', t.id,
							'tournamentName', t.name,
							'startsAt', t.starts_at,
							'firstName', p.first_name,
							'lastName', p.last_name
						), ?
						FROM registrations r
						JOIN players p ON p.id = r.player_id
						JOIN tournaments t ON t.id = r.tournament_id
						WHERE t.id = ? AND t.status = 'published'
							AND r.status IN ('confirmed', 'waitlisted') AND p.email IS NOT NULL
						ORDER BY r.status = 'waitlisted', r.created_at, r.id`
					)
					.bind(now.toISOString(), id),
				db.prepare(`UPDATE tournaments SET status = 'cancelled' WHERE id = ? AND status = 'published'`).bind(id)
			]);
			if (cancelled.meta.changes === 1) return { ok: true };
			return refusal(id, 'Only a Published Tournament can be cancelled.');
		},

		/**
		 * Deletes a Draft. Only a Draft can be deleted: it has never been public, so it has no
		 * Registrations or Results.
		 */
		async deleteDraft(id: number): Promise<LifecycleResult> {
			const { meta } = await db.prepare(`DELETE FROM tournaments WHERE id = ? AND status = 'draft'`).bind(id).run();
			if (meta.changes === 1) return { ok: true };
			return refusal(id, 'Only a Draft can be deleted.');
		},

		/**
		 * Copies any Tournament into a new Draft starting at `startsAt` (Card Room wall-clock time,
		 * "YYYY-MM-DDTHH:mm"). Every field is copied, and the Registration Deadline keeps the same
		 * offset from the start as in the original. Registrations and Results are not copied.
		 */
		async copyTournament(id: number, startsAt: string, now: Date): Promise<CopyTournamentResult> {
			const start = fromCardRoomLocal(startsAt);
			if (!start) return { ok: false, error: 'Enter the date and start time.' };

			const original = await db
				.prepare(`SELECT starts_at, registration_deadline FROM tournaments WHERE id = ?`)
				.bind(id)
				.first<{ starts_at: string; registration_deadline: string }>();
			if (!original) return { ok: false, error: 'Tournament not found.' };

			const offsetMs = Date.parse(original.starts_at) - Date.parse(original.registration_deadline);
			const deadline = new Date(start.getTime() - offsetMs);

			const row = await db
				.prepare(
					`INSERT INTO tournaments (${COPIED_COLUMNS}, starts_at, registration_deadline, created_at)
					SELECT ${COPIED_COLUMNS}, ?, ?, ? FROM tournaments WHERE id = ?
					RETURNING id`
				)
				.bind(start.toISOString(), deadline.toISOString(), now.toISOString(), id)
				.first<{ id: number }>();
			if (!row) return { ok: false, error: 'Tournament not found.' };
			return { ok: true, tournamentId: row.id };
		}
	};
}
