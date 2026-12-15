import { cardRoomYear } from '#lib/time.ts';
import { placeLabel } from './results.ts';

/** A Player as the Leaderboard shows them: by name only. */
export interface LeaderboardPlayer {
	id: number;
	firstName: string;
	lastName: string;
}

/** One Player's line on the Leaderboard. */
export interface LeaderboardRow {
	/** 1 for the highest total. Players with equal totals share a rank, and the next rank skips past them. */
	rank: number;
	player: LeaderboardPlayer;
	/** The sum of the Player's counted Payouts. */
	totalPayoutCents: number;
	/** How many counted Entries cashed. */
	cashes: number;
	/** The Player's best finishing place as it's shown, e.g. "1st" or "T-2nd". */
	bestFinish: string;
}

/** The Leaderboard for all time or one calendar year. */
export interface Leaderboard {
	/** The calendar year shown, or null for all time. */
	year: number | null;
	/** Every calendar year with counted Results, newest first: the years a Player can pick. */
	years: number[];
	/** Highest total Payout first. */
	rows: LeaderboardRow[];
}

/** A counted cashing Entry joined to its Player. */
interface CashingEntryRow {
	id: number;
	first_name: string;
	last_name: string;
	place: number;
	payout_cents: number;
	tied: number;
	starts_at: string;
}

/** A Player's running totals while the Leaderboard is added up. */
interface Tally {
	player: LeaderboardPlayer;
	totalPayoutCents: number;
	cashes: number;
	bestPlace: number;
	bestTied: boolean;
}

/** The Leaderboard operations of the card room domain module. */
export function leaderboardOperations(db: D1Database) {
	return {
		/** The Leaderboard of Players by total Payouts, for all time (year null) or one calendar year. */
		async getLeaderboard(year: number | null): Promise<Leaderboard> {
			const { results } = await db
				.prepare(
					`SELECT p.id, p.first_name, p.last_name, e.place, e.payout_cents, t.starts_at,
						EXISTS (SELECT 1 FROM entries o WHERE o.tournament_id = e.tournament_id
							AND o.place = e.place AND o.id <> e.id) AS tied
					FROM entries e
					JOIN players p ON p.id = e.player_id
					JOIN tournaments t ON t.id = e.tournament_id
					WHERE e.payout_cents IS NOT NULL
						AND t.results_posted_at IS NOT NULL
						AND t.status <> 'cancelled'
						AND t.counts_toward_leaderboard = 1`
				)
				.all<CashingEntryRow>();

			// The year is the Card Room's, so it can't be taken from the UTC start time in SQL.
			const cashingEntries = results.map((entry) => ({ ...entry, year: cardRoomYear(entry.starts_at) }));
			const years = [...new Set(cashingEntries.map((entry) => entry.year))].sort((a, b) => b - a);

			const byPlayer = new Map<number, Tally>();
			for (const entry of cashingEntries) {
				if (year !== null && entry.year !== year) continue;
				const tally = byPlayer.get(entry.id) ?? {
					player: { id: entry.id, firstName: entry.first_name, lastName: entry.last_name },
					totalPayoutCents: 0,
					cashes: 0,
					bestPlace: entry.place,
					bestTied: true
				};
				tally.totalPayoutCents += entry.payout_cents;
				tally.cashes += 1;
				// An outright finish beats a tie at the same place.
				if (entry.place < tally.bestPlace || (entry.place === tally.bestPlace && entry.tied === 0)) {
					tally.bestPlace = entry.place;
					tally.bestTied = entry.tied === 1;
				}
				byPlayer.set(entry.id, tally);
			}

			const tallies = [...byPlayer.values()].sort(
				(a, b) =>
					b.totalPayoutCents - a.totalPayoutCents ||
					a.player.firstName.localeCompare(b.player.firstName) ||
					a.player.lastName.localeCompare(b.player.lastName) ||
					a.player.id - b.player.id
			);
			const rows: LeaderboardRow[] = [];
			for (const [i, tally] of tallies.entries()) {
				const previous = rows.at(-1);
				rows.push({
					rank: previous?.totalPayoutCents === tally.totalPayoutCents ? previous.rank : i + 1,
					player: tally.player,
					totalPayoutCents: tally.totalPayoutCents,
					cashes: tally.cashes,
					bestFinish: placeLabel(tally.bestPlace, tally.bestTied)
				});
			}
			return { year, years, rows };
		}
	};
}
