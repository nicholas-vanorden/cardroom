import type { RegistrationStatus } from './registrations.ts';

/**
 * The email outbox (spec #3). Domain operations queue email here in the same database write
 * as the change that caused it; a scheduled sender delivers it later through Resend (ADR 0004).
 */

/** What a confirmation email needs: confirmed, or waitlisted with position, plus the cancel link. */
export interface ConfirmationEmailData {
	tournamentId: number;
	tournamentName: string;
	/** ISO-8601 UTC. */
	startsAt: string;
	firstName: string;
	lastName: string;
	status: RegistrationStatus;
	/** Null when confirmed. */
	waitlistPosition: number | null;
	/** The cancel link's path, e.g. "/cancel/<token>". The sender prefixes the site's base URL. */
	cancelPath: string;
}

export type OutboxEmail = {
	id: number;
	recipient: string;
	/** ISO-8601 UTC. */
	createdAt: string;
} & { kind: 'confirmation'; data: ConfirmationEmailData };

interface OutboxRow {
	id: number;
	recipient: string;
	kind: OutboxEmail['kind'];
	data: string;
	created_at: string;
}

/** The outbox operations of the card room domain module. */
export function outboxOperations(db: D1Database) {
	return {
		/** Email not yet sent, oldest first. */
		async listUnsentEmails(): Promise<OutboxEmail[]> {
			const { results } = await db
				.prepare(
					`SELECT id, recipient, kind, data, created_at FROM outbox_emails
					WHERE sent_at IS NULL ORDER BY id`
				)
				.all<OutboxRow>();
			return results.map((row) => ({
				id: row.id,
				recipient: row.recipient,
				kind: row.kind,
				data: JSON.parse(row.data),
				createdAt: row.created_at
			}));
		}
	};
}
