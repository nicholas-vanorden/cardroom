import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const now = new Date('2026-12-01T18:00:00Z');

function fields(overrides: Partial<TournamentFields> = {}): TournamentFields {
	return {
		name: "Thursday Night Hold'em",
		startsAt: '2026-12-17T19:00',
		registrationDeadline: '',
		buyIn: '60',
		rebuyPrice: '40',
		rebuyChips: '20000',
		rebuyPeriod: 'Rebuys through the first 2 hours',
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

async function createDraft(overrides: Partial<TournamentFields> = {}) {
	const result = await createCardRoom(env.DB).createTournament(fields(overrides), now, ADMIN);
	if (!result.ok) throw new Error(`expected a draft, got ${JSON.stringify(result.errors)}`);
	return result.tournament;
}

describe('public schedule', () => {
	it('lists a Published Tournament but not a Draft', async () => {
		const room = createCardRoom(env.DB);
		const published = await createDraft({ name: 'Published Tournament' });
		await createDraft({ name: 'Draft Tournament' });
		await room.publishTournament(published.id, new Date(), ADMIN);

		const schedule = await room.listSchedule(now);

		expect(schedule.map((t) => t.name)).toEqual(['Published Tournament']);
	});

	it('lists only Tournaments that have not started, soonest first', async () => {
		const room = createCardRoom(env.DB);
		const created = [
			await createDraft({ name: 'Next week', startsAt: '2026-12-10T19:00' }),
			await createDraft({ name: 'Already started', startsAt: '2026-12-01T10:00' }),
			await createDraft({ name: 'Tomorrow', startsAt: '2026-12-02T19:00' })
		];
		for (const t of created) await room.publishTournament(t.id, new Date(), ADMIN);

		const schedule = await room.listSchedule(now); // now is 11:00 AM MST on Dec 1

		expect(schedule.map((t) => t.name)).toEqual(['Tomorrow', 'Next week']);
	});
});

describe('a Cancelled Tournament on the public schedule', () => {
	it('stays listed, marked as cancelled, until its start time passes', async () => {
		const room = createCardRoom(env.DB);
		const cancelled = await createDraft({ name: 'Cancelled', startsAt: '2026-12-10T19:00' });
		await room.publishTournament(cancelled.id, new Date(), ADMIN);
		await room.cancelTournament(cancelled.id, now, ADMIN);
		const atStart = new Date('2026-12-11T02:00:00Z'); // 7:00 PM MST on Dec 10

		expect((await room.listSchedule(now)).map((t) => [t.name, t.status])).toEqual([['Cancelled', 'cancelled']]);
		expect(await room.listSchedule(atStart)).toEqual([]);
		expect((await room.getPublicTournament(cancelled.id))?.status).toBe('cancelled');
	});
});

describe('Admin Tournament list', () => {
	it('lists every Tournament with its status, in start order', async () => {
		const room = createCardRoom(env.DB);
		const later = await createDraft({ name: 'Later', startsAt: '2026-12-20T19:00' });
		await createDraft({ name: 'Sooner', startsAt: '2026-12-05T19:00' });
		const cancelled = await createDraft({ name: 'Cancelled', startsAt: '2026-12-12T19:00' });
		await room.publishTournament(later.id, new Date(), ADMIN);
		await room.publishTournament(cancelled.id, new Date(), ADMIN);
		await room.cancelTournament(cancelled.id, now, ADMIN);

		const list = await room.listTournaments();

		expect(list.map((t) => [t.name, t.status])).toEqual([
			['Sooner', 'draft'],
			['Cancelled', 'cancelled'],
			['Later', 'published']
		]);
	});
});

describe('publishing', () => {
	it('publishes a Draft', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();

		expect(await room.publishTournament(draft.id, new Date(), ADMIN)).toEqual({ ok: true });
		expect((await room.getTournament(draft.id))?.status).toBe('published');
	});

	it('refuses to publish a Tournament that is not a Draft', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();
		await room.publishTournament(draft.id, new Date(), ADMIN);

		expect(await room.publishTournament(draft.id, new Date(), ADMIN)).toEqual({
			ok: false,
			error: 'Only a Draft can be published.'
		});
	});

	it('refuses to publish a Tournament that does not exist', async () => {
		expect(await createCardRoom(env.DB).publishTournament(999, new Date(), ADMIN)).toEqual({
			ok: false,
			error: 'Tournament not found.'
		});
	});
});

describe('public Tournament page', () => {
	it('shows every public detail of a Published Tournament', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft({
			name: 'Friday Deepstack',
			startsAt: '2026-12-18T18:30',
			registrationDeadline: '2026-12-18T12:00',
			buyIn: '60.50',
			rebuyPrice: '40',
			rebuyChips: '20000',
			rebuyPeriod: 'Rebuys through level 6',
			addOnPrice: '20',
			addOnChips: '10000',
			dealerAppreciationPrice: '20',
			dealerAppreciationChips: '5000',
			dealerAppreciationWithRebuys: true,
			startingChips: '25000',
			notes: 'Food at the break.',
			seatLimit: '50'
		});
		await room.publishTournament(draft.id, new Date(), ADMIN);

		const page = await room.getPublicTournament(draft.id);

		expect(page).toEqual({
			id: draft.id,
			name: 'Friday Deepstack',
			status: 'published',
			startsAt: '2026-12-19T01:30:00.000Z',
			registrationDeadline: '2026-12-18T19:00:00.000Z',
			buyInCents: 6050,
			rebuyPriceCents: 4000,
			rebuyChips: 20000,
			rebuyPeriod: 'Rebuys through level 6',
			addOnPriceCents: 2000,
			addOnChips: 10000,
			dealerAppreciationPriceCents: 2000,
			dealerAppreciationChips: 5000,
			dealerAppreciationWithRebuys: true,
			startingChips: 25000,
			notes: 'Food at the break.',
			seatLimit: 50
		});
	});

	it('shows nothing for a Draft or a Tournament that does not exist', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();

		expect(await room.getPublicTournament(draft.id)).toBeNull();
		expect(await room.getPublicTournament(draft.id + 1000)).toBeNull();
	});
});

describe('creating a Tournament', () => {
	it('reads the start time as Mountain time, standard and daylight', async () => {
		const winter = await createDraft({ startsAt: '2026-12-17T19:00' });
		const summer = await createDraft({ startsAt: '2027-07-15T19:00' });

		expect(winter.startsAt).toBe('2026-12-18T02:00:00.000Z'); // MST, UTC-7
		expect(summer.startsAt).toBe('2027-07-16T01:00:00.000Z'); // MDT, UTC-6
	});

	it('defaults the Registration Deadline to one hour before the start', async () => {
		const tournament = await createDraft({ startsAt: '2026-12-17T19:00', registrationDeadline: '' });

		expect(tournament.registrationDeadline).toBe('2026-12-18T01:00:00.000Z'); // 6:00 PM MST
	});

	it('accepts any Registration Deadline at or before the start', async () => {
		const dayBefore = await createDraft({
			startsAt: '2026-12-17T19:00',
			registrationDeadline: '2026-12-16T12:00'
		});
		const atStart = await createDraft({
			startsAt: '2026-12-17T19:00',
			registrationDeadline: '2026-12-17T19:00'
		});

		expect(dayBefore.registrationDeadline).toBe('2026-12-16T19:00:00.000Z'); // noon MST
		expect(atStart.registrationDeadline).toBe(atStart.startsAt);
	});

	it('reports every missing required field at once', async () => {
		const blank = fields({
			name: '  ',
			startsAt: '',
			buyIn: '',
			startingChips: '',
			seatLimit: ''
		});

		const result = await createCardRoom(env.DB).createTournament(blank, now, ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: {
				name: 'Enter a name.',
				startsAt: 'Enter the date and start time.',
				buyIn: 'Enter the Buy-in.',
				startingChips: 'Enter the starting chips.',
				seatLimit: 'Enter the Seat Limit.'
			}
		});
	});

	it('refuses amounts and counts that are not valid', async () => {
		const result = await createCardRoom(env.DB).createTournament(
			fields({
				startsAt: '2026-02-30T19:00',
				registrationDeadline: '',
				buyIn: 'sixty',
				rebuyPrice: '-5',
				addOnPrice: '20.555',
				addOnChips: '1.5',
				startingChips: '0',
				seatLimit: '12 players'
			}),
			now,
			ADMIN
		);

		expect(result).toEqual({
			ok: false,
			errors: {
				startsAt: 'Enter the date and start time.',
				buyIn: 'Enter a dollar amount, like 60 or 60.50.',
				rebuyPrice: 'Enter a dollar amount, like 60 or 60.50.',
				addOnPrice: 'Enter a dollar amount, like 60 or 60.50.',
				addOnChips: 'Enter a whole number greater than zero.',
				startingChips: 'Enter a whole number greater than zero.',
				seatLimit: 'Enter a whole number greater than zero.'
			}
		});
	});

	it('refuses a Registration Deadline that is not a date and time', async () => {
		const result = await createCardRoom(env.DB).createTournament(
			fields({ registrationDeadline: 'tomorrow' }),
			now,
			ADMIN
		);

		expect(result).toEqual({
			ok: false,
			errors: { registrationDeadline: 'Enter a date and time, or leave blank for one hour before the start.' }
		});
	});

	it('refuses an Add-on price without its chips, and chips without a price', async () => {
		const room = createCardRoom(env.DB);

		const priceOnly = await room.createTournament(fields({ addOnPrice: '20', addOnChips: '' }), now, ADMIN);
		const chipsOnly = await room.createTournament(fields({ addOnPrice: '', addOnChips: '10000' }), now, ADMIN);

		expect(priceOnly).toEqual({ ok: false, errors: { addOnChips: 'Enter the Add-on chips too.' } });
		expect(chipsOnly).toEqual({ ok: false, errors: { addOnPrice: 'Enter the Add-on price too.' } });
	});

	it('refuses a Rebuy price without its chips, and chips without a price', async () => {
		const room = createCardRoom(env.DB);

		const priceOnly = await room.createTournament(fields({ rebuyPrice: '40', rebuyChips: '' }), now, ADMIN);
		const chipsOnly = await room.createTournament(fields({ rebuyPrice: '', rebuyChips: '20000' }), now, ADMIN);

		expect(priceOnly).toEqual({ ok: false, errors: { rebuyChips: 'Enter the Rebuy chips too.' } });
		expect(chipsOnly).toEqual({ ok: false, errors: { rebuyPrice: 'Enter the Rebuy price too.' } });
	});

	it('offers Dealer Appreciation at its price for its chips, with the Buy-in and optionally with Rebuys', async () => {
		const buyInOnly = await createDraft({ dealerAppreciationPrice: '20', dealerAppreciationChips: '5000' });
		const withRebuys = await createDraft({
			dealerAppreciationPrice: '$20',
			dealerAppreciationChips: '5,000',
			dealerAppreciationWithRebuys: true
		});

		expect(buyInOnly).toMatchObject({
			dealerAppreciationPriceCents: 2000,
			dealerAppreciationChips: 5000,
			dealerAppreciationWithRebuys: false
		});
		expect(withRebuys).toMatchObject({
			dealerAppreciationPriceCents: 2000,
			dealerAppreciationChips: 5000,
			dealerAppreciationWithRebuys: true
		});
	});

	it('treats blank Dealer Appreciation fields as not offered', async () => {
		const tournament = await createDraft({ dealerAppreciationPrice: '', dealerAppreciationChips: '' });

		expect(tournament).toMatchObject({
			dealerAppreciationPriceCents: null,
			dealerAppreciationChips: null,
			dealerAppreciationWithRebuys: false
		});
	});

	it('refuses a Dealer Appreciation price without its chips, and chips without a price', async () => {
		const room = createCardRoom(env.DB);

		const priceOnly = await room.createTournament(fields({ dealerAppreciationPrice: '20' }), now, ADMIN);
		const chipsOnly = await room.createTournament(fields({ dealerAppreciationChips: '5000' }), now, ADMIN);

		expect(priceOnly).toEqual({
			ok: false,
			errors: { dealerAppreciationChips: 'Enter the Dealer Appreciation chips too.' }
		});
		expect(chipsOnly).toEqual({
			ok: false,
			errors: { dealerAppreciationPrice: 'Enter the Dealer Appreciation price too.' }
		});
	});

	it('refuses a Dealer Appreciation price or chips that are not a dollar amount or a whole number', async () => {
		const result = await createCardRoom(env.DB).createTournament(
			fields({ dealerAppreciationPrice: 'twenty', dealerAppreciationChips: '0' }),
			now,
			ADMIN
		);

		expect(result).toEqual({
			ok: false,
			errors: {
				dealerAppreciationPrice: 'Enter a dollar amount, like 60 or 60.50.',
				dealerAppreciationChips: 'Enter a whole number greater than zero.'
			}
		});
	});

	it('refuses Dealer Appreciation with Rebuys unless both Dealer Appreciation and Rebuys are offered', async () => {
		const room = createCardRoom(env.DB);

		const noDealerAppreciation = await room.createTournament(fields({ dealerAppreciationWithRebuys: true }), now, ADMIN);
		const noRebuys = await room.createTournament(
			fields({
				rebuyPrice: '',
				rebuyChips: '',
				dealerAppreciationPrice: '20',
				dealerAppreciationChips: '5000',
				dealerAppreciationWithRebuys: true
			}),
			now,
			ADMIN
		);

		expect(noDealerAppreciation).toEqual({
			ok: false,
			errors: { dealerAppreciationWithRebuys: 'Enter the Dealer Appreciation price and chips to offer it with Rebuys.' }
		});
		expect(noRebuys).toEqual({
			ok: false,
			errors: { dealerAppreciationWithRebuys: "Rebuys aren't offered, so Dealer Appreciation can't be offered with them." }
		});
	});

	it('keeps the Rebuy chips separate from the starting chips', async () => {
		const tournament = await createDraft({ startingChips: '25000', rebuyPrice: '40', rebuyChips: '20000' });

		expect(tournament).toMatchObject({ startingChips: 25000, rebuyPriceCents: 4000, rebuyChips: 20000 });
	});

	it('treats blank Rebuy and Add-on fields as not offered', async () => {
		const tournament = await createDraft({
			rebuyPrice: '',
			rebuyChips: '',
			rebuyPeriod: '',
			addOnPrice: '',
			addOnChips: ''
		});

		expect(tournament).toMatchObject({
			rebuyPriceCents: null,
			rebuyChips: null,
			rebuyPeriod: null,
			addOnPriceCents: null,
			addOnChips: null
		});
	});

	it('keeps the Admin-only settings', async () => {
		const tournament = await createDraft({ showRegistrantNames: true, countsTowardLeaderboard: false });

		expect(tournament).toMatchObject({
			status: 'draft',
			showRegistrantNames: true,
			countsTowardLeaderboard: false
		});
	});

	it('refuses a Registration Deadline after the start', async () => {
		const result = await createCardRoom(env.DB).createTournament(
			fields({ startsAt: '2026-12-17T19:00', registrationDeadline: '2026-12-17T19:30' }),
			now,
			ADMIN
		);

		expect(result).toEqual({
			ok: false,
			errors: { registrationDeadline: 'Registration must close at or before the start time.' }
		});
	});
});
