import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type RegistrationFields, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const created = new Date('2026-12-01T18:00:00Z');
/** 11:00 AM MST on Dec 10, well before the Registration Deadline. */
const beforeDeadline = new Date('2026-12-10T18:00:00Z');
/** 1:00 PM MST on Dec 17: after the Registration Deadline (noon), before the start (7:00 PM). */
const afterDeadline = new Date('2026-12-17T20:00:00Z');

function tournamentFields(overrides: Partial<TournamentFields> = {}): TournamentFields {
	return {
		name: "Thursday Night Hold'em",
		// 7:00 PM MST on Dec 17, with registration closing at noon that day.
		startsAt: '2026-12-17T19:00',
		registrationDeadline: '2026-12-17T12:00',
		buyIn: '60',
		rebuyPrice: '40',
		rebuyChips: '15000',
		rebuyPeriod: 'Rebuys through the first 2 hours',
		addOnPrice: '20',
		addOnChips: '10000',
		dealerAppreciationPrice: '',
		dealerAppreciationChips: '',
		dealerAppreciationWithRebuys: false,
		startingChips: '20000',
		notes: 'Food at the break.',
		seatLimit: '40',
		showRegistrantNames: false,
		countsTowardLeaderboard: true,
		...overrides
	};
}

async function createDraft(overrides: Partial<TournamentFields> = {}) {
	const result = await createCardRoom(env.DB).createTournament(tournamentFields(overrides), created, ADMIN);
	if (!result.ok) throw new Error(`expected a draft, got ${JSON.stringify(result.errors)}`);
	return result.tournament;
}

async function createPublished(overrides: Partial<TournamentFields> = {}) {
	const draft = await createDraft(overrides);
	await createCardRoom(env.DB).publishTournament(draft.id, new Date(), ADMIN);
	return draft;
}

function player(firstName: string): RegistrationFields {
	return { firstName, lastName: 'Player', email: `${firstName.toLowerCase()}@example.com`, phone: '' };
}

/** Registers a Player online and returns the cancel token from their confirmation email. */
async function register(tournamentId: number, firstName: string) {
	const room = createCardRoom(env.DB);
	await room.register(tournamentId, player(firstName), beforeDeadline);
	const email = `${firstName.toLowerCase()}@example.com`;
	const confirmation = (await room.listUnsentEmails()).findLast(
		(e) => e.kind === 'confirmation' && e.recipient === email
	);
	if (confirmation?.kind !== 'confirmation') throw new Error(`no confirmation for ${email}`);
	return confirmation.data.cancelPath.replace('/cancel/', '');
}

async function unsentEmails(kind: string) {
	const emails = await createCardRoom(env.DB).listUnsentEmails();
	return emails.filter((e) => e.kind === kind);
}

async function statuses(tournamentId: number) {
	const registrations = await createCardRoom(env.DB).listRegistrations(tournamentId);
	return registrations.map((r) => [r.player.firstName, r.status]);
}

describe('editing a Tournament', () => {
	it('changes every field of a Draft', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();

		const result = await room.updateTournament(
			draft.id,
			{
				name: 'Friday Deepstack',
				startsAt: '2026-12-18T18:30',
				registrationDeadline: '2026-12-18T17:00',
				buyIn: '80',
				rebuyPrice: '50',
				rebuyChips: '25000',
				rebuyPeriod: 'Rebuys through level 6',
				addOnPrice: '',
				addOnChips: '',
				dealerAppreciationPrice: '25',
				dealerAppreciationChips: '7500',
				dealerAppreciationWithRebuys: true,
				startingChips: '30000',
				notes: 'Deepstack.',
				seatLimit: '50',
				showRegistrantNames: true,
				countsTowardLeaderboard: false
			},
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ ok: true });
		expect(await room.getTournament(draft.id)).toEqual({
			id: draft.id,
			name: 'Friday Deepstack',
			status: 'draft',
			startsAt: '2026-12-19T01:30:00.000Z',
			registrationDeadline: '2026-12-19T00:00:00.000Z',
			buyInCents: 8000,
			rebuyPriceCents: 5000,
			rebuyChips: 25000,
			rebuyPeriod: 'Rebuys through level 6',
			addOnPriceCents: null,
			addOnChips: null,
			dealerAppreciationPriceCents: 2500,
			dealerAppreciationChips: 7500,
			dealerAppreciationWithRebuys: true,
			startingChips: 30000,
			notes: 'Deepstack.',
			seatLimit: 50,
			showRegistrantNames: true,
			countsTowardLeaderboard: false
		});
	});

	it('changes a Published Tournament, which stays Published', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		const result = await room.updateTournament(tournament.id, tournamentFields({ notes: 'No food.' }), beforeDeadline, ADMIN);

		expect(result).toEqual({ ok: true });
		expect(await room.getTournament(tournament.id)).toMatchObject({ status: 'published', notes: 'No food.' });
	});

	it('still requires the Registration Deadline to be at or before the start, and changes nothing otherwise', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		const result = await room.updateTournament(
			tournament.id,
			tournamentFields({ name: 'Renamed', startsAt: '2026-12-17T19:00', registrationDeadline: '2026-12-17T19:30' }),
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({
			ok: false,
			errors: { registrationDeadline: 'Registration must close at or before the start time.' }
		});
		expect((await room.getTournament(tournament.id))?.name).toBe("Thursday Night Hold'em");
	});

	it('refuses a Rebuy price without its chips, as when creating', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		const result = await room.updateTournament(
			tournament.id,
			tournamentFields({ rebuyPrice: '50', rebuyChips: '' }),
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ ok: false, errors: { rebuyChips: 'Enter the Rebuy chips too.' } });
		expect(await room.getTournament(tournament.id)).toMatchObject({ rebuyPriceCents: 4000, rebuyChips: 15000 });
	});

	it('refuses to edit a Cancelled Tournament', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.cancelTournament(tournament.id, beforeDeadline, ADMIN);

		const result = await room.updateTournament(tournament.id, tournamentFields({ name: 'Renamed' }), beforeDeadline, ADMIN);

		expect(result).toEqual({ ok: false, error: "A Cancelled Tournament can't be edited." });
		expect((await room.getTournament(tournament.id))?.name).toBe("Thursday Night Hold'em");
	});

	it('refuses to edit a Tournament that does not exist', async () => {
		const result = await createCardRoom(env.DB).updateTournament(999, tournamentFields(), beforeDeadline, ADMIN);

		expect(result).toEqual({ ok: false, error: 'Tournament not found.' });
	});
});

describe('"tournament changed" emails', () => {
	it('are queued for every confirmed and waitlisted Player when the start time changes', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		const adaToken = await register(tournament.id, 'Ada'); // confirmed
		const alanToken = await register(tournament.id, 'Alan'); // waitlisted
		const graceToken = await register(tournament.id, 'Grace'); // waitlisted, then cancels
		await room.cancelByToken(graceToken, beforeDeadline);

		await room.updateTournament(
			tournament.id,
			tournamentFields({ name: 'Thursday Deepstack', startsAt: '2026-12-17T19:30' }),
			beforeDeadline,
			ADMIN
		);

		const common = {
			tournamentId: tournament.id,
			tournamentName: 'Thursday Deepstack',
			startsAt: '2026-12-18T02:30:00.000Z', // 7:30 PM MST
			previousStartsAt: '2026-12-18T02:00:00.000Z', // 7:00 PM MST
			buyInCents: 6000,
			previousBuyInCents: 6000,
			lastName: 'Player'
		};
		expect(
			(await unsentEmails('tournament changed')).map((e) => ({
				recipient: e.recipient,
				createdAt: e.createdAt,
				data: e.data
			}))
		).toEqual([
			{
				recipient: 'ada@example.com',
				createdAt: beforeDeadline.toISOString(),
				data: { ...common, firstName: 'Ada', cancelPath: `/cancel/${adaToken}` }
			},
			{
				recipient: 'alan@example.com',
				createdAt: beforeDeadline.toISOString(),
				data: { ...common, firstName: 'Alan', cancelPath: `/cancel/${alanToken}` }
			}
		]);
	});

	it('are queued when the date or the Buy-in changes', async () => {
		const room = createCardRoom(env.DB);
		const moved = await createPublished({ name: 'Moved' });
		const repriced = await createPublished({ name: 'Repriced' });
		await register(moved.id, 'Ada');
		await register(repriced.id, 'Alan');

		await room.updateTournament(
			moved.id,
			tournamentFields({ name: 'Moved', startsAt: '2026-12-18T19:00', registrationDeadline: '2026-12-18T12:00' }),
			beforeDeadline,
			ADMIN
		);
		await room.updateTournament(repriced.id, tournamentFields({ name: 'Repriced', buyIn: '80' }), beforeDeadline, ADMIN);

		const emails = await unsentEmails('tournament changed');
		expect(emails.map((e) => [e.recipient, e.data])).toEqual([
			[
				'ada@example.com',
				expect.objectContaining({
					startsAt: '2026-12-19T02:00:00.000Z',
					previousStartsAt: '2026-12-18T02:00:00.000Z',
					buyInCents: 6000,
					previousBuyInCents: 6000
				})
			],
			[
				'alan@example.com',
				expect.objectContaining({
					startsAt: '2026-12-18T02:00:00.000Z',
					previousStartsAt: '2026-12-18T02:00:00.000Z',
					buyInCents: 8000,
					previousBuyInCents: 6000
				})
			]
		]);
	});

	it('are not queued for any other edit', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await register(tournament.id, 'Ada');

		await room.updateTournament(
			tournament.id,
			tournamentFields({
				name: 'Renamed',
				registrationDeadline: '2026-12-17T18:00',
				rebuyPrice: '',
				rebuyChips: '',
				notes: 'Changed notes.',
				seatLimit: '30',
				showRegistrantNames: true
			}),
			beforeDeadline,
			ADMIN
		);

		expect(await unsentEmails('tournament changed')).toEqual([]);
	});

	it('are not queued when a Draft changes', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();

		await room.updateTournament(draft.id, tournamentFields({ startsAt: '2026-12-17T20:00', buyIn: '80' }), beforeDeadline, ADMIN);

		expect(await unsentEmails('tournament changed')).toEqual([]);
	});
});

describe('changing the Seat Limit of a Published Tournament', () => {
	it('raised before the Registration Deadline, moves waitlisted Registrations up in order to fill the new seats', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await register(tournament.id, 'Ada'); // confirmed
		const alanToken = await register(tournament.id, 'Alan'); // waitlisted 1st
		const graceToken = await register(tournament.id, 'Grace'); // waitlisted 2nd
		await register(tournament.id, 'Linus'); // waitlisted 3rd

		await room.updateTournament(tournament.id, tournamentFields({ seatLimit: '3' }), beforeDeadline, ADMIN);

		expect(await statuses(tournament.id)).toEqual([
			['Ada', 'confirmed'],
			['Alan', 'confirmed'],
			['Grace', 'confirmed'],
			['Linus', 'waitlisted']
		]);
		expect((await unsentEmails('promoted')).map((e) => [e.recipient, e.createdAt, e.data])).toEqual([
			[
				'alan@example.com',
				beforeDeadline.toISOString(),
				{
					tournamentId: tournament.id,
					tournamentName: "Thursday Night Hold'em",
					startsAt: '2026-12-18T02:00:00.000Z',
					firstName: 'Alan',
					lastName: 'Player',
					cancelPath: `/cancel/${alanToken}`
				}
			],
			[
				'grace@example.com',
				beforeDeadline.toISOString(),
				expect.objectContaining({ firstName: 'Grace', cancelPath: `/cancel/${graceToken}` })
			]
		]);
	});

	it('raised past the Waitlist, confirms everyone on it', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await register(tournament.id, 'Ada');
		await register(tournament.id, 'Alan');

		await room.updateTournament(tournament.id, tournamentFields({ seatLimit: '10' }), beforeDeadline, ADMIN);

		expect(await statuses(tournament.id)).toEqual([
			['Ada', 'confirmed'],
			['Alan', 'confirmed']
		]);
		expect(await room.getSeats(tournament.id)).toEqual({ registered: 2, seatsLeft: 8, waitlisted: 0 });
	});

	it('raised after the Registration Deadline, moves no one up', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await register(tournament.id, 'Ada');
		await register(tournament.id, 'Alan');

		await room.updateTournament(tournament.id, tournamentFields({ seatLimit: '3' }), afterDeadline, ADMIN);

		expect(await statuses(tournament.id)).toEqual([
			['Ada', 'confirmed'],
			['Alan', 'waitlisted']
		]);
		expect(await unsentEmails('promoted')).toEqual([]);
	});

	it('lowered below the confirmed count, removes no one', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '2' });
		await register(tournament.id, 'Ada');
		await register(tournament.id, 'Alan');
		await register(tournament.id, 'Grace'); // waitlisted

		const result = await room.updateTournament(tournament.id, tournamentFields({ seatLimit: '1' }), beforeDeadline, ADMIN);

		expect(result).toEqual({ ok: true });
		expect(await statuses(tournament.id)).toEqual([
			['Ada', 'confirmed'],
			['Alan', 'confirmed'],
			['Grace', 'waitlisted']
		]);
		expect(await room.getSeats(tournament.id)).toEqual({ registered: 2, seatsLeft: 0, waitlisted: 1 });
		expect(await unsentEmails('promoted')).toEqual([]);
	});
});
