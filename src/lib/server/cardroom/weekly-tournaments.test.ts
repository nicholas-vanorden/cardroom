import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type WeeklyTournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

function fields(overrides: Partial<WeeklyTournamentFields> = {}): WeeklyTournamentFields {
	return {
		name: 'Sunday Noon',
		dayOfWeek: '0',
		startTime: '12:00',
		note: '',
		...overrides
	};
}

async function addWeeklyTournament(overrides: Partial<WeeklyTournamentFields> = {}) {
	const result = await createCardRoom(env.DB).addWeeklyTournament(fields(overrides), new Date(), ADMIN);
	if (!result.ok) throw new Error(`expected a Weekly Tournament, got ${JSON.stringify(result)}`);
	return result.weeklyTournament;
}

describe('adding a Weekly Tournament', () => {
	it('adds a Weekly Tournament that the Admin list shows', async () => {
		const added = await addWeeklyTournament({
			name: 'Monday Bounty',
			dayOfWeek: '1',
			startTime: '17:00',
			note: '  $5 bounties.  '
		});

		const list = await createCardRoom(env.DB).listWeeklyTournaments();

		expect(list).toEqual([
			{ id: added.id, name: 'Monday Bounty', dayOfWeek: 1, startTime: '17:00', note: '$5 bounties.', retired: false }
		]);
	});

	it('reports every missing required field at once', async () => {
		const room = createCardRoom(env.DB);

		const result = await room.addWeeklyTournament(fields({ name: '  ', dayOfWeek: '', startTime: '' }), new Date(), ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: {
				name: 'Enter a name.',
				dayOfWeek: 'Choose a day of the week.',
				startTime: 'Enter the start time.'
			}
		});
		expect(await room.listWeeklyTournaments()).toEqual([]);
	});

	it('refuses a day or start time that is not valid', async () => {
		const room = createCardRoom(env.DB);

		const badDay = await room.addWeeklyTournament(fields({ dayOfWeek: '7' }), new Date(), ADMIN);
		const badTimes = await Promise.all(
			['24:00', '12:60', 'noon', '9:00', '12:00:00'].map((startTime) =>
				room.addWeeklyTournament(fields({ startTime }), new Date(), ADMIN)
			)
		);

		expect(badDay).toEqual({ ok: false, errors: { dayOfWeek: 'Choose a day of the week.' } });
		for (const result of badTimes) {
			expect(result).toEqual({
				ok: false,
				errors: { startTime: 'Enter a time, like 12:00 or 17:30.' }
			});
		}
	});

	it('leaves the note blank when none is given', async () => {
		const added = await addWeeklyTournament({ note: '   ' });

		expect(added.note).toBe('');
	});
});

describe('editing a Weekly Tournament', () => {
	it('changes all four fields', async () => {
		const room = createCardRoom(env.DB);
		const added = await addWeeklyTournament();

		const result = await room.editWeeklyTournament(
			added.id,
			fields({ name: 'Saturday Deepstack', dayOfWeek: '6', startTime: '18:30', note: 'Deeper stacks.' }),
			new Date(),
			ADMIN
		);

		const expected = {
			id: added.id,
			name: 'Saturday Deepstack',
			dayOfWeek: 6,
			startTime: '18:30',
			note: 'Deeper stacks.',
			retired: false
		};
		expect(result).toEqual({ ok: true, weeklyTournament: expected });
		expect(await room.getWeeklyTournament(added.id)).toEqual(expected);
	});

	it('refuses the same fields that adding refuses, and keeps what was there', async () => {
		const room = createCardRoom(env.DB);
		const added = await addWeeklyTournament();

		const result = await room.editWeeklyTournament(added.id, fields({ name: '', startTime: '25:00' }), new Date(), ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: { name: 'Enter a name.', startTime: 'Enter a time, like 12:00 or 17:30.' }
		});
		expect(await room.getWeeklyTournament(added.id)).toEqual(added);
	});

	it('refuses to edit a Weekly Tournament that does not exist', async () => {
		const result = await createCardRoom(env.DB).editWeeklyTournament(999, fields(), new Date(), ADMIN);

		expect(result).toEqual({ ok: false, error: 'Weekly Tournament not found.' });
	});
});

describe('removing a Weekly Tournament that has no Weekly Results', () => {
	it('deletes it from the Admin list and the public listing', async () => {
		const room = createCardRoom(env.DB);
		const doomed = await addWeeklyTournament({ name: 'Doomed' });
		await addWeeklyTournament({ name: 'Kept' });

		expect(await room.removeWeeklyTournament(doomed.id, new Date(), ADMIN)).toEqual({ ok: true, removed: 'deleted', name: 'Doomed' });

		expect((await room.listWeeklyTournaments()).map((w) => w.name)).toEqual(['Kept']);
		expect((await room.listPublicWeeklyTournaments()).map((w) => w.name)).toEqual(['Kept']);
		expect(await room.getWeeklyTournament(doomed.id)).toBeNull();
	});

	it('refuses to remove a Weekly Tournament that does not exist', async () => {
		expect(await createCardRoom(env.DB).removeWeeklyTournament(999, new Date(), ADMIN)).toEqual({
			ok: false,
			error: 'Weekly Tournament not found.'
		});
	});
});

describe('public Weekly Tournaments listing', () => {
	it('lists every Weekly Tournament in day-of-week order, Sunday first, then by start time', async () => {
		await addWeeklyTournament({ name: 'Saturday Night', dayOfWeek: '6', startTime: '19:00' });
		await addWeeklyTournament({ name: 'Monday Evening', dayOfWeek: '1', startTime: '17:00' });
		await addWeeklyTournament({ name: 'Sunday Evening', dayOfWeek: '0', startTime: '18:00' });
		await addWeeklyTournament({ name: 'Sunday Morning', dayOfWeek: '0', startTime: '09:30' });

		const listing = await createCardRoom(env.DB).listPublicWeeklyTournaments();

		expect(listing.map((w) => w.name)).toEqual([
			'Sunday Morning',
			'Sunday Evening',
			'Monday Evening',
			'Saturday Night'
		]);
	});

	it('shows each Weekly Tournament’s name, day, start time and note', async () => {
		const added = await addWeeklyTournament({
			name: 'Sunday Noon',
			dayOfWeek: '0',
			startTime: '12:00',
			note: 'Doors open at 11:30.'
		});

		expect(await createCardRoom(env.DB).listPublicWeeklyTournaments()).toEqual([
			{ id: added.id, name: 'Sunday Noon', dayOfWeek: 0, startTime: '12:00', note: 'Doors open at 11:30.', retired: false }
		]);
	});
});

describe('Admin Weekly Tournament list', () => {
	it('lists Weekly Tournaments in the same day-of-week order as the public page', async () => {
		await addWeeklyTournament({ name: 'Monday', dayOfWeek: '1', startTime: '17:00' });
		await addWeeklyTournament({ name: 'Sunday', dayOfWeek: '0', startTime: '12:00' });

		const list = await createCardRoom(env.DB).listWeeklyTournaments();

		expect(list.map((w) => w.name)).toEqual(['Sunday', 'Monday']);
	});
});

describe('Tournament schedule', () => {
	it('never shows Weekly Tournaments', async () => {
		await addWeeklyTournament();

		const room = createCardRoom(env.DB);
		expect(await room.listSchedule(new Date('2026-12-01T18:00:00Z'))).toEqual([]);
		expect(await room.listTournaments()).toEqual([]);
	});
});
