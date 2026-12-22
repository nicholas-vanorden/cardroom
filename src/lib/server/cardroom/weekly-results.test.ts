import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type WeeklyResultFields, type WeeklyResultPlayerFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

/** Tuesday, Dec 15, 2026, 10:00 AM MST. */
const now = new Date('2026-12-15T17:00:00Z');

async function addWeeklyTournament(name = 'Sunday Noon', dayOfWeek = '0') {
	const result = await createCardRoom(env.DB).addWeeklyTournament(
		{ name, dayOfWeek, startTime: '12:00', note: '' },
		new Date(),
		ADMIN
	);
	if (!result.ok) throw new Error('expected a Weekly Tournament');
	return result.weeklyTournament;
}

async function addPlayer(firstName: string, lastName: string) {
	const result = await createCardRoom(env.DB).addPlayer({ firstName, lastName, email: '' }, now, ADMIN);
	if (!result.ok) throw new Error('expected a Player');
	return result.player;
}

/** A Player who played; they cashed if a place is given. */
function played(playerId: number, place = ''): WeeklyResultPlayerFields {
	return { playerId, place };
}

function fields(
	weeklyTournamentId: number,
	date: string,
	players: WeeklyResultPlayerFields[]
): WeeklyResultFields {
	return { weeklyTournamentId: String(weeklyTournamentId), date, players };
}

/** Posts a Weekly Result that should be accepted, and returns its ID. */
async function post(weeklyTournamentId: number, date: string, players: WeeklyResultPlayerFields[]) {
	const result = await createCardRoom(env.DB).saveWeeklyResult(null, fields(weeklyTournamentId, date, players), now, ADMIN);
	if (!result.ok) throw new Error(`expected a Weekly Result, got ${JSON.stringify(result)}`);
	return result.id;
}

describe('posting a Weekly Result', () => {
	it('puts the first Weekly Result into Series 1, which the Admin list shows', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');

		const id = await post(sunday.id, '2026-12-13', [played(ada.id, '1'), played(alan.id)]);

		expect(await createCardRoom(env.DB).listWeeklyResultsBySeries()).toEqual([
			{
				series: {
					id: expect.any(Number),
					number: 1,
					current: true,
					firstDate: '2026-12-13',
					lastDate: '2026-12-13',
					label: 'Series 1 · Dec 13, 2026'
				},
				weeklyResults: [
					{ id, weeklyTournament: { id: sunday.id, name: 'Sunday Noon' }, date: '2026-12-13', players: 2 }
				]
			}
		]);
	});
});

describe('refusing a Weekly Result', () => {
	/** Tuesday, Dec 15, 2026, 11:30 PM MST: already Dec 16 in UTC. */
	const justBeforeMidnight = new Date('2026-12-16T06:30:00Z');
	/** Wednesday, Dec 16, 2026, 12:30 AM MST. */
	const justAfterMidnight = new Date('2026-12-16T07:30:00Z');

	it('refuses a date after today in Mountain time', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');

		const tomorrow = await room.saveWeeklyResult(null, fields(sunday.id, '2026-12-16', [played(ada.id)]), justBeforeMidnight, ADMIN);
		const today = await room.saveWeeklyResult(null, fields(sunday.id, '2026-12-15', [played(ada.id)]), justBeforeMidnight, ADMIN);
		const afterMidnight = await room.saveWeeklyResult(null, fields(sunday.id, '2026-12-16', [played(ada.id)]), justAfterMidnight, ADMIN);

		expect(tomorrow).toEqual({
			ok: false,
			errors: { date: 'That date is in the future. Post a Weekly Result after it’s played.' },
			placeErrors: {}
		});
		expect(today).toMatchObject({ ok: true });
		expect(afterMidnight).toMatchObject({ ok: true });
	});

	it('refuses a date that is missing or not a real date', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');

		const results = await Promise.all(
			['', '12/13/2026', '2026-02-30'].map((date) =>
				room.saveWeeklyResult(null, fields(sunday.id, date, [played(ada.id)]), now, ADMIN)
			)
		);

		expect(results.map((r) => !r.ok && 'errors' in r && r.errors.date)).toEqual([
			'Enter the date it was played.',
			'Enter a date, like 2026-12-13.',
			'Enter a date, like 2026-12-13.'
		]);
	});

	it('refuses a second Weekly Result for the same Weekly Tournament and date', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const monday = await addWeeklyTournament('Monday Bounty', '1');
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-13', [played(ada.id)]);

		const again = await room.saveWeeklyResult(null, fields(sunday.id, '2026-12-13', [played(ada.id)]), now, ADMIN);
		const otherWeekly = await room.saveWeeklyResult(null, fields(monday.id, '2026-12-13', [played(ada.id)]), now, ADMIN);

		expect(again).toEqual({
			ok: false,
			errors: { date: 'Sunday Noon already has a Weekly Result for this date.' },
			placeErrors: {}
		});
		expect(otherWeekly).toMatchObject({ ok: true });
	});

	it('refuses a Weekly Tournament that does not exist', async () => {
		const ada = await addPlayer('Ada', 'Lovelace');

		const result = await createCardRoom(env.DB).saveWeeklyResult(null, fields(999, '2026-12-13', [played(ada.id)]), now, ADMIN);

		expect(result).toEqual({ ok: false, errors: { weeklyTournamentId: 'Choose a Weekly Tournament.' }, placeErrors: {} });
	});

	it('needs at least one Player', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();

		const result = await room.saveWeeklyResult(null, fields(sunday.id, '2026-12-13', []), now, ADMIN);

		expect(result).toEqual({ ok: false, errors: { players: 'Add at least one Player.' }, placeErrors: {} });
		expect(await room.listWeeklyResultsBySeries()).toEqual([]);
	});

	it('lets each Player appear only once', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');

		const result = await room.saveWeeklyResult(
			null,
			fields(sunday.id, '2026-12-13', [played(ada.id, '1'), played(ada.id)]),
			now,
			ADMIN
		);

		expect(result).toEqual({
			ok: false,
			errors: { players: 'Ada Lovelace is on the list more than once.' },
			placeErrors: {}
		});
		expect(await room.listWeeklyResultsBySeries()).toEqual([]);
	});

	it('refuses a Player who does not exist', async () => {
		const sunday = await addWeeklyTournament();

		const result = await createCardRoom(env.DB).saveWeeklyResult(null, fields(sunday.id, '2026-12-13', [played(999)]), now, ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: { players: 'A Player on the list no longer exists.' },
			placeErrors: {}
		});
	});

	it('refuses a place that is not a positive whole number, highlighting each one', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');

		const result = await createCardRoom(env.DB).saveWeeklyResult(
			null,
			fields(sunday.id, '2026-12-13', [played(ada.id, '0'), played(alan.id, 'first'), played(grace.id, '2')]),
			now,
			ADMIN
		);

		const placeError = 'Enter a place of 1 or more, or leave it blank for None.';
		expect(result).toEqual({
			ok: false,
			errors: { players: 'Please fix the highlighted places.' },
			placeErrors: { [ada.id]: placeError, [alan.id]: placeError }
		});
	});

	it('refuses a place inside a Chop, naming the Players who share it and highlighting the place', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');

		const result = await createCardRoom(env.DB).saveWeeklyResult(
			null,
			fields(sunday.id, '2026-12-13', [played(ada.id, '1'), played(alan.id, '1'), played(grace.id, '2')]),
			now,
			ADMIN
		);

		expect(result).toEqual({
			ok: false,
			errors: { players: 'Ada Lovelace and Alan Turing share 1st, so the next place is 3rd.' },
			placeErrors: { [grace.id]: 'Use a place of 3 or more.' }
		});
		expect(await createCardRoom(env.DB).listWeeklyResultsBySeries()).toEqual([]);
	});

	it('names every Player in a three-way Chop, and refuses any place the Chop covers', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');
		const barbara = await addPlayer('Barbara', 'Liskov');
		const edsger = await addPlayer('Edsger', 'Dijkstra');

		const result = await createCardRoom(env.DB).saveWeeklyResult(
			null,
			fields(sunday.id, '2026-12-13', [
				played(ada.id, '2'),
				played(alan.id, '2'),
				played(grace.id, '2'),
				played(barbara.id, '3'),
				played(edsger.id, '4')
			]),
			now,
			ADMIN
		);

		expect(result).toEqual({
			ok: false,
			errors: { players: 'Ada Lovelace, Alan Turing and Grace Hopper share 2nd, so the next place is 5th.' },
			placeErrors: { [barbara.id]: 'Use a place of 5 or more.', [edsger.id]: 'Use a place of 5 or more.' }
		});
	});

	it('accepts Chops numbered the usual way, gaps included', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const players = await Promise.all(['A', 'B', 'C', 'D', 'E', 'F'].map((n) => addPlayer(n, 'Player')));
		const places = ['2', '1', '2', '4', '7', ''];

		const result = await room.saveWeeklyResult(
			null,
			fields(sunday.id, '2026-12-13', players.map((p, i) => played(p.id, places[i]))),
			now,
			ADMIN
		);

		expect(result).toMatchObject({ ok: true });
	});

	it('reports every problem at once', async () => {
		const result = await createCardRoom(env.DB).saveWeeklyResult(null, fields(999, '', []), now, ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: {
				weeklyTournamentId: 'Choose a Weekly Tournament.',
				date: 'Enter the date it was played.',
				players: 'Add at least one Player.'
			},
			placeErrors: {}
		});
	});
});

describe('editing a Weekly Result', () => {
	it('shows the Admin what was posted, cashing Players by place and then the rest by name', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');
		const barbara = await addPlayer('Barbara', 'Liskov');

		const id = await post(sunday.id, '2026-12-13', [
			played(grace.id),
			played(alan.id, '2'),
			played(barbara.id),
			played(ada.id, '1')
		]);

		expect(await room.getWeeklyResult(id)).toEqual({
			id,
			weeklyTournament: { id: sunday.id, name: 'Sunday Noon' },
			date: '2026-12-13',
			seriesNumber: 1,
			players: [
				{ player: ada, place: 1, placeLabel: '1st' },
				{ player: alan, place: 2, placeLabel: '2nd' },
				{ player: barbara, place: null, placeLabel: null },
				{ player: grace, place: null, placeLabel: null }
			]
		});
	});

	it('shows equal places as ties', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');

		const id = await post(sunday.id, '2026-12-13', [played(ada.id, '1'), played(alan.id, '1'), played(grace.id, '3')]);

		const labels = (await room.getWeeklyResult(id))!.players.map((p) => p.placeLabel);
		expect(labels).toEqual(['T-1st', 'T-1st', '3rd']);
	});

	it('replaces the whole Player list, the Weekly Tournament and the date, and keeps its Series', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const monday = await addWeeklyTournament('Monday Bounty', '1');
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');
		const id = await post(sunday.id, '2026-12-13', [played(ada.id, '1'), played(alan.id)]);

		const saved = await room.saveWeeklyResult(
			id,
			fields(monday.id, '2026-12-14', [played(alan.id, '1'), played(grace.id, '2')]),
			now,
			ADMIN
		);

		expect(saved).toEqual({ ok: true, id });
		expect(await room.getWeeklyResult(id)).toEqual({
			id,
			weeklyTournament: { id: monday.id, name: 'Monday Bounty' },
			date: '2026-12-14',
			seriesNumber: 1,
			players: [
				{ player: alan, place: 1, placeLabel: '1st' },
				{ player: grace, place: 2, placeLabel: '2nd' }
			]
		});
		const list = await room.listWeeklyResultsBySeries();
		expect(list.map((g) => [g.series.number, g.weeklyResults.map((r) => r.id)])).toEqual([[1, [id]]]);
	});

	it('can keep its own Weekly Tournament and date', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const id = await post(sunday.id, '2026-12-13', [played(ada.id)]);

		const saved = await room.saveWeeklyResult(id, fields(sunday.id, '2026-12-13', [played(ada.id, '1')]), now, ADMIN);

		expect(saved).toEqual({ ok: true, id });
	});

	it('refuses an edit that breaks a rule, and keeps what was there', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-06', [played(ada.id)]);
		const id = await post(sunday.id, '2026-12-13', [played(ada.id, '1')]);
		const before = await room.getWeeklyResult(id);

		const clash = await room.saveWeeklyResult(id, fields(sunday.id, '2026-12-06', [played(ada.id)]), now, ADMIN);
		const empty = await room.saveWeeklyResult(id, fields(sunday.id, '2026-12-13', []), now, ADMIN);

		expect(clash).toMatchObject({ ok: false, errors: { date: 'Sunday Noon already has a Weekly Result for this date.' } });
		expect(empty).toMatchObject({ ok: false, errors: { players: 'Add at least one Player.' } });
		expect(await room.getWeeklyResult(id)).toEqual(before);
	});

	it('refuses an edit with a place inside a Chop, and keeps what was there', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');
		const id = await post(sunday.id, '2026-12-13', [played(ada.id, '1'), played(alan.id, '2'), played(grace.id, '3')]);
		const before = await room.getWeeklyResult(id);

		const saved = await room.saveWeeklyResult(
			id,
			fields(sunday.id, '2026-12-13', [played(ada.id, '1'), played(alan.id, '1'), played(grace.id, '2')]),
			now,
			ADMIN
		);

		expect(saved).toEqual({
			ok: false,
			errors: { players: 'Ada Lovelace and Alan Turing share 1st, so the next place is 3rd.' },
			placeErrors: { [grace.id]: 'Use a place of 3 or more.' }
		});
		expect(await room.getWeeklyResult(id)).toEqual(before);
	});

	it('refuses to edit a Weekly Result that does not exist', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const room = createCardRoom(env.DB);

		expect(await room.saveWeeklyResult(999, fields(sunday.id, '2026-12-13', [played(ada.id)]), now, ADMIN)).toEqual({
			ok: false,
			error: 'Weekly Result not found.'
		});
		expect(await room.getWeeklyResult(999)).toBeNull();
	});
});

describe('deleting a Weekly Result', () => {
	it('deletes it, and keeps its Series while other Weekly Results remain', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const kept = await post(sunday.id, '2026-12-06', [played(ada.id)]);
		const doomed = await post(sunday.id, '2026-12-13', [played(ada.id)]);

		expect(await room.deleteWeeklyResult(doomed, new Date(), ADMIN)).toEqual({ ok: true });

		expect(await room.getWeeklyResult(doomed)).toBeNull();
		const list = await room.listWeeklyResultsBySeries();
		expect(list.map((g) => [g.series.number, g.weeklyResults.map((r) => r.id)])).toEqual([[1, [kept]]]);
	});

	it('removes the Series with its last Weekly Result, so the next post starts Series 1 again', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const only = await post(sunday.id, '2026-12-13', [played(ada.id)]);

		await room.deleteWeeklyResult(only, new Date(), ADMIN);

		expect(await room.listWeeklyResultsBySeries()).toEqual([]);
		expect(await room.getSeriesLeaderboard()).toBeNull();
		await post(sunday.id, '2026-12-13', [played(ada.id)]);
		expect((await room.listWeeklyResultsBySeries()).map((g) => g.series.number)).toEqual([1]);
	});

	it('refuses to delete a Weekly Result that does not exist', async () => {
		expect(await createCardRoom(env.DB).deleteWeeklyResult(999, new Date(), ADMIN)).toEqual({
			ok: false,
			error: 'Weekly Result not found.'
		});
	});
});

describe('Series Leaderboard', () => {
	/** Each Player's Points in the current Series, keyed by first name. */
	async function pointsByName() {
		const board = await createCardRoom(env.DB).getSeriesLeaderboard();
		return Object.fromEntries(board!.rows.map((r) => [r.firstName, r.points]));
	}

	it('is null before any Weekly Result is posted', async () => {
		expect(await createCardRoom(env.DB).getSeriesLeaderboard()).toBeNull();
	});

	it('gives 1 Point for playing without cashing', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-13', [played(ada.id)]);

		expect(await pointsByName()).toEqual({ Ada: 1 });
	});

	it('gives 10, 7, 5, 3 and 2 for 1st to 5th with no participation Point on top, and 1 for 6th or lower', async () => {
		const sunday = await addWeeklyTournament();
		const names = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Twelfth', 'Busted'];
		const players = await Promise.all(names.map((n) => addPlayer(n, 'Player')));
		const places = ['1', '2', '3', '4', '5', '6', '12', ''];
		await post(sunday.id, '2026-12-13', players.map((p, i) => played(p.id, places[i])));

		expect(await pointsByName()).toEqual({
			First: 10,
			Second: 7,
			Third: 5,
			Fourth: 3,
			Fifth: 2,
			Sixth: 1,
			Twelfth: 1,
			Busted: 1
		});
	});

	it('splits a two-way Chop for 1st, rounding up, and counts it as a win for each', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');
		await post(sunday.id, '2026-12-13', [played(ada.id, '1'), played(alan.id, '1'), played(grace.id, '3')]);

		const board = await createCardRoom(env.DB).getSeriesLeaderboard();

		// (10 + 7) / 2 = 8.5, rounded up.
		expect(board!.rows.map((r) => [r.firstName, r.points, r.wins])).toEqual([
			['Ada', 9, 1],
			['Alan', 9, 1],
			['Grace', 5, 0]
		]);
	});

	it('splits a three-way Chop for 1st over the three places it covers', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');
		const barbara = await addPlayer('Barbara', 'Liskov');
		await post(sunday.id, '2026-12-13', [
			played(ada.id, '1'),
			played(alan.id, '1'),
			played(grace.id, '1'),
			played(barbara.id, '4')
		]);

		// (10 + 7 + 5) / 3 = 7.33, rounded up.
		expect(await pointsByName()).toEqual({ Ada: 8, Alan: 8, Grace: 8, Barbara: 3 });
	});

	it('splits a Chop below 1st, reaching into the places below 5th', async () => {
		const sunday = await addWeeklyTournament();
		const names = ['Grace', 'Ada', 'Alan', 'Barbara', 'Edsger', 'Ken', 'Linus'];
		const players = await Promise.all(names.map((n) => addPlayer(n, 'Player')));
		const places = ['1', '2', '2', '5', '5', '7', '7'];
		await post(sunday.id, '2026-12-13', players.map((p, i) => played(p.id, places[i])));

		expect(await pointsByName()).toEqual({
			Grace: 10,
			// (7 + 5) / 2.
			Ada: 6,
			Alan: 6,
			// (2 + 1) / 2 = 1.5, rounded up.
			Barbara: 2,
			Edsger: 2,
			Ken: 1,
			Linus: 1
		});
	});

	it('works out each Chop within its own Weekly Result', async () => {
		const sunday = await addWeeklyTournament();
		const monday = await addWeeklyTournament('Monday Bounty', '1');
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		await post(sunday.id, '2026-12-06', [played(ada.id, '1'), played(alan.id, '2')]);
		await post(monday.id, '2026-12-07', [played(ada.id, '2'), played(alan.id, '1')]);

		// 1st on two different Weekly Results is not a Chop: 10 + 7 each.
		expect(await pointsByName()).toEqual({ Ada: 17, Alan: 17 });
	});

	it('adds up each Player’s Points, played, cashes and wins across the Series, highest Points first', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const monday = await addWeeklyTournament('Monday Bounty', '1');
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');
		const barbara = await addPlayer('Barbara', 'Liskov');
		await post(sunday.id, '2026-12-06', [played(ada.id, '1'), played(alan.id, '2'), played(grace.id)]);
		await post(monday.id, '2026-12-07', [played(ada.id, '1'), played(alan.id, '1'), played(barbara.id, '6')]);
		await post(sunday.id, '2026-12-13', [played(alan.id, '3'), played(grace.id)]);

		const board = await room.getSeriesLeaderboard();

		expect(board).toEqual({
			series: {
				id: expect.any(Number),
				number: 1,
				current: true,
				firstDate: '2026-12-06',
				lastDate: '2026-12-13',
				label: 'Series 1 · Dec 6 – Dec 13, 2026'
			},
			rows: [
				// 7 + 9 (a Chop for 1st) + 5.
				{ rank: 1, rankLabel: '1', playerId: alan.id, firstName: 'Alan', lastName: 'Turing', points: 21, played: 3, cashes: 3, wins: 1 },
				// 10 + 9 (a Chop for 1st).
				{ rank: 2, rankLabel: '2', playerId: ada.id, firstName: 'Ada', lastName: 'Lovelace', points: 19, played: 2, cashes: 2, wins: 2 },
				{ rank: 3, rankLabel: '3', playerId: grace.id, firstName: 'Grace', lastName: 'Hopper', points: 2, played: 2, cashes: 0, wins: 0 },
				{ rank: 4, rankLabel: '4', playerId: barbara.id, firstName: 'Barbara', lastName: 'Liskov', points: 1, played: 1, cashes: 1, wins: 0 }
			]
		});
	});

	it('gives Players with equal Points a shared rank, shown as T-<rank>, and skips the ranks they fill', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const grace = await addPlayer('Grace', 'Hopper');
		const barbara = await addPlayer('Barbara', 'Liskov');
		const edsger = await addPlayer('Edsger', 'Dijkstra');
		await post(sunday.id, '2026-12-13', [
			played(ada.id, '1'),
			played(alan.id, '3'),
			played(grace.id, '3'),
			played(barbara.id),
			played(edsger.id)
		]);

		const board = await createCardRoom(env.DB).getSeriesLeaderboard();

		expect(board!.rows.map((r) => [r.rankLabel, r.firstName, r.points])).toEqual([
			['1', 'Ada', 10],
			['T-2', 'Alan', 4],
			['T-2', 'Grace', 4],
			['T-4', 'Barbara', 1],
			['T-4', 'Edsger', 1]
		]);
		expect(board!.rows.map((r) => r.rank)).toEqual([1, 2, 2, 4, 4]);
	});

	it('follows an edit and a delete, since Points are worked out when read', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const first = await post(sunday.id, '2026-12-06', [played(ada.id, '1'), played(alan.id)]);
		const second = await post(sunday.id, '2026-12-13', [played(ada.id), played(alan.id)]);

		await room.saveWeeklyResult(first, fields(sunday.id, '2026-12-06', [played(ada.id), played(alan.id, '1')]), now, ADMIN);
		expect(await pointsByName()).toEqual({ Alan: 11, Ada: 2 });

		await room.deleteWeeklyResult(second, new Date(), ADMIN);
		expect(await pointsByName()).toEqual({ Alan: 10, Ada: 1 });
	});
});

describe('the default date for a Weekly Result', () => {
	it('is the most recent day on or before today that falls on the Weekly Tournament’s day', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament('Sunday Noon', '0');
		const tuesday = await addWeeklyTournament('Tuesday Turbo', '2');
		const wednesday = await addWeeklyTournament('Wednesday Deepstack', '3');

		// Tuesday, Dec 15.
		expect(await room.defaultWeeklyResultDate(sunday.id, now)).toBe('2026-12-13');
		expect(await room.defaultWeeklyResultDate(tuesday.id, now)).toBe('2026-12-15');
		expect(await room.defaultWeeklyResultDate(wednesday.id, now)).toBe('2026-12-09');
	});

	it('goes by today in Mountain time, not UTC', async () => {
		const room = createCardRoom(env.DB);
		const wednesday = await addWeeklyTournament('Wednesday Deepstack', '3');
		/** Tuesday, Dec 15, 11:30 PM MST: Wednesday in UTC. */
		const justBeforeMidnight = new Date('2026-12-16T06:30:00Z');
		/** Wednesday, Dec 16, 12:30 AM MST. */
		const justAfterMidnight = new Date('2026-12-16T07:30:00Z');

		expect(await room.defaultWeeklyResultDate(wednesday.id, justBeforeMidnight)).toBe('2026-12-09');
		expect(await room.defaultWeeklyResultDate(wednesday.id, justAfterMidnight)).toBe('2026-12-16');
	});

	it('crosses month and year ends', async () => {
		const saturday = await addWeeklyTournament('Saturday Night', '6');
		/** Friday, Jan 1, 2027, noon MST. */
		const newYearsDay = new Date('2027-01-01T19:00:00Z');

		expect(await createCardRoom(env.DB).defaultWeeklyResultDate(saturday.id, newYearsDay)).toBe('2026-12-26');
	});

	it('is null for a Weekly Tournament that does not exist', async () => {
		expect(await createCardRoom(env.DB).defaultWeeklyResultDate(999, now)).toBeNull();
	});
});

describe('removing a Weekly Tournament that has Weekly Results', () => {
	it('retires it rather than deleting it, and the Admin list still shows it, marked Retired', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-13', [played(ada.id)]);

		expect(await room.removeWeeklyTournament(sunday.id, new Date(), ADMIN)).toEqual({
			ok: true,
			removed: 'retired',
			name: 'Sunday Noon'
		});
		expect(await room.listWeeklyTournaments()).toEqual([{ ...sunday, retired: true }]);
	});

	it('leaves it off the public listing', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const monday = await addWeeklyTournament('Monday Evening', '1');
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-13', [played(ada.id)]);

		await room.removeWeeklyTournament(sunday.id, new Date(), ADMIN);

		expect(await room.listPublicWeeklyTournaments()).toEqual([monday]);
	});

	it('leaves it out of the choices for a new Weekly Result, but keeps it for editing its own', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const monday = await addWeeklyTournament('Monday Evening', '1');
		const ada = await addPlayer('Ada', 'Lovelace');
		const sundayResult = await post(sunday.id, '2026-12-13', [played(ada.id)]);
		const mondayResult = await post(monday.id, '2026-12-14', [played(ada.id)]);

		await room.removeWeeklyTournament(sunday.id, new Date(), ADMIN);

		const retiredSunday = { ...sunday, retired: true };
		expect(await room.listWeeklyTournamentChoices(null)).toEqual([monday]);
		expect(await room.listWeeklyTournamentChoices(mondayResult)).toEqual([monday]);
		expect(await room.listWeeklyTournamentChoices(sundayResult)).toEqual([retiredSunday, monday]);
	});

	it('takes no new Weekly Results', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-06', [played(ada.id)]);
		await room.removeWeeklyTournament(sunday.id, new Date(), ADMIN);

		const result = await room.saveWeeklyResult(null, fields(sunday.id, '2026-12-13', [played(ada.id)]), now, ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: { weeklyTournamentId: 'Sunday Noon is Retired. Restore it to post Weekly Results for it.' },
			placeErrors: {}
		});
		expect((await room.listWeeklyResultsBySeries())[0].weeklyResults).toHaveLength(1);
	});

	it('keeps its Weekly Results’ Points on the Series Leaderboard', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		await post(sunday.id, '2026-12-13', [played(ada.id, '1'), played(alan.id)]);

		await room.removeWeeklyTournament(sunday.id, new Date(), ADMIN);

		const board = await room.getSeriesLeaderboard();
		expect(board!.rows.map((r) => [r.firstName, r.points, r.wins])).toEqual([
			['Ada', 10, 1],
			['Alan', 1, 0]
		]);
	});

	it('lets its Weekly Results still be edited', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const id = await post(sunday.id, '2026-12-13', [played(ada.id)]);
		await room.removeWeeklyTournament(sunday.id, new Date(), ADMIN);

		const result = await room.saveWeeklyResult(
			id,
			fields(sunday.id, '2026-12-06', [played(ada.id, '2'), played(alan.id, '1')]),
			now,
			ADMIN
		);

		expect(result).toEqual({ ok: true, id });
		const edited = await room.getWeeklyResult(id);
		expect(edited!.date).toBe('2026-12-06');
		expect(edited!.players.map((p) => [p.player.firstName, p.place])).toEqual([
			['Alan', 1],
			['Ada', 2]
		]);
	});

	it('refuses moving another Weekly Result to it', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const monday = await addWeeklyTournament('Monday Evening', '1');
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-13', [played(ada.id)]);
		const mondayResult = await post(monday.id, '2026-12-14', [played(ada.id)]);
		await room.removeWeeklyTournament(sunday.id, new Date(), ADMIN);

		const result = await room.saveWeeklyResult(mondayResult, fields(sunday.id, '2026-12-06', [played(ada.id)]), now, ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: { weeklyTournamentId: 'Sunday Noon is Retired. Restore it to post Weekly Results for it.' },
			placeErrors: {}
		});
	});
});

describe('restoring a Retired Weekly Tournament', () => {
	it('puts it back on the public listing, open to new Weekly Results, with its history kept', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-06', [played(ada.id, '1')]);
		await room.removeWeeklyTournament(sunday.id, new Date(), ADMIN);

		expect(await room.restoreWeeklyTournament(sunday.id, new Date(), ADMIN)).toEqual({ ok: true });

		expect(await room.listWeeklyTournaments()).toEqual([sunday]);
		expect(await room.listPublicWeeklyTournaments()).toEqual([sunday]);
		await post(sunday.id, '2026-12-13', [played(ada.id)]);
		const board = await room.getSeriesLeaderboard();
		expect(board!.rows.map((r) => [r.firstName, r.points, r.played])).toEqual([['Ada', 11, 2]]);
	});

	it('refuses a Weekly Tournament that is not Retired', async () => {
		const sunday = await addWeeklyTournament();

		expect(await createCardRoom(env.DB).restoreWeeklyTournament(sunday.id, new Date(), ADMIN)).toEqual({
			ok: false,
			error: 'Sunday Noon isn’t Retired.'
		});
	});

	it('refuses a Weekly Tournament that does not exist', async () => {
		expect(await createCardRoom(env.DB).restoreWeeklyTournament(999, new Date(), ADMIN)).toEqual({
			ok: false,
			error: 'Weekly Tournament not found.'
		});
	});
});
