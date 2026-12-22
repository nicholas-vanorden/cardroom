import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type WeeklyResultPlayerFields } from './index.ts';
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

/** Posts a Weekly Result that should be accepted, and returns its ID. */
async function post(weeklyTournamentId: number, date: string, players: WeeklyResultPlayerFields[]) {
	const result = await createCardRoom(env.DB).saveWeeklyResult(
		null,
		{ weeklyTournamentId: String(weeklyTournamentId), date, players },
		now,
		ADMIN
	);
	if (!result.ok) throw new Error(`expected a Weekly Result, got ${JSON.stringify(result)}`);
	return result.id;
}

/** Each Series' number and its Weekly Result IDs, as the Admin list shows them. */
async function seriesMembership() {
	const list = await createCardRoom(env.DB).listWeeklyResultsBySeries();
	return list.map((g) => [g.series.number, g.weeklyResults.map((r) => r.id)]);
}

describe('ending the current Series', () => {
	it('means the next Weekly Result posted, even for an earlier date, starts Series 2', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const monday = await addWeeklyTournament('Monday Bounty', '1');
		const ada = await addPlayer('Ada', 'Lovelace');
		const first = await post(sunday.id, '2026-12-13', [played(ada.id, '1')]);

		expect(await room.endCurrentSeries(now, ADMIN)).toEqual({ ok: true });
		const earlier = await post(monday.id, '2026-12-07', [played(ada.id)]);
		const later = await post(monday.id, '2026-12-14', [played(ada.id)]);

		expect(await seriesMembership()).toEqual([
			[2, [later, earlier]],
			[1, [first]]
		]);
	});

	it('is refused when no Series is current: before any Weekly Result, and once it has ended', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');

		const beforeAny = await room.endCurrentSeries(now, ADMIN);
		const first = await post(sunday.id, '2026-12-13', [played(ada.id)]);
		await room.endCurrentSeries(now, ADMIN);
		const again = await room.endCurrentSeries(now, ADMIN);

		expect(beforeAny).toEqual({ ok: false, error: 'No Series is current.' });
		expect(again).toEqual({ ok: false, error: 'No Series is current.' });
		expect(await seriesMembership()).toEqual([[1, [first]]]);
	});
});

describe('reopening a Series', () => {
	it('makes the most recent Series current again, so the next Weekly Result joins it', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const first = await post(sunday.id, '2026-12-06', [played(ada.id)]);
		await room.endCurrentSeries(now, ADMIN);
		const [series1] = await room.listSeries();

		expect(await room.reopenSeries(series1.id, new Date(), ADMIN)).toEqual({ ok: true });
		const second = await post(sunday.id, '2026-12-13', [played(ada.id)]);

		expect(await seriesMembership()).toEqual([[1, [second, first]]]);
	});

	it('is refused once a newer Series exists, whether it is current or has ended too', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const first = await post(sunday.id, '2026-12-06', [played(ada.id)]);
		await room.endCurrentSeries(now, ADMIN);
		const second = await post(sunday.id, '2026-12-13', [played(ada.id)]);
		const series1 = (await room.listSeries()).find((s) => s.number === 1)!;

		const whileCurrent = await room.reopenSeries(series1.id, new Date(), ADMIN);
		await room.endCurrentSeries(now, ADMIN);
		const afterEnded = await room.reopenSeries(series1.id, new Date(), ADMIN);

		const refusal = {
			ok: false,
			error: 'Series 1 can’t be reopened because Series 2 came after it.'
		};
		expect(whileCurrent).toEqual(refusal);
		expect(afterEnded).toEqual(refusal);
		expect((await room.listSeries()).map((s) => [s.number, s.current])).toEqual([
			[2, false],
			[1, false]
		]);
		expect(await seriesMembership()).toEqual([
			[2, [second]],
			[1, [first]]
		]);
	});

	it('is refused for a Series that is already current, or does not exist', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-13', [played(ada.id)]);
		const [series1] = await room.listSeries();

		expect(await room.reopenSeries(series1.id, new Date(), ADMIN)).toEqual({
			ok: false,
			error: 'Series 1 is already current.'
		});
		expect(await room.reopenSeries(999, new Date(), ADMIN)).toEqual({
			ok: false,
			error: 'Series not found.'
		});
	});
});

describe('a Weekly Result in an ended Series', () => {
	it('can still be edited, and stays in its Series whether or not another Series is current', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		const old = await post(sunday.id, '2026-12-06', [played(ada.id)]);
		await room.endCurrentSeries(now, ADMIN);

		const whileNoneCurrent = await room.saveWeeklyResult(
			old,
			{
				weeklyTournamentId: String(sunday.id),
				date: '2026-12-06',
				players: [played(ada.id, '1')]
			},
			now,
			ADMIN
		);
		const newer = await post(sunday.id, '2026-12-13', [played(alan.id)]);
		const whileNewerCurrent = await room.saveWeeklyResult(
			old,
			{
				weeklyTournamentId: String(sunday.id),
				date: '2026-11-29',
				players: [played(ada.id, '1'), played(alan.id, '2')]
			},
			now,
			ADMIN
		);

		expect(whileNoneCurrent).toEqual({ ok: true, id: old });
		expect(whileNewerCurrent).toEqual({ ok: true, id: old });
		expect((await room.getWeeklyResult(old))!.seriesNumber).toBe(1);
		expect(await seriesMembership()).toEqual([
			[2, [newer]],
			[1, [old]]
		]);
		const board = await room.getSeriesLeaderboard(1);
		expect(board!.rows.map((r) => [r.firstName, r.points])).toEqual([
			['Ada', 11],
			['Alan', 8]
		]);
	});
});

describe('the Series Leaderboard shown by default', () => {
	/** The number and current flag of the Series the leaderboard shows by default. */
	async function defaultSeries() {
		const board = await createCardRoom(env.DB).getSeriesLeaderboard();
		return board && [board.series.number, board.series.current];
	}

	it('is none before any Weekly Result is posted', async () => {
		expect(await defaultSeries()).toBeNull();
	});

	it('is the current Series, even when ended Series came before it', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-11-29', [played(ada.id)]);
		await room.endCurrentSeries(now, ADMIN);
		await post(sunday.id, '2026-12-06', [played(ada.id)]);
		await room.endCurrentSeries(now, ADMIN);
		await post(sunday.id, '2026-12-13', [played(ada.id)]);

		expect(await defaultSeries()).toEqual([3, true]);
	});

	it('is the most recent Series, marked final, when no Series is current', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-06', [played(ada.id)]);
		await room.endCurrentSeries(now, ADMIN);
		await post(sunday.id, '2026-12-13', [played(ada.id)]);
		await room.endCurrentSeries(now, ADMIN);

		expect(await defaultSeries()).toEqual([2, false]);
	});
});

describe('the Series Leaderboard of a chosen Series', () => {
	it('counts only that Series’ Weekly Results', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const alan = await addPlayer('Alan', 'Turing');
		await post(sunday.id, '2026-12-06', [played(ada.id, '1'), played(alan.id)]);
		await room.endCurrentSeries(now, ADMIN);
		await post(sunday.id, '2026-12-13', [played(alan.id, '1')]);

		const series1 = await room.getSeriesLeaderboard(1);
		const series2 = await room.getSeriesLeaderboard(2);

		expect(series1!.rows.map((r) => [r.firstName, r.points])).toEqual([
			['Ada', 11],
			['Alan', 1]
		]);
		expect(series2!.rows.map((r) => [r.firstName, r.points])).toEqual([['Alan', 11]]);
		expect([series1!.series.current, series2!.series.current]).toEqual([false, true]);
	});

	it('is null for a Series that does not exist', async () => {
		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		await post(sunday.id, '2026-12-13', [played(ada.id)]);

		expect(await createCardRoom(env.DB).getSeriesLeaderboard(2)).toBeNull();
	});
});

describe('listing Series', () => {
	it('labels each by number and the dates of its first and last Weekly Results, newest first', async () => {
		const room = createCardRoom(env.DB);
		const sunday = await addWeeklyTournament();
		const monday = await addWeeklyTournament('Monday Bounty', '1');
		const ada = await addPlayer('Ada', 'Lovelace');
		// Series 1 crosses a year end, and its Weekly Results are posted out of date order.
		await post(sunday.id, '2026-01-11', [played(ada.id)]);
		await post(sunday.id, '2025-12-28', [played(ada.id)]);
		await room.endCurrentSeries(now, ADMIN);
		await post(sunday.id, '2026-01-18', [played(ada.id)]);
		await post(monday.id, '2026-03-30', [played(ada.id)]);
		await post(sunday.id, '2026-02-01', [played(ada.id)]);
		await room.endCurrentSeries(now, ADMIN);
		await post(sunday.id, '2026-12-13', [played(ada.id)]);

		expect(await room.listSeries()).toEqual([
			{
				id: expect.any(Number),
				number: 3,
				current: true,
				firstDate: '2026-12-13',
				lastDate: '2026-12-13',
				label: 'Series 3 · Dec 13, 2026'
			},
			{
				id: expect.any(Number),
				number: 2,
				current: false,
				firstDate: '2026-01-18',
				lastDate: '2026-03-30',
				label: 'Series 2 · Jan 18 – Mar 30, 2026'
			},
			{
				id: expect.any(Number),
				number: 1,
				current: false,
				firstDate: '2025-12-28',
				lastDate: '2026-01-11',
				label: 'Series 1 · Dec 28, 2025 – Jan 11, 2026'
			}
		]);
	});

	it('follows edits to dates, and is empty before any Weekly Result', async () => {
		const room = createCardRoom(env.DB);
		expect(await room.listSeries()).toEqual([]);

		const sunday = await addWeeklyTournament();
		const ada = await addPlayer('Ada', 'Lovelace');
		const id = await post(sunday.id, '2026-12-13', [played(ada.id)]);
		await post(sunday.id, '2026-12-06', [played(ada.id)]);
		await room.saveWeeklyResult(
			id,
			{
				weeklyTournamentId: String(sunday.id),
				date: '2026-11-29',
				players: [played(ada.id)]
			},
			now,
			ADMIN
		);

		expect((await room.listSeries()).map((s) => s.label)).toEqual(['Series 1 · Nov 29 – Dec 6, 2026']);
		expect((await room.getSeriesLeaderboard())!.series.label).toBe('Series 1 · Nov 29 – Dec 6, 2026');
	});
});
