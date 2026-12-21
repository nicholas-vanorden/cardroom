import { renderEmail, type ReplyContact } from './emails.ts';
import { logStatement } from './log.ts';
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

/** What a "promoted" email needs: the Player moved up from the Waitlist to a confirmed seat. */
export interface PromotedEmailData {
	tournamentId: number;
	tournamentName: string;
	/** ISO-8601 UTC. */
	startsAt: string;
	firstName: string;
	lastName: string;
	/** The cancel link's path, e.g. "/cancel/<token>". */
	cancelPath: string;
}

/** What a "tournament changed" email needs: the start time and Buy-in, now and before. */
export interface TournamentChangedEmailData {
	tournamentId: number;
	tournamentName: string;
	/** ISO-8601 UTC. */
	startsAt: string;
	/** ISO-8601 UTC. */
	previousStartsAt: string;
	buyInCents: number;
	previousBuyInCents: number;
	firstName: string;
	lastName: string;
	/** The cancel link's path, e.g. "/cancel/<token>". */
	cancelPath: string;
}

/** What a "tournament cancelled" email needs. */
export interface TournamentCancelledEmailData {
	tournamentId: number;
	tournamentName: string;
	/** ISO-8601 UTC. */
	startsAt: string;
	firstName: string;
	lastName: string;
}

/** An email's template kind and the data it is rendered from. */
export type EmailContent =
	| { kind: 'confirmation'; data: ConfirmationEmailData }
	| { kind: 'promoted'; data: PromotedEmailData }
	| { kind: 'tournament changed'; data: TournamentChangedEmailData }
	| { kind: 'tournament cancelled'; data: TournamentCancelledEmailData };

export type OutboxEmail = {
	id: number;
	recipient: string;
	/** ISO-8601 UTC. */
	createdAt: string;
	/** Attempts to send it so far. */
	attempts: number;
	/** Why the last attempt failed, or null if none has. */
	lastError: string | null;
} & EmailContent;

/** An email ready to hand to the email service. */
export interface OutgoingEmail {
	to: string;
	subject: string;
	/** Plain text. */
	text: string;
	/** Stable per outbox email, so the email service can drop a repeated send of it. */
	idempotencyKey: string;
}

/**
 * Hands one email to the email service (Resend, ADR 0004). Resolves once it has accepted the
 * email; throws if it didn't.
 */
export type EmailSender = (email: OutgoingEmail) => Promise<void>;

export interface DeliverOutboxOptions {
	send: EmailSender;
	now: Date;
	/** The most emails to send in one UTC day. */
	dailyCap: number;
	/**
	 * The most sends to try in this run, whether they succeed or fail. Each one is a request
	 * to the email service, and a Worker may make only so many per invocation.
	 */
	maxSendsPerRun: number;
	/** The site's public base URL, e.g. "https://example.com", for links in the emails. */
	siteUrl: string;
	/** Who Players can call or text instead of replying. The line is left off if either part is blank. */
	contact: ReplyContact;
}

export interface DeliverOutboxResult {
	sent: number;
	failed: number;
}

interface OutboxRow {
	id: number;
	recipient: string;
	kind: OutboxEmail['kind'];
	data: string;
	created_at: string;
	attempts: number;
	last_error: string | null;
}

/** The outbox operations of the card room domain module. */
export function outboxOperations(db: D1Database) {
	return {
		/**
		 * Sends unsent email through `send`, oldest first, but email never tried before goes ahead
		 * of email that failed, so email that keeps failing can't hold back the rest.
		 * Stops at the daily cap; failures are recorded and retried on a later run.
		 */
		async deliverOutbox({
			send,
			now,
			dailyCap,
			maxSendsPerRun,
			siteUrl,
			contact
		}: DeliverOutboxOptions): Promise<DeliverOutboxResult> {
			const at = now.toISOString();
			const dayStart = `${at.slice(0, 10)}T00:00:00.000Z`;
			const sentToday = await db
				.prepare(`SELECT COUNT(*) AS n FROM outbox_emails WHERE sent_at >= ?`)
				.bind(dayStart)
				.first<{ n: number }>();
			const allowance = Math.max(0, dailyCap - sentToday!.n);
			if (allowance === 0) return { sent: 0, failed: 0 };

			// Rows are parsed one at a time, so one that can't be rendered fails alone.
			const { results } = await db
				.prepare(
					`SELECT id, recipient, kind, data FROM outbox_emails
					WHERE sent_at IS NULL ORDER BY attempts > 0, id`
				)
				.all<Pick<OutboxRow, 'id' | 'recipient' | 'kind' | 'data'>>();
			let sent = 0;
			let failed = 0;
			for (const row of results) {
				if (sent === allowance || sent + failed === maxSendsPerRun) break;
				let content: EmailContent | undefined;
				try {
					content = { kind: row.kind, data: JSON.parse(row.data) } as EmailContent;
					await send({
						to: row.recipient,
						...renderEmail(content, siteUrl, contact),
						idempotencyKey: `outbox-${row.id}`
					});
				} catch (e) {
					failed++;
					const error = e instanceof Error ? e.message : String(e);
					await db.batch([
						db
							.prepare(`UPDATE outbox_emails SET attempts = attempts + 1, last_error = ? WHERE id = ?`)
							.bind(error, row.id),
						logStatement(db, {
							at: now,
							kind: 'system',
							level: 'error',
							message: `Couldn't send the ${row.kind} email to ${row.recipient}: ${error}`,
							tournamentId: content?.data.tournamentId ?? null
						})
					]);
					continue;
				}
				sent++;
				await db
					.prepare(`UPDATE outbox_emails SET sent_at = ?, attempts = attempts + 1 WHERE id = ?`)
					.bind(at, row.id)
					.run();
			}
			// A run that did nothing, as most do, leaves the Log alone.
			if (sent > 0 || failed > 0) {
				await logStatement(db, {
					at: now,
					kind: 'system',
					level: failed > 0 ? 'warning' : 'info',
					message: `Email run: sent ${sent}, failed ${failed}.`
				}).run();
			}
			return { sent, failed };
		},

		/** Email not yet sent, oldest first. */
		async listUnsentEmails(): Promise<OutboxEmail[]> {
			const { results } = await db
				.prepare(
					`SELECT id, recipient, kind, data, created_at, attempts, last_error FROM outbox_emails
					WHERE sent_at IS NULL ORDER BY id`
				)
				.all<OutboxRow>();
			return results.map((row) => ({
				id: row.id,
				recipient: row.recipient,
				kind: row.kind,
				data: JSON.parse(row.data),
				createdAt: row.created_at,
				attempts: row.attempts,
				lastError: row.last_error
			}));
		}
	};
}
