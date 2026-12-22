import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type RegistrationFields, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const created = new Date('2026-12-01T18:00:00Z');
/** 11:00 AM MST on Dec 10, well before the Registration Deadline. */
const beforeDeadline = new Date('2026-12-10T18:00:00Z');
/** 12:30 PM MST on Dec 17: after the Registration Deadline, before the start. */
const afterDeadline = new Date('2026-12-17T19:30:00Z');
/** 9:00 PM MST on Dec 17: two hours after the start. */
const afterStart = new Date('2026-12-18T04:00:00Z');

function tournamentFields(overrides: Partial<TournamentFields> = {}): TournamentFields {
	return {
		name: "Thursday Night Hold'em",
		// 7:00 PM MST on Dec 17, with registration closing at noon that day.
		startsAt: '2026-12-17T19:00',
		registrationDeadline: '2026-12-17T12:00',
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

async function createDraft(overrides: Partial<TournamentFields> = {}) {
	const result = await createCardRoom(env.DB).createTournament(tournamentFields(overrides), created, ADMIN);
	if (!result.ok) throw new Error(`expected a draft, got ${JSON.stringify(result.errors)}`);
	return result.tournament;
}

async function createPublished(overrides: Partial<TournamentFields> = {}) {
	const tournament = await createDraft(overrides);
	await createCardRoom(env.DB).publishTournament(tournament.id, new Date(), ADMIN);
	return tournament;
}

/** A phone-in as an Admin enters it: a name, and no email or phone unless given. */
function phoneIn(firstName: string, overrides: Partial<RegistrationFields> = {}): RegistrationFields {
	return { firstName, lastName: 'Caller', email: '', phone: '', ...overrides };
}

function online(email: string): RegistrationFields {
	return { firstName: email.split('@')[0], lastName: 'Player', email, phone: '' };
}

/** Who is confirmed and who is waitlisted, in order, by first name. */
async function lineup(tournamentId: number) {
	const registrations = await createCardRoom(env.DB).listRegistrations(tournamentId);
	return registrations.map((r) => `${r.status}: ${r.player.firstName}`);
}

async function unsentEmails() {
	const emails = await createCardRoom(env.DB).listUnsentEmails();
	return emails.map((e) => `${e.kind}: ${e.recipient}`);
}

describe('an Admin adding a Registration for a phone-in', () => {
	it('confirms a new Player with just a name while seats are left, and emails no one', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		const result = await room.addRegistration(
			tournament.id,
			phoneIn('Ada'),
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'confirmed' });
		const [registration] = await room.listRegistrations(tournament.id);
		expect(registration).toMatchObject({
			status: 'confirmed',
			player: { firstName: 'Ada', lastName: 'Caller', email: null, phone: null }
		});
		expect(await unsentEmails()).toEqual([]);
	});
});

describe('the Seat Limit', () => {
	it('puts an Admin-added Registration on the Waitlist by default when the Tournament is full', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);
		await room.register(tournament.id, online('waiting@example.com'), beforeDeadline);

		const result = await room.addRegistration(
			tournament.id,
			phoneIn('Ada'),
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'waitlisted', waitlistPosition: 2 });
		expect(await lineup(tournament.id)).toEqual(['confirmed: seated', 'waitlisted: waiting', 'waitlisted: Ada']);
	});

	it('lets the Admin confirm one beyond the Seat Limit, ahead of the Waitlist', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);
		await room.register(tournament.id, online('waiting@example.com'), beforeDeadline);

		const result = await room.addRegistration(tournament.id, phoneIn('Ada'), { overSeatLimit: true }, beforeDeadline, ADMIN);

		expect(result).toEqual({ outcome: 'confirmed' });
		expect(await lineup(tournament.id)).toEqual(['confirmed: seated', 'confirmed: Ada', 'waitlisted: waiting']);
		expect(await room.getSeats(tournament.id)).toEqual({ registered: 2, seatsLeft: 0, waitlisted: 1 });
	});
});

describe('matching a Player by email', () => {
	it('uses the Player who already has the email, updates their name and phone, and sends a confirmation', async () => {
		const room = createCardRoom(env.DB);
		const earlier = await createPublished({ name: 'Earlier Game' });
		const tournament = await createPublished();
		await room.register(earlier.id, online('ada@example.com'), beforeDeadline);

		const result = await room.addRegistration(
			tournament.id,
			phoneIn('Ada', { lastName: 'Lovelace', email: ' ADA@example.com ', phone: '406-555-0100' }),
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'confirmed' });
		const [registration] = await room.listRegistrations(tournament.id);
		const [earlierRegistration] = await room.listRegistrations(earlier.id);
		expect(registration.player).toEqual(earlierRegistration.player);
		expect(registration.player).toMatchObject({
			firstName: 'Ada',
			lastName: 'Lovelace',
			email: 'ada@example.com',
			phone: '406-555-0100'
		});
		expect(await unsentEmails()).toEqual(['confirmation: ada@example.com', 'confirmation: ada@example.com']);
	});

	it('keeps the Player\'s saved phone when the Admin leaves it blank', async () => {
		const room = createCardRoom(env.DB);
		const earlier = await createPublished({ name: 'Earlier Game' });
		const tournament = await createPublished();
		await room.register(earlier.id, { ...online('ada@example.com'), phone: '406-555-0100' }, beforeDeadline);

		await room.addRegistration(
			tournament.id,
			phoneIn('Ada', { email: 'ada@example.com' }),
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		const [registration] = await room.listRegistrations(tournament.id);
		expect(registration.player.phone).toBe('406-555-0100');
	});

	it('tells the Admin a Player is already registered, and adds nothing', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);
		await room.register(tournament.id, online('ada@example.com'), beforeDeadline);

		const result = await room.addRegistration(
			tournament.id,
			phoneIn('Ada', { email: 'ada@example.com' }),
			{ overSeatLimit: true },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'already registered', status: 'waitlisted', waitlistPosition: 1 });
		expect(await lineup(tournament.id)).toEqual(['confirmed: seated', 'waitlisted: Ada']);
		expect(await unsentEmails()).toEqual(['confirmation: seated@example.com', 'confirmation: ada@example.com']);
	});

	it('refuses a missing name or a malformed email', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		const result = await room.addRegistration(
			tournament.id,
			{ firstName: ' ', lastName: '', email: 'not-an-email', phone: '' },
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({
			outcome: 'invalid',
			errors: {
				firstName: 'Enter a first name.',
				lastName: 'Enter a last name.',
				email: 'Enter a valid email address, or leave it blank.'
			}
		});
		expect(await lineup(tournament.id)).toEqual([]);
		expect(await room.listPlayers('')).toEqual([]);
	});
});

describe('the name rule for a Player entered by hand', () => {
	const nameTaken =
		"There's already a Player named Nick Smith. Add a last name or initial, or pick them from the search.";

	it('refuses a new Player whose name another Player has, ignoring case and spaces, and adds nothing', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const added = await room.addPlayer({ firstName: 'Nick', lastName: 'Smith', email: '' }, created, ADMIN);
		if (!added.ok) throw new Error('expected a Player');

		const result = await room.addRegistration(
			tournament.id,
			phoneIn(' nick', { lastName: 'SMITH  ' }),
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({
			outcome: 'invalid',
			errors: { lastName: nameTaken },
			clashes: { lastName: added.player }
		});
		expect(await lineup(tournament.id)).toEqual([]);
		expect(await room.listPlayers('')).toHaveLength(1);
	});

	it('refuses renaming the Player an email belongs to into another Player\'s name', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const nick = await room.addPlayer({ firstName: 'Nick', lastName: 'Smith', email: '' }, created, ADMIN);
		if (!nick.ok) throw new Error('expected a Player');
		await room.addPlayer({ firstName: 'Nick', lastName: 'S', email: 'nick@example.com' }, created, ADMIN);

		const result = await room.addRegistration(
			tournament.id,
			phoneIn('Nick', { lastName: 'Smith', email: 'nick@example.com' }),
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'invalid', errors: { lastName: nameTaken }, clashes: { lastName: nick.player } });
		expect((await room.searchPlayers('nick@example.com'))[0].lastName).toBe('S');
	});

	it('lets an email\'s Player keep their own name', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.addPlayer({ firstName: 'Nick', lastName: 'Smith', email: 'nick@example.com' }, created, ADMIN);

		const result = await room.addRegistration(
			tournament.id,
			phoneIn('nick', { lastName: 'smith', email: 'nick@example.com' }),
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'confirmed' });
	});

	it('lets an email\'s Player keep a name they already share through online registration', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.addPlayer({ firstName: 'Nick', lastName: 'Smith', email: '' }, created, ADMIN);
		await room.register(
			tournament.id,
			{ firstName: 'Nick', lastName: 'Smith', email: 'nick@example.com', phone: '' },
			beforeDeadline
		);
		const later = await createPublished({ name: 'Later Game' });

		const result = await room.addRegistration(
			later.id,
			phoneIn('Nick', { lastName: 'Smith', email: 'nick@example.com' }),
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'confirmed' });
	});

	it('allows the same first name with another last name or initial', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.addPlayer({ firstName: 'Nick', lastName: 'Smith', email: '' }, created, ADMIN);

		const result = await room.addRegistration(
			tournament.id,
			phoneIn('Nick', { lastName: 'S' }),
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'confirmed' });
	});
});

describe('picking an existing Player', () => {
	it('registers that Player, without changing their details', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const added = await room.addPlayer({ firstName: 'Grace', lastName: 'Hopper', email: '' }, created, ADMIN);
		if (!added.ok) throw new Error('expected a Player');

		const result = await room.addRegistration(
			tournament.id,
			{ playerId: added.player.id },
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'confirmed' });
		expect((await room.listRegistrations(tournament.id)).map((r) => r.player)).toEqual([added.player]);
	});

	it('sends a confirmation when the picked Player has an email', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const added = await room.addPlayer({ firstName: 'Grace', lastName: 'Hopper', email: 'grace@example.com' }, created, ADMIN);
		if (!added.ok) throw new Error('expected a Player');

		await room.addRegistration(tournament.id, { playerId: added.player.id }, { overSeatLimit: false }, beforeDeadline, ADMIN);

		expect(await unsentEmails()).toEqual(['confirmation: grace@example.com']);
	});

	it('says so when the Player no longer exists', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		const result = await room.addRegistration(tournament.id, { playerId: 9999 }, { overSeatLimit: false }, beforeDeadline, ADMIN);

		expect(result).toEqual({ outcome: 'player not found' });
		expect(await lineup(tournament.id)).toEqual([]);
	});
});

describe('when an Admin can add Registrations', () => {
	it('after the Registration Deadline, and even after the start, while the Tournament is Published', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		expect(await room.addRegistration(tournament.id, phoneIn('Late'), { overSeatLimit: false }, afterDeadline, ADMIN)).toEqual({
			outcome: 'confirmed'
		});
		expect(await room.addRegistration(tournament.id, phoneIn('Door'), { overSeatLimit: false }, afterStart, ADMIN)).toEqual({
			outcome: 'confirmed'
		});
		expect(await lineup(tournament.id)).toEqual(['confirmed: Late', 'confirmed: Door']);
	});

	it('not for a Draft, a Cancelled Tournament or one that does not exist', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();
		const cancelled = await createPublished();
		await room.cancelTournament(cancelled.id, beforeDeadline, ADMIN);

		for (const id of [draft.id, cancelled.id, 9999]) {
			expect(await room.addRegistration(id, phoneIn('Ada'), { overSeatLimit: false }, beforeDeadline, ADMIN)).toEqual({
				outcome: 'closed'
			});
		}
		expect(await lineup(draft.id)).toEqual([]);
		expect(await lineup(cancelled.id)).toEqual([]);
		expect(await room.listPlayers('')).toEqual([]);
	});
});

/** The ID of a Tournament's active Registration for the Player with this first name. */
async function registrationOf(tournamentId: number, firstName: string) {
	const registrations = await createCardRoom(env.DB).listRegistrations(tournamentId);
	const registration = registrations.find((r) => r.player.firstName === firstName);
	if (!registration) throw new Error(`no Registration for ${firstName}`);
	return registration.id;
}

describe('an Admin removing a Registration', () => {
	it('before the Registration Deadline moves the oldest waitlisted Registration up, emails them, and says who moved up', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '2' });
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);
		await room.register(tournament.id, online('other@example.com'), beforeDeadline);
		await room.register(tournament.id, online('first@example.com'), beforeDeadline);
		await room.register(tournament.id, online('second@example.com'), beforeDeadline);

		const result = await room.removeRegistration(
			tournament.id,
			await registrationOf(tournament.id, 'seated'),
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({
			outcome: 'removed',
			promoted: [expect.objectContaining({ firstName: 'first', email: 'first@example.com' })]
		});
		expect(await lineup(tournament.id)).toEqual(['confirmed: other', 'confirmed: first', 'waitlisted: second']);
		expect((await unsentEmails()).filter((e) => e.startsWith('promoted'))).toEqual(['promoted: first@example.com']);
	});

	it('moves up a phone-in without an email too, so the Admin is told to call them', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);
		await room.addRegistration(
			tournament.id,
			phoneIn('Ada', { phone: '406-555-0100' }),
			{ overSeatLimit: false },
			beforeDeadline,
			ADMIN
		);

		const result = await room.removeRegistration(
			tournament.id,
			await registrationOf(tournament.id, 'seated'),
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({
			outcome: 'removed',
			promoted: [expect.objectContaining({ firstName: 'Ada', email: null, phone: '406-555-0100' })]
		});
		expect(await lineup(tournament.id)).toEqual(['confirmed: Ada']);
		expect((await unsentEmails()).filter((e) => e.startsWith('promoted'))).toEqual([]);
	});

	it('after the Registration Deadline moves no one up', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);
		await room.register(tournament.id, online('waiting@example.com'), beforeDeadline);

		const result = await room.removeRegistration(
			tournament.id,
			await registrationOf(tournament.id, 'seated'),
			afterDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'removed', promoted: [] });
		expect(await lineup(tournament.id)).toEqual(['waitlisted: waiting']);
		expect((await unsentEmails()).filter((e) => e.startsWith('promoted'))).toEqual([]);
	});

	it('works after the start time, when a Player could no longer cancel', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);

		const result = await room.removeRegistration(
			tournament.id,
			await registrationOf(tournament.id, 'seated'),
			afterStart,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'removed', promoted: [] });
		expect(await lineup(tournament.id)).toEqual([]);
	});

	it('of a waitlisted Registration moves no one up', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);
		await room.register(tournament.id, online('first@example.com'), beforeDeadline);
		await room.register(tournament.id, online('second@example.com'), beforeDeadline);

		const result = await room.removeRegistration(
			tournament.id,
			await registrationOf(tournament.id, 'first'),
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'removed', promoted: [] });
		expect(await lineup(tournament.id)).toEqual(['confirmed: seated', 'waitlisted: second']);
	});

	it('twice says it is already removed', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);
		const id = await registrationOf(tournament.id, 'seated');
		await room.removeRegistration(tournament.id, id, beforeDeadline, ADMIN);

		expect(await room.removeRegistration(tournament.id, id, beforeDeadline, ADMIN)).toEqual({ outcome: 'already cancelled' });
	});

	it('is not found for an unknown Registration or one in another Tournament', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const other = await createPublished();
		await room.register(other.id, online('seated@example.com'), beforeDeadline);
		const id = await registrationOf(other.id, 'seated');

		expect(await room.removeRegistration(tournament.id, id, beforeDeadline, ADMIN)).toEqual({ outcome: 'not found' });
		expect(await room.removeRegistration(tournament.id, 9999, beforeDeadline, ADMIN)).toEqual({ outcome: 'not found' });
		expect(await lineup(other.id)).toEqual(['confirmed: seated']);
	});

	it('changes nothing in a Cancelled Tournament, whose Registrations are void', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);
		await room.register(tournament.id, online('waiting@example.com'), beforeDeadline);
		await room.cancelTournament(tournament.id, beforeDeadline, ADMIN);

		const result = await room.removeRegistration(
			tournament.id,
			await registrationOf(tournament.id, 'seated'),
			beforeDeadline,
			ADMIN
		);

		expect(result).toEqual({ outcome: 'tournament cancelled' });
		expect(await lineup(tournament.id)).toEqual(['confirmed: seated', 'waitlisted: waiting']);
	});
});

describe('moving up after an Admin confirmed beyond the Seat Limit', () => {
	it('never fills past the Seat Limit, whether a Player cancels or an Admin removes', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '2' });
		await room.register(tournament.id, online('one@example.com'), beforeDeadline);
		await room.register(tournament.id, online('two@example.com'), beforeDeadline);
		await room.register(tournament.id, online('waiting@example.com'), beforeDeadline);
		await room.addRegistration(tournament.id, phoneIn('Extra'), { overSeatLimit: true }, beforeDeadline, ADMIN);
		const cancelLink = (await room.listUnsentEmails()).find((e) => e.recipient === 'one@example.com');
		if (cancelLink?.kind !== 'confirmation') throw new Error('no confirmation');

		// Three confirmed in two seats: a cancellation leaves two, so no one moves up.
		expect(await room.cancelByToken(cancelLink.data.cancelPath.replace('/cancel/', ''), beforeDeadline)).toEqual({
			outcome: 'cancelled'
		});
		expect(await lineup(tournament.id)).toEqual(['confirmed: two', 'confirmed: Extra', 'waitlisted: waiting']);

		// Two confirmed in two seats: a removal leaves one, so one moves up.
		const result = await room.removeRegistration(tournament.id, await registrationOf(tournament.id, 'Extra'), beforeDeadline, ADMIN);

		expect(result).toEqual({ outcome: 'removed', promoted: [expect.objectContaining({ firstName: 'waiting' })] });
		expect(await lineup(tournament.id)).toEqual(['confirmed: two', 'confirmed: waiting']);
	});

	it('moves no one up when a removal still leaves the Tournament over its Seat Limit', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, online('seated@example.com'), beforeDeadline);
		await room.register(tournament.id, online('waiting@example.com'), beforeDeadline);
		await room.addRegistration(tournament.id, phoneIn('Extra'), { overSeatLimit: true }, beforeDeadline, ADMIN);
		await room.addRegistration(tournament.id, phoneIn('Another'), { overSeatLimit: true }, beforeDeadline, ADMIN);

		const result = await room.removeRegistration(tournament.id, await registrationOf(tournament.id, 'seated'), beforeDeadline, ADMIN);

		expect(result).toEqual({ outcome: 'removed', promoted: [] });
		expect(await lineup(tournament.id)).toEqual(['confirmed: Extra', 'confirmed: Another', 'waitlisted: waiting']);
		expect((await unsentEmails()).filter((e) => e.startsWith('promoted'))).toEqual([]);
	});
});
