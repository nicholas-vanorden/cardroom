import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type LogEntry, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

// Each Admin action records an `admin` info entry naming the acting Admin (ADR 0009). Setup is
// done as ADMIN; the action under test is done as ACTOR, at `at`, so its entry is easy to tell apart.

const ACTOR = 'nick@example.com';
/** 11:00 AM MST on Dec 10, 2026. */
const at = new Date('2026-12-10T18:00:00Z');
const created = new Date('2026-12-01T18:00:00Z');

const room = () => createCardRoom(env.DB);

function tournamentFields(overrides: Partial<TournamentFields> = {}): TournamentFields {
	return {
		name: 'Friday Deep Stack',
		startsAt: '2026-12-18T19:00',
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

async function createDraft(name = 'Friday Deep Stack') {
	const result = await room().createTournament(tournamentFields({ name }), created, ADMIN);
	if (!result.ok) throw new Error('expected a Draft');
	return result.tournament.id;
}

async function createPublished(name = 'Friday Deep Stack') {
	const id = await createDraft(name);
	await room().publishTournament(id, created, ADMIN);
	return id;
}

async function addPlayer(firstName: string, lastName: string, email = '') {
	const result = await room().addPlayer({ firstName, lastName, email }, created, ADMIN);
	if (!result.ok) throw new Error('expected a Player');
	return result.player.id;
}

async function addWeeklyTournament(name = 'Sunday Noon') {
	const result = await room().addWeeklyTournament(
		{ name, dayOfWeek: '0', startTime: '12:00', note: '' },
		created,
		ADMIN
	);
	if (!result.ok) throw new Error('expected a Weekly Tournament');
	return result.weeklyTournament.id;
}

async function postWeeklyResult(weeklyTournamentId: number, playerId: number) {
	const result = await room().saveWeeklyResult(
		null,
		{ weeklyTournamentId: String(weeklyTournamentId), date: '2026-12-06', players: [{ playerId, place: '1' }] },
		at,
		ADMIN
	);
	if (!result.ok) throw new Error('expected a Weekly Result');
	return result.id;
}

/** The entries the action under test recorded: the admin entries by ACTOR, oldest first. */
async function actorEntries(): Promise<LogEntry[]> {
	const { entries } = await room().listLog({ kind: 'admin', limit: 100 });
	return entries.filter((e) => e.actor === ACTOR).reverse();
}

/** The one entry the action under test should have recorded. */
function expected(message: string, links: { tournamentId?: number; playerId?: number } = {}) {
	return [
		{
			id: expect.any(Number),
			at: at.toISOString(),
			kind: 'admin',
			level: 'info',
			actor: ACTOR,
			message,
			tournamentId: links.tournamentId ?? null,
			playerId: links.playerId ?? null,
			relatedPlayerId: null
		}
	];
}

describe('Tournament actions', () => {
	it('logs creating a Draft', async () => {
		const result = await room().createTournament(tournamentFields(), at, ACTOR);
		if (!result.ok) throw new Error('expected a Draft');

		expect(await actorEntries()).toEqual(
			expected("Created Draft 'Friday Deep Stack'", { tournamentId: result.tournament.id })
		);
	});

	it('logs editing a Tournament, by its new name', async () => {
		const id = await createPublished();

		await room().updateTournament(id, tournamentFields({ name: 'Friday Deeper Stack' }), at, ACTOR);

		expect(await actorEntries()).toEqual(expected("Edited Tournament 'Friday Deeper Stack'", { tournamentId: id }));
	});

	it('logs publishing a Draft', async () => {
		const id = await createDraft();

		await room().publishTournament(id, at, ACTOR);

		expect(await actorEntries()).toEqual(expected("Published Tournament 'Friday Deep Stack'", { tournamentId: id }));
	});

	it('logs copying a Tournament, linking the new Draft', async () => {
		const id = await createPublished();

		const result = await room().copyTournament(id, '2027-01-15T19:00', at, ACTOR);
		if (!result.ok) throw new Error('expected a copy');

		expect(await actorEntries()).toEqual(
			expected("Copied Tournament 'Friday Deep Stack' into a new Draft", { tournamentId: result.tournamentId })
		);
	});

	it('logs cancelling a Tournament', async () => {
		const id = await createPublished();

		await room().cancelTournament(id, at, ACTOR);

		expect(await actorEntries()).toEqual(expected("Cancelled Tournament 'Friday Deep Stack'", { tournamentId: id }));
	});

	it('logs deleting a Draft, without a link to what no longer exists', async () => {
		const id = await createDraft();

		await room().deleteDraft(id, at, ACTOR);

		expect(await actorEntries()).toEqual(expected("Deleted Draft 'Friday Deep Stack'"));
	});

	it('logs nothing for refused Tournament actions', async () => {
		const draft = await createDraft();
		const published = await createPublished('Saturday Turbo');
		await room().cancelTournament(published, at, ADMIN);

		await room().createTournament(tournamentFields({ name: '' }), at, ACTOR);
		await room().updateTournament(draft, tournamentFields({ buyIn: 'lots' }), at, ACTOR);
		await room().updateTournament(published, tournamentFields(), at, ACTOR);
		await room().updateTournament(999, tournamentFields(), at, ACTOR);
		await room().publishTournament(published, at, ACTOR);
		await room().publishTournament(999, at, ACTOR);
		await room().copyTournament(draft, '', at, ACTOR);
		await room().copyTournament(999, '2027-01-15T19:00', at, ACTOR);
		await room().cancelTournament(published, at, ACTOR);
		await room().cancelTournament(draft, at, ACTOR);
		await room().cancelTournament(999, at, ACTOR);
		await room().deleteDraft(published, at, ACTOR);
		await room().deleteDraft(999, at, ACTOR);

		expect(await actorEntries()).toEqual([]);
	});
});

describe('Registration actions', () => {
	it('logs adding a Registration for a picked Player', async () => {
		const id = await createPublished();
		const ada = await addPlayer('Ada', 'Lovelace');

		await room().addRegistration(id, { playerId: ada }, { overSeatLimit: false }, at, ACTOR);

		expect(await actorEntries()).toEqual(
			expected("Added a Registration for Ada Lovelace to Tournament 'Friday Deep Stack'", {
				tournamentId: id,
				playerId: ada
			})
		);
	});

	it('logs adding a Registration for a Player entered by hand, linking the new Player', async () => {
		const id = await createPublished();

		await room().addRegistration(
			id,
			{ firstName: 'Grace', lastName: 'Hopper', email: '', phone: '' },
			{ overSeatLimit: false },
			at,
			ACTOR
		);

		const [grace] = await room().searchPlayers('Grace');
		expect(await actorEntries()).toEqual(
			expected("Added a Registration for Grace Hopper to Tournament 'Friday Deep Stack'", {
				tournamentId: id,
				playerId: grace.id
			})
		);
	});

	it('logs removing a Registration', async () => {
		const id = await createPublished();
		const ada = await addPlayer('Ada', 'Lovelace');
		await room().addRegistration(id, { playerId: ada }, { overSeatLimit: false }, at, ADMIN);
		const [registration] = await room().listRegistrations(id);

		await room().removeRegistration(id, registration.id, at, ACTOR);

		expect(await actorEntries()).toEqual(
			expected("Removed Ada Lovelace's Registration for Tournament 'Friday Deep Stack'", {
				tournamentId: id,
				playerId: ada
			})
		);
	});

	it('logs nothing for refused Registration actions', async () => {
		const id = await createPublished();
		const draft = await createDraft('Saturday Turbo');
		const ada = await addPlayer('Ada', 'Lovelace');
		await room().addRegistration(id, { playerId: ada }, { overSeatLimit: false }, at, ADMIN);
		const [registration] = await room().listRegistrations(id);
		await room().removeRegistration(id, registration.id, at, ADMIN);
		const grace = await addPlayer('Grace', 'Hopper');
		await room().addRegistration(id, { playerId: grace }, { overSeatLimit: false }, at, ADMIN);

		const byHand = { firstName: 'Ada', lastName: 'Lovelace', email: '', phone: '' };
		await room().addRegistration(draft, { playerId: ada }, { overSeatLimit: false }, at, ACTOR);
		await room().addRegistration(id, { playerId: 999 }, { overSeatLimit: false }, at, ACTOR);
		await room().addRegistration(id, byHand, { overSeatLimit: false }, at, ACTOR);
		await room().addRegistration(id, { ...byHand, lastName: '' }, { overSeatLimit: false }, at, ACTOR);
		await room().addRegistration(id, { playerId: grace }, { overSeatLimit: false }, at, ACTOR);
		await room().removeRegistration(id, registration.id, at, ACTOR);
		await room().removeRegistration(id, 999, at, ACTOR);

		expect(await actorEntries()).toEqual([]);
	});
});

describe('Results actions', () => {
	async function playedTournament() {
		const id = await createPublished();
		const ada = await addPlayer('Ada', 'Lovelace');
		return { id, ada };
	}

	const entryFor = (playerId: number, overrides = {}) => ({
		playerId,
		rebuys: '0',
		tookAddOn: false,
		paidDealerAppreciation: false,
		dealerAppreciationRebuys: '0',
		place: '1',
		payout: '100',
		...overrides
	});

	it('logs saving Results', async () => {
		const { id, ada } = await playedTournament();

		await room().saveResults(id, [entryFor(ada)], at, ACTOR);

		expect(await actorEntries()).toEqual(expected("Saved Results for Tournament 'Friday Deep Stack'", { tournamentId: id }));
	});

	it('logs removing Results', async () => {
		const { id, ada } = await playedTournament();
		await room().saveResults(id, [entryFor(ada)], at, ADMIN);

		await room().removeResults(id, at, ACTOR);

		expect(await actorEntries()).toEqual(
			expected("Removed Results for Tournament 'Friday Deep Stack'", { tournamentId: id })
		);
	});

	it('logs nothing for refused Results actions', async () => {
		const { id, ada } = await playedTournament();
		const draft = await createDraft('Saturday Turbo');

		await room().saveResults(id, [entryFor(ada, { rebuys: 'many' })], at, ACTOR);
		await room().saveResults(draft, [entryFor(ada)], at, ACTOR);
		await room().saveResults(999, [entryFor(ada)], at, ACTOR);
		await room().removeResults(id, at, ACTOR);
		await room().removeResults(999, at, ACTOR);

		expect(await actorEntries()).toEqual([]);
	});
});

describe('Player actions', () => {
	it('logs adding a Player', async () => {
		const result = await room().addPlayer({ firstName: 'Nick', lastName: 'Smith', email: '' }, at, ACTOR);
		if (!result.ok) throw new Error('expected a Player');

		expect(await actorEntries()).toEqual(expected('Added Player Nick Smith', { playerId: result.player.id }));
	});

	it('logs editing a Player', async () => {
		const nick = await addPlayer('Nick', 'Smith');

		await room().updatePlayer(nick, { firstName: 'Nick', lastName: 'Smith', email: '', phone: '406-555-0100' }, at, ACTOR);

		expect(await actorEntries()).toEqual(expected('Edited Player Nick Smith', { playerId: nick }));
	});

	it('logs renaming a Player with both names', async () => {
		const nick = await addPlayer('Nick', 'S');

		await room().updatePlayer(nick, { firstName: 'Nick', lastName: 'Smith', email: '', phone: '' }, at, ACTOR);

		expect(await actorEntries()).toEqual(expected('Renamed Player Nick S to Nick Smith', { playerId: nick }));
	});

	it('logs merging Players, linking the Player who remains', async () => {
		const duplicate = await addPlayer('Nick', 'S');
		const survivor = await addPlayer('Nick', 'Smith');

		await room().mergePlayers(duplicate, survivor, at, ACTOR);

		expect(await actorEntries()).toEqual(expected('Merged Player Nick S into Nick Smith', { playerId: survivor }));
	});

	it('logs nothing for refused Player actions', async () => {
		const nick = await addPlayer('Nick', 'Smith', 'nick@example.com');
		const ada = await addPlayer('Ada', 'Lovelace');

		await room().addPlayer({ firstName: '', lastName: 'Smith', email: '' }, at, ACTOR);
		await room().addPlayer({ firstName: 'nick ', lastName: ' SMITH', email: '' }, at, ACTOR);
		await room().addPlayer({ firstName: 'Nicholas', lastName: 'Smith', email: 'nick@example.com' }, at, ACTOR);
		await room().updatePlayer(ada, { firstName: 'Nick', lastName: 'Smith', email: '', phone: '' }, at, ACTOR);
		await room().updatePlayer(ada, { firstName: 'Ada', lastName: '', email: '', phone: '' }, at, ACTOR);
		await room().updatePlayer(999, { firstName: 'Ada', lastName: 'King', email: '', phone: '' }, at, ACTOR);
		await room().mergePlayers(nick, nick, at, ACTOR);
		await room().mergePlayers(nick, 999, at, ACTOR);

		expect(await actorEntries()).toEqual([]);
	});
});

describe('Weekly Tournament actions', () => {
	const fields = { name: 'Sunday Noon', dayOfWeek: '0', startTime: '12:00', note: '' };

	it('logs adding a Weekly Tournament', async () => {
		await room().addWeeklyTournament(fields, at, ACTOR);

		expect(await actorEntries()).toEqual(expected("Added Weekly Tournament 'Sunday Noon'"));
	});

	it('logs editing a Weekly Tournament, by its new name', async () => {
		const id = await addWeeklyTournament();

		await room().editWeeklyTournament(id, { ...fields, name: 'Sunday Bounty' }, at, ACTOR);

		expect(await actorEntries()).toEqual(expected("Edited Weekly Tournament 'Sunday Bounty'"));
	});

	it('logs removing a Weekly Tournament with no Weekly Results as deleting it', async () => {
		const id = await addWeeklyTournament();

		await room().removeWeeklyTournament(id, at, ACTOR);

		expect(await actorEntries()).toEqual(expected("Deleted Weekly Tournament 'Sunday Noon'"));
	});

	it('logs removing a Weekly Tournament with Weekly Results as retiring it, and restoring it', async () => {
		const id = await addWeeklyTournament();
		await postWeeklyResult(id, await addPlayer('Ada', 'Lovelace'));

		await room().removeWeeklyTournament(id, at, ACTOR);
		await room().restoreWeeklyTournament(id, at, ACTOR);

		expect(await actorEntries()).toEqual([
			...expected("Retired Weekly Tournament 'Sunday Noon'"),
			...expected("Restored Weekly Tournament 'Sunday Noon'")
		]);
	});

	it('logs nothing for refused Weekly Tournament actions', async () => {
		const id = await addWeeklyTournament();

		await room().addWeeklyTournament({ ...fields, name: '' }, at, ACTOR);
		await room().editWeeklyTournament(id, { ...fields, startTime: 'noon' }, at, ACTOR);
		await room().editWeeklyTournament(999, fields, at, ACTOR);
		await room().removeWeeklyTournament(999, at, ACTOR);
		await room().restoreWeeklyTournament(id, at, ACTOR);
		await room().restoreWeeklyTournament(999, at, ACTOR);

		expect(await actorEntries()).toEqual([]);
	});
});

describe('Weekly Result and Series actions', () => {
	it('logs posting, editing and deleting a Weekly Result', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const fields = { weeklyTournamentId: String(sunday), date: '2026-12-06', players: [{ playerId: ada, place: '1' }] };

		const posted = await room().saveWeeklyResult(null, fields, at, ACTOR);
		if (!posted.ok) throw new Error('expected a Weekly Result');
		await room().saveWeeklyResult(posted.id, fields, at, ACTOR);
		await room().deleteWeeklyResult(posted.id, at, ACTOR);

		expect(await actorEntries()).toEqual([
			...expected("Posted the Weekly Result for 'Sunday Noon' on Sun, Dec 6, 2026"),
			...expected("Edited the Weekly Result for 'Sunday Noon' on Sun, Dec 6, 2026"),
			...expected("Deleted the Weekly Result for 'Sunday Noon' on Sun, Dec 6, 2026")
		]);
	});

	it('logs ending and reopening a Series', async () => {
		await postWeeklyResult(await addWeeklyTournament(), await addPlayer('Ada', 'Lovelace'));
		const [series] = await room().listSeries();

		await room().endCurrentSeries(at, ACTOR);
		await room().reopenSeries(series.id, at, ACTOR);

		expect(await actorEntries()).toEqual([...expected('Ended Series 1'), ...expected('Reopened Series 1')]);
	});

	it('logs nothing for refused Weekly Result and Series actions', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const id = await postWeeklyResult(sunday, ada);
		const fields = { weeklyTournamentId: String(sunday), date: '2026-12-13', players: [{ playerId: ada, place: '1' }] };
		const [series] = await room().listSeries();

		await room().saveWeeklyResult(null, { ...fields, date: '2026-12-06' }, at, ACTOR);
		await room().saveWeeklyResult(null, { ...fields, players: [] }, at, ACTOR);
		await room().saveWeeklyResult(999, fields, at, ACTOR);
		await room().deleteWeeklyResult(999, at, ACTOR);
		await room().reopenSeries(series.id, at, ACTOR);
		await room().reopenSeries(999, at, ACTOR);
		await room().deleteWeeklyResult(id, at, ADMIN);
		await room().endCurrentSeries(at, ACTOR);

		expect(await actorEntries()).toEqual([]);
	});
});
