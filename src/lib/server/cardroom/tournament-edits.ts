import { promotionStatements } from './cancellations.ts';
import type { TournamentFields, TournamentStatus } from './index.ts';
import { adminEntry, logStatementIfChanged } from './log.ts';
import { parseTournamentFields, tournamentColumnValues, type FieldErrors } from './tournament-fields.ts';

const CANCELLED_ERROR = "A Cancelled Tournament can't be edited.";

export type UpdateTournamentResult =
	| { ok: true }
	| { ok: false; errors: FieldErrors }
	| { ok: false; error: string };

/** The Tournament editing operation of the card room domain module. */
export function tournamentEditOperations(db: D1Database) {
	return {
		/**
		 * Replaces every field of a Draft or Published Tournament with what an Admin entered, or
		 * reports what's wrong with it. A Cancelled Tournament can't be edited.
		 *
		 * When a Published Tournament's start time (its date or time of day) or Buy-in changes,
		 * queues a "tournament changed" email, in the same write, for every confirmed and
		 * waitlisted Player who has an email address. Other edits queue nothing.
		 *
		 * Raising the Seat Limit applies the promotion rule: before the Registration Deadline, the
		 * Waitlist moves up in order to fill the new seats. Lowering it removes no one.
		 */
		async updateTournament(
			id: number,
			fields: TournamentFields,
			now: Date,
			adminEmail: string
		): Promise<UpdateTournamentResult> {
			const current = await db
				.prepare(`SELECT status, seat_limit FROM tournaments WHERE id = ?`)
				.bind(id)
				.first<{ status: TournamentStatus; seat_limit: number }>();
			if (!current) return { ok: false, error: 'Tournament not found.' };
			if (current.status === 'cancelled') return { ok: false, error: CANCELLED_ERROR };

			const parsed = parseTournamentFields(fields);
			if (!parsed.ok) return parsed;
			const settings = parsed.settings;
			const columns = tournamentColumnValues(settings);
			const startsAt = settings.startsAt.toISOString();
			const seatLimitRaised = settings.seatLimit > current.seat_limit;

			const [, updated] = await db.batch([
				// Before the update, so the email can say what the start time and Buy-in were.
				db
					.prepare(
						`INSERT INTO outbox_emails (recipient, kind, data, created_at)
						SELECT p.email, 'tournament changed', json_object(
							'tournamentId', t.id,
							'tournamentName', ?,
							'startsAt', ?,
							'previousStartsAt', t.starts_at,
							'buyInCents', ?,
							'previousBuyInCents', t.buy_in_cents,
							'firstName', p.first_name,
							'lastName', p.last_name,
							'cancelPath', '/cancel/' || r.cancel_token
						), ?
						FROM registrations r
						JOIN players p ON p.id = r.player_id
						JOIN tournaments t ON t.id = r.tournament_id
						WHERE t.id = ? AND t.status = 'published' AND (t.starts_at <> ? OR t.buy_in_cents <> ?)
							AND r.status IN ('confirmed', 'waitlisted') AND p.email IS NOT NULL
						ORDER BY r.status = 'waitlisted', r.created_at, r.id`
					)
					.bind(settings.name, startsAt, settings.buyInCents, now.toISOString(), id, startsAt, settings.buyInCents),
				db
					.prepare(
						`UPDATE tournaments SET ${Object.keys(columns).map((c) => `${c} = ?`).join(', ')}
						WHERE id = ? AND status IN ('draft', 'published')`
					)
					.bind(...Object.values(columns), id),
				logStatementIfChanged(
					db,
					adminEntry(now, adminEmail, `Edited Tournament '${settings.name}'`, { tournamentId: id })
				),
				// After the update, so promotion fills up to the new Seat Limit.
				...(seatLimitRaised
					? promotionStatements(db, now.toISOString(), { sql: 't.id = ?', params: [id] })
					: [])
			]);
			if (updated.meta.changes === 1) return { ok: true };
			// Cancelled between the read above and the write.
			return { ok: false, error: CANCELLED_ERROR };
		}
	};
}
