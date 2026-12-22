import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type EntryFields, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const created = new Date('2026-11-01T18:00:00Z');
/** After every Tournament below has been played. */
const afterPlay = new Date('2027-01-10T16:00:00Z');

function tournamentFields(overrides: Partial<TournamentFields> = {}): TournamentFields {
	return {
		name: "Thursday Night Hold'em",
		startsAt: '2026-12-17T19:00',
		registrationDeadline: '',
		buyIn: '60',
		rebuyPrice: '40',
		rebuyChips: '20000',
		rebuyPeriod: 'First 4 levels',
		addOnPrice: '20',
		addOnChips: '10000',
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

async function createPublished(overrides: Partial<TournamentFields> = {}) {
	const room = createCardRoom(env.DB);
	const result = await room.createTournament(tournamentFields(overrides), created, ADMIN);
	if (!result.ok) throw new Error(`expected a draft, got ${JSON.stringify(result.errors)}`);
	await room.publishTournament(result.tournament.id, new Date(), ADMIN);
	return result.tournament;
}

/** Adds a walk-in Player and returns their Player ID. */
async function addPlayer(firstName: string, lastName: string, email = '') {
	const added = await createCardRoom(env.DB).addPlayer({ firstName, lastName, email }, afterPlay, ADMIN);
	if (!added.ok) throw new Error('expected a Player');
	return added.player.id;
}

/** An Entry that didn't cash, with no Rebuys, Add-on or Dealer Appreciation unless overridden. */
function entry(playerId: number, overrides: Partial<EntryFields> = {}): EntryFields {
	return {
		playerId,
		rebuys: '0',
		tookAddOn: false,
		paidDealerAppreciation: false,
		dealerAppreciationRebuys: '0',
		place: '',
		payout: '',
		...overrides
	};
}

/** A Published Tournament with Results posted: one walk-in who cashed 1st for $100. */
async function createWithResults(overrides: Partial<TournamentFields> = {}) {
	const room = createCardRoom(env.DB);
	const tournament = await createPublished(overrides);
	const player = await addPlayer('Ada', `Lovelace${tournament.id}`);
	const saved = await room.saveResults(tournament.id, [entry(player, { place: '1', payout: '100' })], afterPlay, ADMIN);
	if (!saved.ok) throw new Error(`expected Results, got ${JSON.stringify(saved)}`);
	return tournament;
}

describe('the public Results list', () => {
	it('lists Tournaments whose Results are posted, newest first, leaving out those without', async () => {
		const room = createCardRoom(env.DB);
		const older = await createWithResults({ name: 'December Deepstack', startsAt: '2026-12-03T19:00' });
		const newer = await createWithResults({ name: 'Holiday Classic', startsAt: '2026-12-26T12:00' });
		await createPublished({ name: 'Not posted yet', startsAt: '2026-12-31T19:00' });

		const results = await room.listPublicResults();

		expect(results).toEqual([
			{ tournamentId: newer.id, name: 'Holiday Classic', startsAt: '2026-12-26T19:00:00.000Z' },
			{ tournamentId: older.id, name: 'December Deepstack', startsAt: '2026-12-04T02:00:00.000Z' }
		]);
	});
});

describe('a public Result', () => {
	it('shows each cashing Entry in finishing order, by full name with its Payout, and the Prize Pool', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ name: 'Holiday Classic', startsAt: '2026-12-26T12:00' });
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');
		const edsger = await addPlayer('Edsger', 'Dijkstra');
		await room.saveResults(
			tournament.id,
			[
				entry(ada, { place: '2', payout: '150.50' }),
				entry(alan),
				entry(grace, { place: '1', payout: '300' }),
				entry(edsger, { place: '3', payout: '60' })
			],
			afterPlay,
			ADMIN
		);

		const result = await room.getPublicResult(tournament.id);

		expect(result).toEqual({
			tournamentId: tournament.id,
			name: 'Holiday Classic',
			startsAt: '2026-12-26T19:00:00.000Z',
			cashes: [
				{ placeLabel: '1st', playerName: 'Grace Hopper', payoutCents: 30000 },
				{ placeLabel: '2nd', playerName: 'Ada Lovelace', payoutCents: 15050 },
				{ placeLabel: '3rd', playerName: 'Edsger Dijkstra', payoutCents: 6000 }
			],
			prizePoolCents: 51050
		});
	});

	it('shows tied places with "T-", as in a Chop for 2nd: 1st, T-2nd, T-2nd', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');
		const edsger = await addPlayer('Edsger', 'Dijkstra');
		await room.saveResults(
			tournament.id,
			[
				entry(ada, { place: '2', payout: '200' }),
				entry(alan, { place: '1', payout: '500' }),
				entry(grace, { place: '2', payout: '200' }),
				entry(edsger)
			],
			afterPlay,
			ADMIN
		);

		const result = await room.getPublicResult(tournament.id);

		expect(result?.cashes.map((c) => [c.placeLabel, c.playerName])).toEqual([
			['1st', 'Alan Turing'],
			['T-2nd', 'Ada Lovelace'],
			['T-2nd', 'Grace Hopper']
		]);
		expect(result?.prizePoolCents).toBe(90000);
	});

	it('leaves out the admin totals, per-Player Rebuys, Add-ons and Dealer Appreciation, and Player contact details', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({
			dealerAppreciationPrice: '20',
			dealerAppreciationChips: '5000',
			dealerAppreciationWithRebuys: true
		});
		const ada = await addPlayer('Ada', 'Lovelace', 'ada@example.com');
		const alan = await addPlayer('Alan', 'Turing', 'alan@example.com');
		await room.saveResults(
			tournament.id,
			[
				entry(ada, {
					rebuys: '3',
					tookAddOn: true,
					paidDealerAppreciation: true,
					dealerAppreciationRebuys: '3',
					place: '1',
					payout: '400'
				}),
				entry(alan, { rebuys: '2', tookAddOn: true, paidDealerAppreciation: true })
			],
			afterPlay,
			ADMIN
		);

		const result = await room.getPublicResult(tournament.id);

		expect(Object.keys(result!).sort()).toEqual(['cashes', 'name', 'prizePoolCents', 'startsAt', 'tournamentId']);
		expect(result!.cashes).toEqual([{ placeLabel: '1st', playerName: 'Ada Lovelace', payoutCents: 40000 }]);
		expect(JSON.stringify(result)).not.toMatch(/example\.com|Alan/);
	});

	it('is not shown until Results are posted, and not after they are removed', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createWithResults();
		const unposted = await createPublished();

		expect(await room.getPublicResult(unposted.id)).toBeNull();

		await room.removeResults(tournament.id, new Date(), ADMIN);

		expect(await room.getPublicResult(tournament.id)).toBeNull();
		expect(await room.listPublicResults()).toEqual([]);
	});

	it('is not shown for a Tournament that does not exist', async () => {
		expect(await createCardRoom(env.DB).getPublicResult(999_999)).toBeNull();
	});
});
