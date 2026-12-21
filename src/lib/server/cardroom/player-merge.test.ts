import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type EntryFields, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const created = new Date('2026-12-01T18:00:00Z');
/** 11:00 AM MST on Dec 10, before every Registration Deadline in these tests. */
const beforeDeadline = new Date('2026-12-10T18:00:00Z');
/** Results are posted, and Players merged, well after every Tournament in these tests. */
const later = new Date('2027-02-01T18:00:00Z');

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

async function createPublished(overrides: Partial<TournamentFields> = {}) {
	const room = createCardRoom(env.DB);
	const draft = await room.createTournament(tournamentFields(overrides), created, ADMIN);
	if (!draft.ok) throw new Error(`expected a draft, got ${JSON.stringify(draft.errors)}`);
	await room.publishTournament(draft.tournament.id, new Date(), ADMIN);
	return draft.tournament.id;
}

/** Adds a Player by hand and returns their ID. */
async function addPlayer(firstName: string, lastName: string, email = '') {
	const added = await createCardRoom(env.DB).addPlayer({ firstName, lastName, email }, created, ADMIN);
	if (!added.ok) throw new Error(`expected a Player, got ${JSON.stringify(added.errors)}`);
	return added.player.id;
}

/** Registers online with this email and name. Registering updates the Player's name to the one given. */
async function register(tournamentId: number, email: string, firstName: string, lastName: string) {
	const result = await createCardRoom(env.DB).register(
		tournamentId,
		{ firstName, lastName, email, phone: '' },
		beforeDeadline
	);
	if (result.outcome !== 'confirmed' && result.outcome !== 'waitlisted') {
		throw new Error(`expected a new Registration, got ${JSON.stringify(result)}`);
	}
}

/** The cancel token from the latest confirmation email to this address. */
async function cancelToken(email: string) {
	const confirmation = (await createCardRoom(env.DB).listUnsentEmails()).findLast(
		(e) => e.kind === 'confirmation' && e.recipient === email
	);
	if (confirmation?.kind !== 'confirmation') throw new Error(`no confirmation for ${email}`);
	return confirmation.data.cancelPath.replace('/cancel/', '');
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

async function postResults(tournamentId: number, entries: EntryFields[]) {
	const saved = await createCardRoom(env.DB).saveResults(tournamentId, entries, later, ADMIN);
	if (!saved.ok) throw new Error(`expected Results to save, got ${JSON.stringify(saved)}`);
}

/** Who holds each Registration in a Tournament, in order, as [Player ID, status]. */
async function lineup(tournamentId: number) {
	const registrations = await createCardRoom(env.DB).listRegistrations(tournamentId);
	return registrations.map((r) => [r.player.id, r.status]);
}

/** Who has each Entry in a Tournament's Result, as Player IDs. */
async function entrants(tournamentId: number) {
	const result = await createCardRoom(env.DB).getResults(tournamentId);
	return result?.entries.map((e) => e.player.id);
}

/** Adds a Weekly Tournament and returns its ID. */
async function addWeeklyTournament(name: string) {
	const added = await createCardRoom(env.DB).addWeeklyTournament({ name, dayOfWeek: '0', startTime: '12:00', note: '' }, new Date(), ADMIN);
	if (!added.ok) throw new Error(`expected a Weekly Tournament, got ${JSON.stringify(added)}`);
	return added.weeklyTournament.id;
}

/** Posts a Weekly Result on that date, with each Player's place (blank for one who didn't cash). */
async function postWeeklyResult(weeklyTournamentId: number, date: string, players: [number, string][]) {
	const posted = await createCardRoom(env.DB).saveWeeklyResult(
		null,
		{ weeklyTournamentId: String(weeklyTournamentId), date, players: players.map(([playerId, place]) => ({ playerId, place })) },
		later,
		ADMIN
	);
	if (!posted.ok) throw new Error(`expected a Weekly Result, got ${JSON.stringify(posted)}`);
	return posted.id;
}

/** Who is on a Weekly Result, as [Player ID, place]. */
async function weeklyPlayers(weeklyResultId: number) {
	const result = await createCardRoom(env.DB).getWeeklyResult(weeklyResultId);
	return result?.players.map((p) => [p.player.id, p.place]);
}

describe('merging a duplicate Player into a surviving Player', () => {
	it("moves the duplicate's Registrations and Entries to the survivor, then deletes the duplicate", async () => {
		const room = createCardRoom(env.DB);
		const survivor = await addPlayer('Ada', 'Lovelace', 'ada@example.com');
		const duplicate = await addPlayer('Ada', 'King', 'countess@example.com'); // renamed Ada Lovelace by registering online
		const other = await addPlayer('Alan', 'Turing', 'alan@example.com');
		const upcoming = await createPublished({ startsAt: '2026-12-17T19:00', seatLimit: '1' });
		await register(upcoming, 'alan@example.com', 'Alan', 'Turing');
		await register(upcoming, 'countess@example.com', 'Ada', 'Lovelace'); // waitlisted behind Alan
		const played = await createPublished({ startsAt: '2026-12-03T19:00' });
		await postResults(played, [entry(duplicate, '1', '500'), entry(other, '2', '300')]);

		const result = await room.mergePlayers(duplicate, survivor, new Date(), ADMIN);

		expect(result).toEqual({ ok: true });
		expect(await lineup(upcoming)).toEqual([
			[other, 'confirmed'],
			[survivor, 'waitlisted']
		]);
		expect(await entrants(played)).toEqual([survivor, other]);
		expect(await room.getPlayer(duplicate)).toBeNull();
		expect(await room.getPlayer(survivor)).toMatchObject({ firstName: 'Ada', email: 'ada@example.com' });
	});
	it("moves a duplicate's cancelled Registration even where the survivor is registered", async () => {
		const room = createCardRoom(env.DB);
		const survivor = await addPlayer('Ada', 'Lovelace', 'ada@example.com');
		const duplicate = await addPlayer('Ada', 'King', 'countess@example.com'); // renamed Ada Lovelace by registering online
		const upcoming = await createPublished();
		await register(upcoming, 'countess@example.com', 'Ada', 'Lovelace');
		const cancelled = await room.cancelByToken(await cancelToken('countess@example.com'), beforeDeadline);
		expect(cancelled).toEqual({ outcome: 'cancelled' });
		await register(upcoming, 'ada@example.com', 'Ada', 'Lovelace');

		const result = await room.mergePlayers(duplicate, survivor, new Date(), ADMIN);

		expect(result).toEqual({ ok: true });
		expect(await lineup(upcoming)).toEqual([[survivor, 'confirmed']]);
	});
	it("moves the duplicate's places on Weekly Results to the survivor, keeping each place", async () => {
		const room = createCardRoom(env.DB);
		const survivor = await addPlayer('Ada', 'Lovelace');
		const duplicate = await addPlayer('Ada', 'King');
		const alan = await addPlayer('Alan', 'Turing');
		const sunday = await addWeeklyTournament('Sunday Noon');
		const first = await postWeeklyResult(sunday, '2026-12-06', [[duplicate, '1'], [alan, '']]);
		const second = await postWeeklyResult(sunday, '2026-12-13', [[alan, '1'], [duplicate, '']]);

		const result = await room.mergePlayers(duplicate, survivor, new Date(), ADMIN);

		expect(result).toEqual({ ok: true });
		expect(await weeklyPlayers(first)).toEqual([[survivor, 1], [alan, null]]);
		expect(await weeklyPlayers(second)).toEqual([[alan, 1], [survivor, null]]);
		expect(await room.getPlayer(duplicate)).toBeNull();
	});
});


describe("the survivor's details", () => {
	it("are kept, but take the duplicate's email and phone where the survivor has none", async () => {
		const room = createCardRoom(env.DB);
		const survivor = await addPlayer('Ada', 'Lovelace'); // a walk-in, with no email
		const duplicate = await addPlayer('Ada', 'King', 'countess@example.com');
		await room.updatePlayer(duplicate, { firstName: 'Ada', lastName: 'King', email: 'countess@example.com', phone: '406-555-0101' }, new Date(), ADMIN);

		await room.mergePlayers(duplicate, survivor, new Date(), ADMIN);

		expect(await room.getPlayer(survivor)).toEqual({
			id: survivor,
			firstName: 'Ada',
			lastName: 'Lovelace',
			email: 'countess@example.com',
			phone: '406-555-0101'
		});
	});
});

describe('refusing a merge', () => {
	it('refuses when both Players have an Entry in the same Tournament, and changes nothing', async () => {
		const room = createCardRoom(env.DB);
		const survivor = await addPlayer('Ada', 'Lovelace');
		const duplicate = await addPlayer('Ada', 'King');
		const played = await createPublished({ name: 'Friday Freezeout' });
		await postResults(played, [entry(survivor, '1', '500'), entry(duplicate)]);

		const result = await room.mergePlayers(duplicate, survivor, new Date(), ADMIN);

		expect(result).toEqual({
			ok: false,
			error:
				'Ada King and Ada Lovelace both have an Entry in Friday Freezeout. Fix that Result first, so only one of them has an Entry.'
		});
		expect(await entrants(played)).toEqual([survivor, duplicate]);
		expect(await room.getPlayer(duplicate)).not.toBeNull();
	});

	it('refuses when both Players have an active Registration in the same Tournament, and changes nothing', async () => {
		const room = createCardRoom(env.DB);
		const survivor = await addPlayer('Ada', 'Lovelace', 'ada@example.com');
		const duplicate = await addPlayer('Ada', 'King', 'countess@example.com');
		const upcoming = await createPublished({ name: 'Friday Freezeout', seatLimit: '1' });
		await register(upcoming, 'ada@example.com', 'Ada', 'Lovelace');
		await register(upcoming, 'countess@example.com', 'Ada', 'King'); // waitlisted

		const result = await room.mergePlayers(duplicate, survivor, new Date(), ADMIN);

		expect(result).toEqual({
			ok: false,
			error:
				'Ada King and Ada Lovelace are both registered for Friday Freezeout. Remove one of those Registrations first.'
		});
		expect(await lineup(upcoming)).toEqual([
			[survivor, 'confirmed'],
			[duplicate, 'waitlisted']
		]);
	});

	it('refuses when both Players are on the same Weekly Result, and changes nothing', async () => {
		const room = createCardRoom(env.DB);
		const survivor = await addPlayer('Ada', 'Lovelace');
		const duplicate = await addPlayer('Ada', 'King');
		const sunday = await addWeeklyTournament('Sunday Noon');
		const elsewhere = await postWeeklyResult(sunday, '2026-12-06', [[duplicate, '2']]);
		const shared = await postWeeklyResult(sunday, '2026-12-13', [[survivor, '1'], [duplicate, '']]);

		const result = await room.mergePlayers(duplicate, survivor, new Date(), ADMIN);

		expect(result).toEqual({
			ok: false,
			error:
				'Ada King and Ada Lovelace are both on the Sunday Noon Weekly Result for Sun, Dec 13, 2026. Fix that Weekly Result first, so only one of them is on it.'
		});
		expect(await weeklyPlayers(shared)).toEqual([[survivor, 1], [duplicate, null]]);
		expect(await weeklyPlayers(elsewhere)).toEqual([[duplicate, 2]]);
		expect(await room.getPlayer(duplicate)).not.toBeNull();
	});

	it('refuses to merge a Player into themselves', async () => {
		const ada = await addPlayer('Ada', 'Lovelace');

		expect(await createCardRoom(env.DB).mergePlayers(ada, ada, new Date(), ADMIN)).toEqual({
			ok: false,
			error: 'Choose a different Player to merge into.'
		});
	});

	it('reports a Player who does not exist', async () => {
		const ada = await addPlayer('Ada', 'Lovelace');

		expect(await createCardRoom(env.DB).mergePlayers(999, ada, new Date(), ADMIN)).toEqual({ ok: false, error: 'Player not found.' });
		expect(await createCardRoom(env.DB).mergePlayers(ada, 999, new Date(), ADMIN)).toEqual({ ok: false, error: 'Player not found.' });
	});
});

describe('after a merge', () => {
	it("adds the duplicate's Payouts into the survivor's Leaderboard totals", async () => {
		const room = createCardRoom(env.DB);
		const survivor = await addPlayer('Ada', 'Lovelace');
		const duplicate = await addPlayer('Ada', 'King');
		const alan = await addPlayer('Alan', 'Turing');
		await postResults(await createPublished({ startsAt: '2026-12-03T19:00' }), [
			entry(duplicate, '1', '500'),
			entry(alan, '2', '300')
		]);
		await postResults(await createPublished({ startsAt: '2026-12-10T19:00' }), [
			entry(alan, '1', '450'),
			entry(survivor, '2', '250')
		]);
		const rows = async () =>
			(await room.getLeaderboard(null)).rows.map((r) => [r.rank, `${r.player.firstName} ${r.player.lastName}`, r.totalPayoutCents, r.cashes, r.bestFinish]);
		expect(await rows()).toEqual([
			[1, 'Alan Turing', 75000, 2, '1st'],
			[2, 'Ada King', 50000, 1, '1st'],
			[3, 'Ada Lovelace', 25000, 1, '2nd']
		]);

		await room.mergePlayers(duplicate, survivor, new Date(), ADMIN);

		expect(await rows()).toEqual([
			[1, 'Ada Lovelace', 75000, 2, '1st'],
			[1, 'Alan Turing', 75000, 2, '1st']
		]);
	});

	it("adds the duplicate's Points into the survivor's Series Leaderboard totals", async () => {
		const room = createCardRoom(env.DB);
		const survivor = await addPlayer('Ada', 'Lovelace');
		const duplicate = await addPlayer('Ada', 'King');
		const alan = await addPlayer('Alan', 'Turing');
		const sunday = await addWeeklyTournament('Sunday Noon');
		await postWeeklyResult(sunday, '2026-12-06', [[duplicate, '1'], [alan, '2']]);
		await postWeeklyResult(sunday, '2026-12-13', [[alan, '1'], [survivor, '2']]);
		const rows = async () =>
			(await room.getSeriesLeaderboard())?.rows.map((r) => [r.rankLabel, `${r.firstName} ${r.lastName}`, r.points, r.played, r.cashes, r.wins]);
		expect(await rows()).toEqual([
			['1', 'Alan Turing', 19, 2, 2, 1],
			['2', 'Ada King', 11, 1, 1, 1],
			['3', 'Ada Lovelace', 8, 1, 1, 0]
		]);

		expect(await room.mergePlayers(duplicate, survivor, new Date(), ADMIN)).toEqual({ ok: true });

		expect(await rows()).toEqual([
			['T-1', 'Ada Lovelace', 19, 2, 2, 1],
			['T-1', 'Alan Turing', 19, 2, 2, 1]
		]);
	});

	it("shows the survivor's name on the duplicate's Results", async () => {
		const room = createCardRoom(env.DB);
		const survivor = await addPlayer('Ada', 'Lovelace');
		const duplicate = await addPlayer('Ada', 'King');
		const played = await createPublished();
		await postResults(played, [entry(duplicate, '1', '500')]);

		await room.mergePlayers(duplicate, survivor, new Date(), ADMIN);

		expect((await room.getPublicResult(played))?.cashes.map((c) => c.playerName)).toEqual(['Ada Lovelace']);
	});
});
