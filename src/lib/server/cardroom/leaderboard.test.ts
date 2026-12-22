import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type EntryFields, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const created = new Date('2025-01-01T18:00:00Z');
/** Results are posted well after every Tournament in these tests. */
const posted = new Date('2027-02-01T18:00:00Z');

function tournamentFields(overrides: Partial<TournamentFields> = {}): TournamentFields {
	return {
		name: "Thursday Night Hold'em",
		startsAt: '2026-12-17T19:00',
		registrationDeadline: '',
		buyIn: '60',
		rebuyPrice: '',
		rebuyChips: '',
		rebuyPeriod: '',
		addOnPrice: '',
		addOnChips: '',
		dealerAppreciationPrice: '',
		dealerAppreciationChips: '',
		dealerAppreciationWithRebuys: false,
		startingChips: '20000',
		notes: '',
		seatLimit: '40',
		showRegistrantNames: false,
		countsTowardLeaderboard: true,
		...overrides
	};
}

/** Adds a walk-in Player and returns their ID. */
async function addPlayer(firstName: string, lastName = 'Player') {
	const added = await createCardRoom(env.DB).addPlayer({ firstName, lastName, email: '' }, created, ADMIN);
	if (!added.ok) throw new Error('expected a Player');
	return added.player.id;
}

/** A cashing Entry (place and Payout in dollars), or one that didn't cash when place is blank. */
function entry(playerId: number, place = '', payout = ''): EntryFields {
	return {
		playerId,
		rebuys: '0',
		tookAddOn: false,
		paidDealerAppreciation: false,
		dealerAppreciationRebuys: '0',
		place,
		payout
	};
}

/** Publishes a Tournament and posts its Results. startsAt is Card Room wall-clock time. */
async function playTournament(entries: EntryFields[], overrides: Partial<TournamentFields> = {}) {
	const room = createCardRoom(env.DB);
	const draft = await room.createTournament(tournamentFields(overrides), created, ADMIN);
	if (!draft.ok) throw new Error(`expected a draft, got ${JSON.stringify(draft.errors)}`);
	await room.publishTournament(draft.tournament.id, new Date(), ADMIN);
	const saved = await room.saveResults(draft.tournament.id, entries, posted, ADMIN);
	if (!saved.ok) throw new Error(`expected Results to save, got ${JSON.stringify(saved)}`);
	return draft.tournament.id;
}

/** Cancels a Published Tournament, making it a Cancelled Tournament. */
async function cancelTournament(id: number) {
	const cancelled = await createCardRoom(env.DB).cancelTournament(id, posted, ADMIN);
	if (!cancelled.ok) throw new Error(`expected a Cancelled Tournament, got ${cancelled.error}`);
}

/** The Leaderboard's rows as [first name, total Payout in cents, cashes, best finish]. */
async function leaderboardRows(year: number | null = null) {
	const leaderboard = await createCardRoom(env.DB).getLeaderboard(year);
	return leaderboard.rows.map((r) => [r.player.firstName, r.totalPayoutCents, r.cashes, r.bestFinish]);
}

describe('the all-time Leaderboard', () => {
	it('ranks Players by their total Payouts, with their number of cashes and best finish', async () => {
		const ada = await addPlayer('Ada');
		const alan = await addPlayer('Alan');
		const grace = await addPlayer('Grace');
		await playTournament([entry(ada, '1', '500'), entry(alan, '2', '300'), entry(grace)], { startsAt: '2026-12-03T19:00' });
		await playTournament([entry(alan, '1', '400'), entry(ada, '3', '100.50'), entry(grace)], { startsAt: '2026-12-10T19:00' });

		expect(await leaderboardRows()).toEqual([
			['Alan', 70000, 2, '1st'],
			['Ada', 60050, 2, '1st']
		]);
	});
});

describe('which Tournaments count', () => {
	it('leaves out Tournaments that are not marked to count toward the Leaderboard', async () => {
		const ada = await addPlayer('Ada');
		const alan = await addPlayer('Alan');
		await playTournament([entry(ada, '1', '500')], { startsAt: '2026-12-03T19:00' });
		await playTournament([entry(alan, '1', '1000'), entry(ada, '2', '100')], {
			name: 'Charity Freeroll',
			startsAt: '2026-12-10T19:00',
			countsTowardLeaderboard: false
		});

		expect(await leaderboardRows()).toEqual([['Ada', 50000, 1, '1st']]);
	});

	it('leaves out a Cancelled Tournament, even when it has Results', async () => {
		const ada = await addPlayer('Ada');
		const alan = await addPlayer('Alan');
		await playTournament([entry(ada, '1', '500')], { startsAt: '2026-12-03T19:00' });
		const cancelled = await playTournament([entry(alan, '1', '1000')], { startsAt: '2026-12-10T19:00' });
		await cancelTournament(cancelled);

		expect(await leaderboardRows()).toEqual([['Ada', 50000, 1, '1st']]);
	});

	it('is empty before any counted Results are posted', async () => {
		expect(await createCardRoom(env.DB).getLeaderboard(null)).toEqual({ year: null, years: [], rows: [] });
	});
});

describe('a single calendar year', () => {
	async function playAcrossNewYear() {
		const ada = await addPlayer('Ada');
		const alan = await addPlayer('Alan');
		const grace = await addPlayer('Grace');
		await playTournament([entry(grace, '1', '200')], { startsAt: '2025-06-12T19:00' });
		// 11:30 PM MST on New Year's Eve is already 6:30 AM on Jan 1 in UTC, but it's 2026 at the Card Room.
		await playTournament([entry(ada, '1', '500'), entry(alan, '2', '100')], { startsAt: '2026-12-31T23:30' });
		await playTournament([entry(alan, '1', '300')], { startsAt: '2027-01-01T00:30' });
	}

	it('counts a Tournament by its start date in Mountain time, even just before midnight on New Year\'s Eve', async () => {
		await playAcrossNewYear();

		expect(await leaderboardRows(2026)).toEqual([
			['Ada', 50000, 1, '1st'],
			['Alan', 10000, 1, '2nd']
		]);
		expect(await leaderboardRows(2027)).toEqual([['Alan', 30000, 1, '1st']]);
	});

	it('adds up every year for all time', async () => {
		await playAcrossNewYear();

		expect(await leaderboardRows()).toEqual([
			['Ada', 50000, 1, '1st'],
			['Alan', 40000, 2, '1st'],
			['Grace', 20000, 1, '1st']
		]);
	});

	it('offers only the years that have counted Results, newest first', async () => {
		await playAcrossNewYear();
		const ada = await addPlayer('Ada', 'Other');
		await playTournament([entry(ada, '1', '900')], { startsAt: '2024-03-07T19:00', countsTowardLeaderboard: false });

		const leaderboard = await createCardRoom(env.DB).getLeaderboard(2026);

		expect(leaderboard.year).toBe(2026);
		expect(leaderboard.years).toEqual([2027, 2026, 2025]);
	});

	it('is empty for a year without counted Results', async () => {
		await playAcrossNewYear();

		expect(await leaderboardRows(2024)).toEqual([]);
	});
});

describe('best finish', () => {
	it('shows "T-" when the best finish was a tie, as in a Chop', async () => {
		const ada = await addPlayer('Ada');
		const alan = await addPlayer('Alan');
		const grace = await addPlayer('Grace');
		await playTournament([entry(ada, '1', '400'), entry(alan, '1', '400'), entry(grace, '3', '100')], {
			startsAt: '2026-12-03T19:00'
		});
		await playTournament([entry(grace, '1', '600'), entry(ada, '2', '200'), entry(alan, '2', '200')], {
			startsAt: '2026-12-10T19:00'
		});

		expect(await leaderboardRows()).toEqual([
			['Grace', 70000, 2, '1st'],
			['Ada', 60000, 2, 'T-1st'],
			['Alan', 60000, 2, 'T-1st']
		]);
	});

	it('prefers an outright finish to a tie at the same place', async () => {
		const ada = await addPlayer('Ada');
		const alan = await addPlayer('Alan');
		const grace = await addPlayer('Grace');
		// The tie is posted first and the outright finish after it, so neither wins by coming first.
		await playTournament([entry(alan, '1', '300'), entry(ada, '2', '100'), entry(grace, '2', '100')], {
			startsAt: '2026-12-03T19:00'
		});
		await playTournament([entry(alan, '1', '300'), entry(ada, '2', '100')], { startsAt: '2026-12-10T19:00' });
		await playTournament([entry(ada, '2', '100'), entry(grace, '2', '100')], { startsAt: '2026-12-17T19:00' });

		const [, adaRow] = await leaderboardRows();
		expect(adaRow).toEqual(['Ada', 30000, 3, '2nd']);
	});
});

describe('ranking', () => {
	it('gives Players with equal totals the same rank, listed by name, and the next Player the rank after them', async () => {
		const zed = await addPlayer('Zed');
		const ada = await addPlayer('Ada');
		const alan = await addPlayer('Alan');
		await playTournament([entry(zed, '1', '250'), entry(ada, '1', '250'), entry(alan, '3', '50')], {
			startsAt: '2026-12-03T19:00'
		});

		const { rows } = await createCardRoom(env.DB).getLeaderboard(null);

		expect(rows.map((r) => [r.rank, r.player.firstName])).toEqual([
			[1, 'Ada'],
			[1, 'Zed'],
			[3, 'Alan']
		]);
	});
});
