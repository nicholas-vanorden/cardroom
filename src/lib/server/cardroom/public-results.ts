import { placeLabel } from './results.ts';

/** A posted Result in the public Results list. */
export interface ResultSummary {
	tournamentId: number;
	name: string;
	/** ISO-8601 UTC. */
	startsAt: string;
}

/** An Entry that cashed, as the public sees it. */
export interface PublicCash {
	/** How the place reads, e.g. "1st" or "T-2nd". */
	placeLabel: string;
	/** "Firstname Lastname". */
	playerName: string;
	payoutCents: number;
}

/**
 * A Tournament's posted Result as the public sees it: only the Entries that cashed, and the
 * Prize Pool. Entries that didn't cash, and Buy-in, Rebuy and Add-on counts, are left out.
 */
export interface PublicResult extends ResultSummary {
	/** In finishing order. */
	cashes: PublicCash[];
	/** The sum of the Payouts, in cents. */
	prizePoolCents: number;
}

interface ResultSummaryRow {
	id: number;
	name: string;
	starts_at: string;
}

interface CashRow {
	first_name: string;
	last_name: string;
	place: number;
	payout_cents: number;
	tied: number;
}

/** Results the public can see: posted, for a Tournament that was played (not a Draft or Cancelled). */
const VISIBLE = `results_posted_at IS NOT NULL AND status = 'published'`;

function toSummary(row: ResultSummaryRow): ResultSummary {
	return { tournamentId: row.id, name: row.name, startsAt: row.starts_at };
}

/** The public Results operations of the card room domain module. */
export function publicResultOperations(db: D1Database) {
	return {
		/** Tournaments whose Results are posted, newest first. */
		async listResults(): Promise<ResultSummary[]> {
			const { results } = await db
				.prepare(`SELECT id, name, starts_at FROM tournaments WHERE ${VISIBLE} ORDER BY starts_at DESC, id DESC`)
				.all<ResultSummaryRow>();
			return results.map(toSummary);
		},

		/** A Tournament's public Result, or null if the public can't see one. */
		async getPublicResult(tournamentId: number): Promise<PublicResult | null> {
			const tournament = await db
				.prepare(`SELECT id, name, starts_at FROM tournaments WHERE id = ? AND ${VISIBLE}`)
				.bind(tournamentId)
				.first<ResultSummaryRow>();
			if (!tournament) return null;

			const { results } = await db
				.prepare(
					`SELECT p.first_name, p.last_name, e.place, e.payout_cents,
						EXISTS (SELECT 1 FROM entries o WHERE o.tournament_id = e.tournament_id
							AND o.place = e.place AND o.id <> e.id) AS tied
					FROM entries e JOIN players p ON p.id = e.player_id
					WHERE e.tournament_id = ? AND e.place IS NOT NULL
					ORDER BY e.place, p.first_name, p.last_name, p.id`
				)
				.bind(tournamentId)
				.all<CashRow>();
			const cashes = results.map((row) => ({
				placeLabel: placeLabel(row.place, row.tied === 1),
				playerName: `${row.first_name} ${row.last_name}`,
				payoutCents: row.payout_cents
			}));
			return {
				...toSummary(tournament),
				cashes,
				prizePoolCents: cashes.reduce((sum, c) => sum + c.payoutCents, 0)
			};
		}
	};
}
