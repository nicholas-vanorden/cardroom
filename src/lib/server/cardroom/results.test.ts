import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type EntryFields, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const created = new Date('2026-12-01T18:00:00Z');
/** 11:00 AM MST on Dec 10, before the Registration Deadline. */
const beforeDeadline = new Date('2026-12-10T18:00:00Z');
/** The morning after the Tournament. */
const afterPlay = new Date('2026-12-18T16:00:00Z');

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
		dealerAppreciationPrice: '20',
		dealerAppreciationChips: '5000',
		dealerAppreciationWithRebuys: true,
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

/** Registers a Player online and returns their Player ID. */
async function registerPlayer(tournamentId: number, firstName: string, lastName: string) {
	const room = createCardRoom(env.DB);
	const email = `${firstName}.${lastName}@example.com`.toLowerCase();
	await room.register(tournamentId, { firstName, lastName, email, phone: '' }, beforeDeadline);
	const registration = (await room.listRegistrations(tournamentId)).find((r) => r.player.email === email);
	return registration!.player.id;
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

describe('the results screen', () => {
	it('starts from the confirmed Registrations, none of them ticked as having played', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '2' });
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		const alan = await registerPlayer(tournament.id, 'Alan', 'Turing');
		await registerPlayer(tournament.id, 'Grace', 'Hopper'); // waitlisted

		const sheet = await room.getResultSheet(tournament.id);

		expect(sheet.map((row) => [row.player.id, row.registered, row.entry])).toEqual([
			[ada, true, null],
			[alan, true, null]
		]);
	});
});

describe('saving Results', () => {
	it('records an Entry for each Player who showed up, plus walk-ins, and marks Results as posted', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		await registerPlayer(tournament.id, 'Alan', 'Turing'); // didn't show up
		const walkIn = await room.addPlayer({ firstName: 'Grace', lastName: 'Hopper', email: '' }, afterPlay, ADMIN);
		if (!walkIn.ok) throw new Error('expected a Player');

		const saved = await room.saveResults(
			tournament.id,
			[entry(ada, { rebuys: '2', tookAddOn: true }), entry(walkIn.player.id)],
			afterPlay,
			ADMIN
		);

		expect(saved).toEqual({ ok: true });
		const result = await room.getResults(tournament.id);
		expect(result?.postedAt).toBe(afterPlay.toISOString());
		expect(
			result?.entries.map((e) => [e.player.firstName, e.rebuys, e.tookAddOn, e.place, e.payoutCents])
		).toEqual([
			['Ada', 2, true, null, null],
			['Grace', 0, false, null, null]
		]);
	});
});

describe('Dealer Appreciation on Entries', () => {
	it('records whether each Entry paid Dealer Appreciation with the Buy-in, and with how many Rebuys', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		const alan = await registerPlayer(tournament.id, 'Alan', 'Turing');
		const grace = await registerPlayer(tournament.id, 'Grace', 'Hopper');

		const saved = await room.saveResults(
			tournament.id,
			[
				entry(ada, { rebuys: '3', paidDealerAppreciation: true, dealerAppreciationRebuys: '2' }),
				entry(alan, { rebuys: '1', paidDealerAppreciation: false, dealerAppreciationRebuys: '1' }),
				entry(grace, { paidDealerAppreciation: true, dealerAppreciationRebuys: '' })
			],
			afterPlay,
			ADMIN
		);

		expect(saved).toEqual({ ok: true });
		const result = await room.getResults(tournament.id);
		expect(
			result?.entries.map((e) => [e.player.firstName, e.rebuys, e.paidDealerAppreciation, e.dealerAppreciationRebuys])
		).toEqual([
			['Ada', 3, true, 2],
			['Alan', 1, false, 1],
			['Grace', 0, true, 0]
		]);
		const sheet = await room.getResultSheet(tournament.id);
		expect(sheet.map((row) => [row.player.firstName, row.entry?.paidDealerAppreciation])).toEqual([
			['Ada', true],
			['Alan', false],
			['Grace', true]
		]);
	});

	it('refuses Dealer Appreciation with more Rebuys than the Entry made, and saves nothing', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		const alan = await registerPlayer(tournament.id, 'Alan', 'Turing');

		const saved = await room.saveResults(
			tournament.id,
			[entry(ada, { rebuys: '2', dealerAppreciationRebuys: '3' }), entry(alan, { rebuys: '0', dealerAppreciationRebuys: '1' })],
			afterPlay,
			ADMIN
		);

		expect(saved).toEqual({
			ok: false,
			error: 'Please fix the highlighted Entries.',
			entryErrors: {
				[ada]: { dealerAppreciationRebuys: 'Enter no more than the Rebuy count.' },
				[alan]: { dealerAppreciationRebuys: 'Enter no more than the Rebuy count.' }
			}
		});
		expect(await room.getResults(tournament.id)).toBeNull();
	});

	it.each(['-1', '1.5', 'one'])(
		'refuses a Dealer Appreciation Rebuy count of %j: it must be a whole number, 0 or more',
		async (dealerAppreciationRebuys) => {
			const room = createCardRoom(env.DB);
			const tournament = await createPublished();
			const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');

			const saved = await room.saveResults(tournament.id, [entry(ada, { rebuys: '2', dealerAppreciationRebuys })], afterPlay, ADMIN);

			expect(saved).toMatchObject({
				ok: false,
				entryErrors: { [ada]: { dealerAppreciationRebuys: 'Enter a whole number, 0 or more.' } }
			});
		}
	);
});

describe('places and Payouts', () => {
	/** Saves Entries for new walk-ins named after their place in `cashes`, and returns the Result. */
	async function saveCashes(cashes: Array<[place: string, payout: string]>) {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const entries: EntryFields[] = [];
		for (const [i, [place, payout]] of cashes.entries()) {
			const added = await room.addPlayer({ firstName: `Player${i + 1}`, lastName: 'Walkin', email: '' }, afterPlay, ADMIN);
			if (!added.ok) throw new Error('expected a Player');
			entries.push(entry(added.player.id, { place, payout }));
		}
		const saved = await room.saveResults(tournament.id, entries, afterPlay, ADMIN);
		expect(saved).toEqual({ ok: true });
		return (await room.getResults(tournament.id))!;
	}

	it('lists cashing Entries by place with their Payouts, ahead of those who did not cash', async () => {
		const result = await saveCashes([
			['', ''],
			['2', '300'],
			['1', '$500.50']
		]);

		expect(result.entries.map((e) => [e.player.firstName, e.placeLabel, e.payoutCents])).toEqual([
			['Player3', '1st', 50050],
			['Player2', '2nd', 30000],
			['Player1', null, null]
		]);
	});

	it('shows equal places as ties: 1st, T-2nd, T-2nd', async () => {
		const result = await saveCashes([
			['1', '500'],
			['2', '250'],
			['2', '250']
		]);

		expect(result.entries.map((e) => e.placeLabel)).toEqual(['1st', 'T-2nd', 'T-2nd']);
	});

	it('shows a three-way Chop as T-1st three times, with no separate Chop flag', async () => {
		const result = await saveCashes([
			['1', '400'],
			['1', '400'],
			['1', '400']
		]);

		expect(result.entries.map((e) => e.placeLabel)).toEqual(['T-1st', 'T-1st', 'T-1st']);
	});

	it('writes places as ordinals', async () => {
		const result = await saveCashes([
			['3', '10'],
			['11', '10'],
			['12', '10'],
			['13', '10'],
			['21', '10'],
			['22', '10'],
			['103', '10']
		]);

		expect(result.entries.map((e) => e.placeLabel)).toEqual(['3rd', '11th', '12th', '13th', '21st', '22nd', '103rd']);
	});
});

describe('refusing Results that break the rules', () => {
	async function setUp() {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		const alan = await registerPlayer(tournament.id, 'Alan', 'Turing');
		return { room, tournament, ada, alan };
	}

	it('refuses a place without a Payout, or a Payout without a place, and saves nothing', async () => {
		const { room, tournament, ada, alan } = await setUp();

		const saved = await room.saveResults(
			tournament.id,
			[entry(ada, { place: '1', payout: '' }), entry(alan, { place: '', payout: '100' })],
			afterPlay,
			ADMIN
		);

		expect(saved).toEqual({
			ok: false,
			error: 'Please fix the highlighted Entries.',
			entryErrors: {
				[ada]: { payout: 'Enter the Payout for this place, or clear the place.' },
				[alan]: { place: 'Enter the place for this Payout, or clear the Payout.' }
			}
		});
		expect(await room.getResults(tournament.id)).toBeNull();
	});

	it.each(['0', '-1', '1.5', 'first'])('refuses a place of %j: it must be a positive whole number', async (place) => {
		const { room, tournament, ada } = await setUp();

		const saved = await room.saveResults(tournament.id, [entry(ada, { place, payout: '100' })], afterPlay, ADMIN);

		expect(saved).toMatchObject({
			ok: false,
			entryErrors: { [ada]: { place: 'Enter a whole number greater than zero.' } }
		});
	});

	it.each(['-1', '1.5', 'two'])('refuses a Rebuy count of %j: it must be a whole number, 0 or more', async (rebuys) => {
		const { room, tournament, ada } = await setUp();

		const saved = await room.saveResults(tournament.id, [entry(ada, { rebuys })], afterPlay, ADMIN);

		expect(saved).toMatchObject({
			ok: false,
			entryErrors: { [ada]: { rebuys: 'Enter a whole number, 0 or more.' } }
		});
	});

	it('reads a blank Rebuy count as none', async () => {
		const { room, tournament, ada } = await setUp();

		await room.saveResults(tournament.id, [entry(ada, { rebuys: '' })], afterPlay, ADMIN);

		expect((await room.getResults(tournament.id))?.entries.map((e) => e.rebuys)).toEqual([0]);
	});

	it('refuses a Payout that is not a dollar amount', async () => {
		const { room, tournament, ada } = await setUp();

		const saved = await room.saveResults(tournament.id, [entry(ada, { place: '1', payout: 'lots' })], afterPlay, ADMIN);

		expect(saved).toMatchObject({
			ok: false,
			entryErrors: { [ada]: { payout: 'Enter a dollar amount, like 60 or 60.50.' } }
		});
	});

	it('refuses a second Entry for the same Player: a Player has at most one Entry per Tournament', async () => {
		const { room, tournament, ada } = await setUp();

		const saved = await room.saveResults(tournament.id, [entry(ada), entry(ada, { rebuys: '1' })], afterPlay, ADMIN);

		expect(saved).toEqual({ ok: false, error: 'Ada Lovelace has more than one Entry.', entryErrors: {} });
		expect(await room.getResults(tournament.id)).toBeNull();
	});

	it('refuses an Entry for a Player the Card Room does not know', async () => {
		const { room, tournament } = await setUp();

		const saved = await room.saveResults(tournament.id, [entry(999_999)], afterPlay, ADMIN);

		expect(saved).toEqual({ ok: false, error: 'A Player on the list no longer exists.', entryErrors: {} });
	});

	it('refuses Results for a Draft, which has not been played', async () => {
		const room = createCardRoom(env.DB);
		const draft = await room.createTournament(tournamentFields(), created, ADMIN);
		if (!draft.ok) throw new Error('expected a draft');
		const walkIn = await room.addPlayer({ firstName: 'Grace', lastName: 'Hopper', email: '' }, afterPlay, ADMIN);
		if (!walkIn.ok) throw new Error('expected a Player');

		const saved = await room.saveResults(draft.tournament.id, [entry(walkIn.player.id)], afterPlay, ADMIN);

		expect(saved).toEqual({ ok: false, error: 'A Draft has not been played, so it cannot have Results.', entryErrors: {} });
		expect(await room.getResults(draft.tournament.id)).toBeNull();
	});

	it('refuses Results for a Cancelled Tournament, which will not be played', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		await room.cancelTournament(tournament.id, beforeDeadline, ADMIN);

		const saved = await room.saveResults(tournament.id, [entry(ada, { place: '1', payout: '500' })], afterPlay, ADMIN);

		expect(saved).toEqual({
			ok: false,
			error: 'A Cancelled Tournament is not played, so it cannot have Results.',
			entryErrors: {}
		});
		expect(await room.getResults(tournament.id)).toBeNull();
	});
});

describe('editing and removing Results', () => {
	const nextWeek = new Date('2026-12-25T16:00:00Z');

	it('re-saving replaces the full set of Entries, and Results stay posted as of the first save', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		const alan = await registerPlayer(tournament.id, 'Alan', 'Turing');
		await room.saveResults(tournament.id, [entry(ada, { place: '1', payout: '500' }), entry(alan)], afterPlay, ADMIN);

		const saved = await room.saveResults(tournament.id, [entry(alan, { rebuys: '1', place: '1', payout: '450' })], nextWeek, ADMIN);

		expect(saved).toEqual({ ok: true });
		const result = await room.getResults(tournament.id);
		expect(result?.postedAt).toBe(afterPlay.toISOString());
		expect(result?.entries.map((e) => [e.player.firstName, e.rebuys, e.placeLabel, e.payoutCents])).toEqual([
			['Alan', 1, '1st', 45000]
		]);
	});

	it('shows saved Entries on the results screen, ticked, alongside confirmed Registrations that have none', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		const alan = await registerPlayer(tournament.id, 'Alan', 'Turing');
		const walkIn = await room.addPlayer({ firstName: 'Grace', lastName: 'Hopper', email: '' }, afterPlay, ADMIN);
		if (!walkIn.ok) throw new Error('expected a Player');
		await room.saveResults(tournament.id, [entry(walkIn.player.id, { place: '1', payout: '500' }), entry(ada)], afterPlay, ADMIN);

		const sheet = await room.getResultSheet(tournament.id);

		expect(sheet.map((row) => [row.player.id, row.registered, row.entry?.placeLabel])).toEqual([
			[walkIn.player.id, false, '1st'],
			[ada, true, null],
			[alan, true, undefined]
		]);
	});

	it('removing Results deletes the Entries and un-posts them, leaving the confirmed Registrations', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		await room.saveResults(tournament.id, [entry(ada, { place: '1', payout: '500' })], afterPlay, ADMIN);

		await room.removeResults(tournament.id, new Date(), ADMIN);

		expect(await room.getResults(tournament.id)).toBeNull();
		expect((await room.getResultSheet(tournament.id)).map((row) => [row.player.id, row.entry])).toEqual([[ada, null]]);
	});

	it('posts Results again after they were removed, as of the new save', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		await room.saveResults(tournament.id, [entry(ada)], afterPlay, ADMIN);
		await room.removeResults(tournament.id, new Date(), ADMIN);

		await room.saveResults(tournament.id, [entry(ada)], nextWeek, ADMIN);

		expect((await room.getResults(tournament.id))?.postedAt).toBe(nextWeek.toISOString());
	});
});

describe('totals and the Prize Pool', () => {
	it('counts Entries, Buy-ins (Entries + Rebuys), Rebuys and Add-ons, with dollar totals at the Tournament prices', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ buyIn: '60', rebuyPrice: '40', addOnPrice: '20' });
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		const alan = await registerPlayer(tournament.id, 'Alan', 'Turing');
		const grace = await registerPlayer(tournament.id, 'Grace', 'Hopper');

		await room.saveResults(
			tournament.id,
			[
				entry(ada, { rebuys: '2', tookAddOn: true, place: '1', payout: '300' }),
				entry(alan, { rebuys: '1', tookAddOn: true, place: '2', payout: '150.50' }),
				entry(grace)
			],
			afterPlay,
			ADMIN
		);

		expect((await room.getResults(tournament.id))?.totals).toEqual({
			entries: 3,
			rebuys: 3,
			buyIns: 6,
			addOns: 2,
			dealerAppreciations: 0,
			entriesCents: 18000,
			rebuysCents: 12000,
			buyInsCents: 30000,
			addOnsCents: 4000,
			dealerAppreciationsCents: 0,
			prizePoolCents: 45050
		});
	});

	it('has a Prize Pool of the sum of the Payouts, including tied ones', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		const alan = await registerPlayer(tournament.id, 'Alan', 'Turing');
		const grace = await registerPlayer(tournament.id, 'Grace', 'Hopper');

		await room.saveResults(
			tournament.id,
			[
				entry(ada, { place: '1', payout: '333.33' }),
				entry(alan, { place: '1', payout: '333.33' }),
				entry(grace, { place: '1', payout: '333.34' })
			],
			afterPlay,
			ADMIN
		);

		expect((await room.getResults(tournament.id))?.totals.prizePoolCents).toBe(100000);
	});

	it('totals nothing for Rebuys, Add-ons and Dealer Appreciation when the Tournament offered none', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({
			buyIn: '25',
			rebuyPrice: '',
			rebuyChips: '',
			rebuyPeriod: '',
			addOnPrice: '',
			addOnChips: '',
			dealerAppreciationPrice: '',
			dealerAppreciationChips: '',
			dealerAppreciationWithRebuys: false
		});
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');

		await room.saveResults(tournament.id, [entry(ada)], afterPlay, ADMIN);

		expect((await room.getResults(tournament.id))?.totals).toEqual({
			entries: 1,
			rebuys: 0,
			buyIns: 1,
			addOns: 0,
			dealerAppreciations: 0,
			entriesCents: 2500,
			rebuysCents: 0,
			buyInsCents: 2500,
			addOnsCents: 0,
			dealerAppreciationsCents: 0,
			prizePoolCents: 0
		});
	});

	it('totals Dealer Appreciation payments on their own, outside the Buy-ins and the Prize Pool', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({
			buyIn: '60',
			rebuyPrice: '40',
			addOnPrice: '20',
			dealerAppreciationPrice: '20',
			dealerAppreciationChips: '5000',
			dealerAppreciationWithRebuys: true
		});
		const ada = await registerPlayer(tournament.id, 'Ada', 'Lovelace');
		const alan = await registerPlayer(tournament.id, 'Alan', 'Turing');
		const grace = await registerPlayer(tournament.id, 'Grace', 'Hopper');

		await room.saveResults(
			tournament.id,
			[
				entry(ada, { rebuys: '2', paidDealerAppreciation: true, dealerAppreciationRebuys: '2', place: '1', payout: '200' }),
				entry(alan, { rebuys: '1', paidDealerAppreciation: true, place: '2', payout: '100' }),
				entry(grace, { rebuys: '1', dealerAppreciationRebuys: '1' })
			],
			afterPlay,
			ADMIN
		);

		// 2 with the Buy-in + 3 with Rebuys, at $20 each. Buy-ins and the Prize Pool are as without it.
		expect((await room.getResults(tournament.id))?.totals).toEqual({
			entries: 3,
			rebuys: 4,
			buyIns: 7,
			addOns: 0,
			dealerAppreciations: 5,
			entriesCents: 18000,
			rebuysCents: 16000,
			buyInsCents: 34000,
			addOnsCents: 0,
			dealerAppreciationsCents: 10000,
			prizePoolCents: 30000
		});
	});
});
