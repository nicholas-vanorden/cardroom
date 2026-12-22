import { adminRegistrationOperations } from './admin-registrations.ts';
import { cancellationOperations } from './cancellations.ts';
import { leaderboardOperations } from './leaderboard.ts';
import { adminEntry, logOperations, logStatement } from './log.ts';
import { outboxOperations } from './outbox.ts';
import { playerMergeOperations } from './player-merge.ts';
import { playerOperations } from './players.ts';
import { publicRegistrantOperations } from './public-registrants.ts';
import { publicResultOperations } from './public-results.ts';
import { registrationOperations } from './registrations.ts';
import { resultOperations } from './results.ts';
import { seriesOperations } from './series.ts';
import { parseTournamentFields, tournamentColumnValues, type FieldErrors } from './tournament-fields.ts';
import { tournamentEditOperations } from './tournament-edits.ts';
import { tournamentLifecycleOperations, type LifecycleResult } from './tournament-lifecycle.ts';
import { weeklyResultOperations } from './weekly-results.ts';
import { weeklyTournaments } from './weekly-tournaments.ts';

export type {
	AddPlayerResult,
	DeletePlayerResult,
	NewPlayerErrors,
	NewPlayerFields,
	Player,
	PlayerClashes,
	PlayerErrors,
	PlayerFields,
	UpdatePlayerResult
} from './players.ts';
export type { MergePlayersResult } from './player-merge.ts';
export type {
	Entry,
	EntryErrors,
	EntryFields,
	ResultSheetRow,
	ResultTotals,
	SaveResultsResult,
	TournamentResult
} from './results.ts';
export type * from './weekly-tournaments.ts';
export type { CancelState, CancelView } from './cancellations.ts';
export type * from './admin-registrations.ts';
export type * from './public-results.ts';
export type { Leaderboard, LeaderboardPlayer, LeaderboardRow } from './leaderboard.ts';
export type * from './weekly-results.ts';
export type * from './series.ts';
export type * from './tournament-lifecycle.ts';
export type * from './tournament-edits.ts';
export type * from './public-registrants.ts';
export type {
	ListLogOptions,
	LogCursor,
	LogEntry,
	LogKind,
	LogLevel,
	LogPage,
	NewLogEntry
} from './log.ts';

export { renderEmail, type RenderedEmail, type ReplyContact } from './emails.ts';

export type {
	DeliverOutboxOptions,
	DeliverOutboxResult,
	EmailContent,
	EmailSender,
	OutboxEmail,
	OutgoingEmail
} from './outbox.ts';
export type {
	RegisterResult,
	Registration,
	RegistrationErrors,
	RegistrationFields,
	RegistrationStatus,
	Seats
} from './registrations.ts';

/** What an Admin enters for a Tournament, as the admin form submits it. */
export interface TournamentFields {
	name: string;
	/** Card Room wall-clock time, "YYYY-MM-DDTHH:mm". */
	startsAt: string;
	/** Card Room wall-clock time, or blank for one hour before the start. */
	registrationDeadline: string;
	/** Dollars, e.g. "60" or "60.50". */
	buyIn: string;
	/** Dollars, or blank when Rebuys aren't offered. */
	rebuyPrice: string;
	/** The chips a Rebuy buys, or blank when Rebuys aren't offered. */
	rebuyChips: string;
	rebuyPeriod: string;
	/** Dollars, or blank when no Add-on is offered. */
	addOnPrice: string;
	addOnChips: string;
	/** Dollars, or blank when Dealer Appreciation isn't offered. */
	dealerAppreciationPrice: string;
	/** The chips Dealer Appreciation buys, or blank when it isn't offered. */
	dealerAppreciationChips: string;
	/** Whether Dealer Appreciation is also offered with each Rebuy, not just the Buy-in. */
	dealerAppreciationWithRebuys: boolean;
	startingChips: string;
	notes: string;
	seatLimit: string;
	showRegistrantNames: boolean;
	countsTowardLeaderboard: boolean;
}

export type TournamentStatus = 'draft' | 'published' | 'cancelled';

/** A Tournament as the public sees it. Money is in cents; instants are ISO-8601 UTC. */
export interface PublicTournament {
	id: number;
	name: string;
	status: TournamentStatus;
	startsAt: string;
	registrationDeadline: string;
	buyInCents: number;
	/** Null when Rebuys aren't offered. */
	rebuyPriceCents: number | null;
	/** The chips a Rebuy buys. Null when Rebuys aren't offered. */
	rebuyChips: number | null;
	rebuyPeriod: string | null;
	/** Null when no Add-on is offered. */
	addOnPriceCents: number | null;
	addOnChips: number | null;
	/** Null when Dealer Appreciation isn't offered. It goes to the dealers, not the Prize Pool. */
	dealerAppreciationPriceCents: number | null;
	/** The chips Dealer Appreciation buys. Null when it isn't offered. */
	dealerAppreciationChips: number | null;
	/** Whether Dealer Appreciation is also offered with each Rebuy. Always false when it isn't offered. */
	dealerAppreciationWithRebuys: boolean;
	startingChips: number;
	notes: string;
	seatLimit: number;
}

/** A Tournament as an Admin sees it, including the settings the public never sees. */
export interface Tournament extends PublicTournament {
	showRegistrantNames: boolean;
	countsTowardLeaderboard: boolean;
}

export type PublishResult = LifecycleResult;

export type CreateTournamentResult =
	| { ok: true; tournament: Tournament }
	| { ok: false; errors: FieldErrors };

interface TournamentRow {
	id: number;
	name: string;
	status: TournamentStatus;
	starts_at: string;
	registration_deadline: string;
	buy_in_cents: number;
	rebuy_price_cents: number | null;
	rebuy_chips: number | null;
	rebuy_period: string | null;
	add_on_price_cents: number | null;
	add_on_chips: number | null;
	dealer_appreciation_price_cents: number | null;
	dealer_appreciation_chips: number | null;
	dealer_appreciation_with_rebuys: number;
	starting_chips: number;
	notes: string;
	seat_limit: number;
	show_registrant_names: number;
	counts_toward_leaderboard: number;
}

const TOURNAMENT_COLUMNS = `id, name, status, starts_at, registration_deadline, buy_in_cents,
	rebuy_price_cents, rebuy_chips, rebuy_period, add_on_price_cents, add_on_chips,
	dealer_appreciation_price_cents, dealer_appreciation_chips, dealer_appreciation_with_rebuys, starting_chips,
	notes, seat_limit, show_registrant_names, counts_toward_leaderboard`;

function toPublicTournament(row: TournamentRow): PublicTournament {
	return {
		id: row.id,
		name: row.name,
		status: row.status,
		startsAt: row.starts_at,
		registrationDeadline: row.registration_deadline,
		buyInCents: row.buy_in_cents,
		rebuyPriceCents: row.rebuy_price_cents,
		rebuyChips: row.rebuy_chips,
		rebuyPeriod: row.rebuy_period,
		addOnPriceCents: row.add_on_price_cents,
		addOnChips: row.add_on_chips,
		dealerAppreciationPriceCents: row.dealer_appreciation_price_cents,
		dealerAppreciationChips: row.dealer_appreciation_chips,
		dealerAppreciationWithRebuys: row.dealer_appreciation_with_rebuys === 1,
		startingChips: row.starting_chips,
		notes: row.notes,
		seatLimit: row.seat_limit
	};
}

function toTournament(row: TournamentRow): Tournament {
	return {
		...toPublicTournament(row),
		showRegistrantNames: row.show_registrant_names === 1,
		countsTowardLeaderboard: row.counts_toward_leaderboard === 1
	};
}

/** The card room's domain operations, over its D1 database. */
export function createCardRoom(db: D1Database) {
	return {
		...weeklyTournaments(db),

		/** Creates a Draft from what an Admin entered, or reports what's wrong with it. */
		async createTournament(fields: TournamentFields, now: Date, adminEmail: string): Promise<CreateTournamentResult> {
			const parsed = parseTournamentFields(fields);
			if (!parsed.ok) return parsed;
			const columns = { ...tournamentColumnValues(parsed.settings), created_at: now.toISOString() };

			const row = await db
				.prepare(
					`INSERT INTO tournaments (${Object.keys(columns).join(', ')})
					VALUES (${Object.keys(columns).map(() => '?').join(', ')})
					RETURNING ${TOURNAMENT_COLUMNS}`
				)
				.bind(...Object.values(columns))
				.first<TournamentRow>();
			const tournament = toTournament(row!);
			await logStatement(
				db,
				adminEntry(now, adminEmail, `Created Draft '${tournament.name}'`, { tournamentId: tournament.id })
			).run();

			return { ok: true, tournament };
		},

		/** Publishes a Draft, which puts it on the public schedule. */
		async publishTournament(id: number, now: Date, adminEmail: string): Promise<PublishResult> {
			const published = await db
				.prepare(`UPDATE tournaments SET status = 'published' WHERE id = ? AND status = 'draft' RETURNING name`)
				.bind(id)
				.first<{ name: string }>();
			if (published) {
				await logStatement(
					db,
					adminEntry(now, adminEmail, `Published Tournament '${published.name}'`, { tournamentId: id })
				).run();
				return { ok: true };
			}

			const exists = await db.prepare(`SELECT 1 FROM tournaments WHERE id = ?`).bind(id).first();
			return { ok: false, error: exists ? 'Only a Draft can be published.' : 'Tournament not found.' };
		},

		/** Every Tournament, whatever its status, in start order. */
		async listTournaments(): Promise<Tournament[]> {
			const { results } = await db
				.prepare(`SELECT ${TOURNAMENT_COLUMNS} FROM tournaments ORDER BY starts_at, id`)
				.all<TournamentRow>();
			return results.map(toTournament);
		},

		/** A Tournament as an Admin sees it, whatever its status. */
		async getTournament(id: number): Promise<Tournament | null> {
			const row = await db
				.prepare(`SELECT ${TOURNAMENT_COLUMNS} FROM tournaments WHERE id = ?`)
				.bind(id)
				.first<TournamentRow>();
			return row ? toTournament(row) : null;
		},

		/**
		 * Upcoming Published Tournaments, soonest first. A Cancelled Tournament stays listed, with
		 * its status, until its start time passes.
		 */
		async listSchedule(now: Date): Promise<PublicTournament[]> {
			const { results } = await db
				.prepare(
					`SELECT ${TOURNAMENT_COLUMNS} FROM tournaments
					WHERE status IN ('published', 'cancelled') AND starts_at > ?
					ORDER BY starts_at`
				)
				.bind(now.toISOString())
				.all<TournamentRow>();
			return results.map(toPublicTournament);
		},

		/** A Tournament's public page, or null if the public can't see it. */
		async getPublicTournament(id: number): Promise<PublicTournament | null> {
			const row = await db
				.prepare(
					`SELECT ${TOURNAMENT_COLUMNS} FROM tournaments
					WHERE id = ? AND status IN ('published', 'cancelled')`
				)
				.bind(id)
				.first<TournamentRow>();
			return row ? toPublicTournament(row) : null;
		},

		...tournamentLifecycleOperations(db),
		...tournamentEditOperations(db),
		...publicRegistrantOperations(db),
		...registrationOperations(db),
		...adminRegistrationOperations(db),
		...playerOperations(db),
		...playerMergeOperations(db),
		...resultOperations(db),
		...publicResultOperations(db),
		...leaderboardOperations(db),
		...outboxOperations(db),
		...cancellationOperations(db),
		...weeklyResultOperations(db),
		...seriesOperations(db),
		...logOperations(db)
	};
}

export type CardRoom = ReturnType<typeof createCardRoom>;
