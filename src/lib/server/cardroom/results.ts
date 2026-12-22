import { adminEntry, logStatement } from './log.ts';
import { toPlayer, type Player, type PlayerRow } from './players.ts';
import { parseCount, parseDollars, type Parsed } from './tournament-fields.ts';

/** What an Admin enters for one Entry on the results screen, as the form submits it. */
export interface EntryFields {
	playerId: number;
	/** A whole number, 0 or more. */
	rebuys: string;
	tookAddOn: boolean;
	/** Whether the Player paid Dealer Appreciation with the Buy-in. */
	paidDealerAppreciation: boolean;
	/** How many of the Entry's Rebuys included Dealer Appreciation: a whole number, 0 up to the Rebuys. */
	dealerAppreciationRebuys: string;
	/** A positive whole number for an Entry that cashed; blank otherwise. */
	place: string;
	/** Dollars for an Entry that cashed; blank otherwise. */
	payout: string;
}

/** A saved Entry. place and payoutCents are both set when it cashed, both null otherwise. */
export interface Entry {
	player: Player;
	rebuys: number;
	tookAddOn: boolean;
	/** Whether the Player paid Dealer Appreciation with the Buy-in. */
	paidDealerAppreciation: boolean;
	/** How many of the Entry's Rebuys included Dealer Appreciation; never more than its Rebuys. */
	dealerAppreciationRebuys: number;
	place: number | null;
	/** Whether another Entry has the same place, as in a Chop. */
	tied: boolean;
	/** How the place reads, e.g. "1st" or "T-2nd"; null when the Entry didn't cash. */
	placeLabel: string | null;
	payoutCents: number | null;
}

/** A Tournament's posted Result, as an Admin sees it. */
export interface TournamentResult {
	/** ISO-8601 UTC: when Results were first posted. */
	postedAt: string;
	/** Cashing Entries by place, then the rest by name. */
	entries: Entry[];
	totals: ResultTotals;
}

/** A Result's totals, for Admins only. Dollar totals are in cents, at the Tournament's prices. */
export interface ResultTotals {
	entries: number;
	rebuys: number;
	/** Entries plus Rebuys. */
	buyIns: number;
	/** Entries that took the Add-on. */
	addOns: number;
	/** Dealer Appreciation payments, with Buy-ins and with Rebuys. Not part of the Buy-ins. */
	dealerAppreciations: number;
	/** Entries at the Buy-in. */
	entriesCents: number;
	/** Rebuys at the Rebuy price. */
	rebuysCents: number;
	/** Entries' Buy-ins plus Rebuys. */
	buyInsCents: number;
	/** Add-ons at the Add-on price. */
	addOnsCents: number;
	/** Dealer Appreciation payments at its price. They go to the dealers, not the Prize Pool. */
	dealerAppreciationsCents: number;
	/** The sum of the Payouts. */
	prizePoolCents: number;
}

/** One row of the Admin's results screen: a Player who played, or who might have. */
export interface ResultSheetRow {
	player: Player;
	/** Whether the Player has a confirmed Registration for the Tournament. */
	registered: boolean;
	/** The saved Entry, or null if the Player has none (yet). */
	entry: Entry | null;
}

export type EntryErrors = Partial<
	Record<'rebuys' | 'tookAddOn' | 'dealerAppreciationRebuys' | 'place' | 'payout', string>
>;

export type SaveResultsResult =
	| { ok: true }
	/** entryErrors is keyed by Player ID. */
	| { ok: false; error: string; entryErrors: Record<number, EntryErrors> };

/** An Entry, validated and converted for storage. */
interface EntrySettings {
	playerId: number;
	rebuys: number;
	tookAddOn: boolean;
	paidDealerAppreciation: boolean;
	dealerAppreciationRebuys: number;
	place: number | null;
	payoutCents: number | null;
}

const FIX_ENTRIES = 'Please fix the highlighted Entries.';

const WHOLE_NUMBER = /^\d+$/;

/** A count that may be zero ("0", "3"). Blank is 0. */
function parseZeroOrMore(text: string): Parsed<number> {
	const trimmed = text.trim();
	if (trimmed === '') return { value: 0 };
	if (!WHOLE_NUMBER.test(trimmed)) return { value: null, error: 'Enter a whole number, 0 or more.' };
	return { value: Number(trimmed) };
}

/** Validates one Entry as the Admin entered it. */
function parseEntry(fields: EntryFields): { ok: true; entry: EntrySettings } | { ok: false; errors: EntryErrors } {
	const errors: EntryErrors = {};

	const { value: rebuys, error: rebuysError } = parseZeroOrMore(fields.rebuys);
	if (rebuysError) errors.rebuys = rebuysError;
	const { value: dealerAppreciationRebuys, error: dealerAppreciationRebuysError } = parseZeroOrMore(
		fields.dealerAppreciationRebuys
	);
	if (dealerAppreciationRebuysError) errors.dealerAppreciationRebuys = dealerAppreciationRebuysError;
	else if (rebuys !== null && dealerAppreciationRebuys! > rebuys) {
		errors.dealerAppreciationRebuys = 'Enter no more than the Rebuy count.';
	}

	const place = parseCount(fields.place);
	if (place.error) errors.place = place.error;
	const payout = parseDollars(fields.payout);
	if (payout.error) errors.payout = payout.error;

	// Both are set for an Entry that cashed, and neither for one that didn't.
	if (place.value !== null && payout.value === null && !errors.payout) {
		errors.payout = 'Enter the Payout for this place, or clear the place.';
	}
	if (fields.place.trim() === '' && payout.value !== null) {
		errors.place = 'Enter the place for this Payout, or clear the Payout.';
	}

	if (Object.keys(errors).length > 0) return { ok: false, errors };
	return {
		ok: true,
		entry: {
			playerId: fields.playerId,
			rebuys: rebuys!,
			tookAddOn: fields.tookAddOn,
			paidDealerAppreciation: fields.paidDealerAppreciation,
			dealerAppreciationRebuys: dealerAppreciationRebuys!,
			place: place.value,
			payoutCents: payout.value
		}
	};
}

/** A place as an ordinal: 1st, 2nd, 3rd, 4th, 11th, 21st, 112th. */
export function ordinal(place: number): string {
	const lastTwo = place % 100;
	if (lastTwo >= 11 && lastTwo <= 13) return `${place}th`;
	const suffix = { 1: 'st', 2: 'nd', 3: 'rd' }[place % 10] ?? 'th';
	return `${place}${suffix}`;
}

/** A finishing place as it's shown: "2nd", or "T-2nd" when it's shared. */
export function placeLabel(place: number, tied: boolean): string {
	return `${tied ? 'T-' : ''}${ordinal(place)}`;
}

/**
 * SQL for whether the Entry aliased `e` shares its place with another Entry in its Tournament,
 * as in a Chop. Entries that didn't cash have no place, so they never tie.
 */
export const TIED = `EXISTS (SELECT 1 FROM entries o WHERE o.tournament_id = e.tournament_id
	AND o.place = e.place AND o.id <> e.id)`;

/** An Entry joined to its Player: the Player's columns, then the Entry's. */
interface EntryRow extends PlayerRow {
	rebuys: number;
	took_add_on: number;
	paid_dealer_appreciation: number;
	dealer_appreciation_rebuys: number;
	place: number | null;
	payout_cents: number | null;
	tied: number;
}

function toEntry(row: EntryRow): Entry {
	return {
		player: toPlayer(row),
		rebuys: row.rebuys,
		tookAddOn: row.took_add_on === 1,
		paidDealerAppreciation: row.paid_dealer_appreciation === 1,
		dealerAppreciationRebuys: row.dealer_appreciation_rebuys,
		place: row.place,
		tied: row.tied === 1,
		placeLabel: row.place === null ? null : placeLabel(row.place, row.tied === 1),
		payoutCents: row.payout_cents
	};
}

/** The Results operations of the card room domain module. */
export function resultOperations(db: D1Database) {
	async function listEntries(tournamentId: number): Promise<Entry[]> {
		const { results } = await db
			.prepare(
				`SELECT p.id, p.first_name, p.last_name, p.email, p.phone,
					e.rebuys, e.took_add_on, e.paid_dealer_appreciation, e.dealer_appreciation_rebuys,
					e.place, e.payout_cents,
					${TIED} AS tied
				FROM entries e JOIN players p ON p.id = e.player_id
				WHERE e.tournament_id = ?
				ORDER BY e.place IS NULL, e.place, p.first_name, p.last_name, p.id`
			)
			.bind(tournamentId)
			.all<EntryRow>();
		return results.map(toEntry);
	}

	return {
		/**
		 * The Admin's results screen: every saved Entry, then every confirmed Registration without
		 * one, so the Admin only has to tick off who showed up.
		 */
		async getResultSheet(tournamentId: number): Promise<ResultSheetRow[]> {
			const entries = await listEntries(tournamentId);
			const { results: registered } = await db
				.prepare(
					`SELECT p.id, p.first_name, p.last_name, p.email, p.phone
					FROM registrations r JOIN players p ON p.id = r.player_id
					WHERE r.tournament_id = ? AND r.status = 'confirmed'
					ORDER BY p.first_name, p.last_name, p.id`
				)
				.bind(tournamentId)
				.all<PlayerRow>();
			const registeredIds = new Set(registered.map((p) => p.id));
			const entered = new Set(entries.map((e) => e.player.id));
			return [
				...entries.map((entry) => ({ player: entry.player, registered: registeredIds.has(entry.player.id), entry })),
				...registered
					.filter((p) => !entered.has(p.id))
					.map((p) => ({ player: toPlayer(p), registered: true, entry: null }))
			];
		},

		/** Replaces a Tournament's full set of Entries in one write, and marks its Results as posted. */
		async saveResults(
			tournamentId: number,
			fields: EntryFields[],
			now: Date,
			adminEmail: string
		): Promise<SaveResultsResult> {
			const refuse = (error: string): SaveResultsResult => ({ ok: false, error, entryErrors: {} });

			const tournament = await db
				.prepare(`SELECT status, name FROM tournaments WHERE id = ?`)
				.bind(tournamentId)
				.first<{ status: string; name: string }>();
			if (!tournament) return refuse('Tournament not found.');
			if (tournament.status === 'draft') return refuse('A Draft has not been played, so it cannot have Results.');
			// Public Results and the Leaderboard leave out Cancelled Tournaments, so Results saved for
			// one would never be shown.
			if (tournament.status === 'cancelled') {
				return refuse('A Cancelled Tournament is not played, so it cannot have Results.');
			}

			const playerIds = fields.map((f) => f.playerId);
			const { results: players } = await db
				.prepare(`SELECT id, first_name, last_name FROM players WHERE id IN (SELECT value FROM json_each(?))`)
				.bind(JSON.stringify(playerIds))
				.all<{ id: number; first_name: string; last_name: string }>();
			if (players.length < new Set(playerIds).size) return refuse('A Player on the list no longer exists.');
			const repeated = players.find((p) => playerIds.indexOf(p.id) !== playerIds.lastIndexOf(p.id));
			if (repeated) return refuse(`${repeated.first_name} ${repeated.last_name} has more than one Entry.`);

			const entries: EntrySettings[] = [];
			const entryErrors: Record<number, EntryErrors> = {};
			for (const f of fields) {
				const parsed = parseEntry(f);
				if (parsed.ok) entries.push(parsed.entry);
				else entryErrors[f.playerId] = parsed.errors;
			}
			if (Object.keys(entryErrors).length > 0) return { ok: false, error: FIX_ENTRIES, entryErrors };

			await db.batch([
				db.prepare(`DELETE FROM entries WHERE tournament_id = ?`).bind(tournamentId),
				...entries.map((e) =>
					db
						.prepare(
							`INSERT INTO entries (tournament_id, player_id, rebuys, took_add_on,
								paid_dealer_appreciation, dealer_appreciation_rebuys, place, payout_cents)
							VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
						)
						.bind(
							tournamentId,
							e.playerId,
							e.rebuys,
							e.tookAddOn ? 1 : 0,
							e.paidDealerAppreciation ? 1 : 0,
							e.dealerAppreciationRebuys,
							e.place,
							e.payoutCents
						)
				),
				db
					.prepare(`UPDATE tournaments SET results_posted_at = coalesce(results_posted_at, ?) WHERE id = ?`)
					.bind(now.toISOString(), tournamentId),
				logStatement(
					db,
					adminEntry(now, adminEmail, `Saved Results for Tournament '${tournament.name}'`, { tournamentId })
				)
			]);
			return { ok: true };
		},

		/**
		 * Removes a Tournament's Result: its Entries are deleted and its Results are no longer posted.
		 * Does nothing when the Tournament has no posted Results.
		 */
		async removeResults(tournamentId: number, now: Date, adminEmail: string): Promise<void> {
			const tournament = await db
				.prepare(`SELECT name FROM tournaments WHERE id = ? AND results_posted_at IS NOT NULL`)
				.bind(tournamentId)
				.first<{ name: string }>();
			if (!tournament) return;
			await db.batch([
				db.prepare(`DELETE FROM entries WHERE tournament_id = ?`).bind(tournamentId),
				db.prepare(`UPDATE tournaments SET results_posted_at = NULL WHERE id = ?`).bind(tournamentId),
				logStatement(
					db,
					adminEntry(now, adminEmail, `Removed Results for Tournament '${tournament.name}'`, { tournamentId })
				)
			]);
		},

		/** A Tournament's posted Result, or null if its Results haven't been posted. */
		async getResults(tournamentId: number): Promise<TournamentResult | null> {
			const tournament = await db
				.prepare(
					`SELECT results_posted_at, buy_in_cents, rebuy_price_cents, add_on_price_cents,
						dealer_appreciation_price_cents
					FROM tournaments WHERE id = ?`
				)
				.bind(tournamentId)
				.first<{
					results_posted_at: string | null;
					buy_in_cents: number;
					rebuy_price_cents: number | null;
					add_on_price_cents: number | null;
					dealer_appreciation_price_cents: number | null;
				}>();
			if (!tournament?.results_posted_at) return null;

			const entries = await listEntries(tournamentId);
			const count = entries.length;
			const rebuys = entries.reduce((sum, e) => sum + e.rebuys, 0);
			const addOns = entries.filter((e) => e.tookAddOn).length;
			const entriesCents = count * tournament.buy_in_cents;
			const rebuysCents = rebuys * (tournament.rebuy_price_cents ?? 0);
			const dealerAppreciations = entries.reduce(
				(sum, e) => sum + (e.paidDealerAppreciation ? 1 : 0) + e.dealerAppreciationRebuys,
				0
			);
			return {
				postedAt: tournament.results_posted_at,
				entries,
				totals: {
					entries: count,
					rebuys,
					buyIns: count + rebuys,
					addOns,
					dealerAppreciations,
					entriesCents,
					rebuysCents,
					buyInsCents: entriesCents + rebuysCents,
					addOnsCents: addOns * (tournament.add_on_price_cents ?? 0),
					// Paid to the dealers, so it's kept out of the Buy-ins and the Prize Pool.
					dealerAppreciationsCents: dealerAppreciations * (tournament.dealer_appreciation_price_cents ?? 0),
					prizePoolCents: entries.reduce((sum, e) => sum + (e.payoutCents ?? 0), 0)
				}
			};
		}
	};
}
