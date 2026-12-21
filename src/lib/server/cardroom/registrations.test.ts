import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type RegistrationFields, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const created = new Date('2026-12-01T18:00:00Z');
/** 11:00 AM MST on Dec 10, well before the default Registration Deadline. */
const beforeDeadline = new Date('2026-12-10T18:00:00Z');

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

function player(overrides: Partial<RegistrationFields> = {}): RegistrationFields {
	return {
		firstName: 'Ada',
		lastName: 'Lovelace',
		email: 'ada@example.com',
		phone: '',
		...overrides
	};
}

/** The unsent confirmation emails, oldest first. */
async function unsentConfirmations() {
	const emails = await createCardRoom(env.DB).listUnsentEmails();
	return emails.flatMap((e) => (e.kind === 'confirmation' ? [e] : []));
}

describe('registering online', () => {
	it('confirms a Registration while seats remain', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '2' });

		const result = await room.register(tournament.id, player(), beforeDeadline);

		expect(result).toEqual({ outcome: 'confirmed' });
		expect(await room.getSeats(tournament.id)).toEqual({ registered: 1, seatsLeft: 1, waitlisted: 0 });
	});

	it('waitlists Registrations once the Seat Limit is reached, telling each their position', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, player({ email: 'first@example.com' }), beforeDeadline);

		const second = await room.register(tournament.id, player({ email: 'second@example.com' }), beforeDeadline);
		const third = await room.register(tournament.id, player({ email: 'third@example.com' }), beforeDeadline);

		expect(second).toEqual({ outcome: 'waitlisted', waitlistPosition: 1 });
		expect(third).toEqual({ outcome: 'waitlisted', waitlistPosition: 2 });
		expect(await room.getSeats(tournament.id)).toEqual({ registered: 1, seatsLeft: 0, waitlisted: 2 });
	});
});

describe('confirmation email', () => {
	it('queues a confirmation for a confirmed Registration, with its cancel link', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ name: 'Friday Deepstack', startsAt: '2026-12-18T18:30' });

		await room.register(
			tournament.id,
			player({ firstName: 'Ada', lastName: 'Lovelace', email: 'Ada@Example.com' }),
			beforeDeadline
		);

		expect(await room.listUnsentEmails()).toEqual([
			{
				id: expect.any(Number),
				recipient: 'ada@example.com',
				kind: 'confirmation',
				createdAt: beforeDeadline.toISOString(),
				attempts: 0,
				lastError: null,
				data: {
					tournamentId: tournament.id,
					tournamentName: 'Friday Deepstack',
					startsAt: '2026-12-19T01:30:00.000Z',
					firstName: 'Ada',
					lastName: 'Lovelace',
					status: 'confirmed',
					waitlistPosition: null,
					cancelPath: expect.stringMatching(/^\/cancel\/[A-Za-z0-9_-]{43}$/)
				}
			}
		]);
	});

	it('tells a waitlisted Player their Waitlist position', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, player({ email: 'seated@example.com' }), beforeDeadline);

		await room.register(tournament.id, player({ email: 'waiting@example.com' }), beforeDeadline);

		const emails = await unsentConfirmations();
		expect(emails.map((e) => [e.recipient, e.kind, e.data.status, e.data.waitlistPosition])).toEqual([
			['seated@example.com', 'confirmation', 'confirmed', null],
			['waiting@example.com', 'confirmation', 'waitlisted', 1]
		]);
	});

	it('gives every Registration its own cancel link', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.register(tournament.id, player({ email: 'one@example.com' }), beforeDeadline);
		await room.register(tournament.id, player({ email: 'two@example.com' }), beforeDeadline);

		const [one, two] = await unsentConfirmations();

		expect(one.data.cancelPath).not.toBe(two.data.cancelPath);
	});

	it('queues nothing when registration is closed', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();

		await room.register(draft.id, player(), beforeDeadline);

		expect(await room.listUnsentEmails()).toEqual([]);
	});
});

describe('registering again with the same email', () => {
	const minutesLater = (minutes: number) => new Date(beforeDeadline.getTime() + minutes * 60_000);

	it('creates nothing new and says already registered', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.register(tournament.id, player({ email: 'ada@example.com', phone: '' }), beforeDeadline);

		const again = await room.register(
			tournament.id,
			player({ email: ' ADA@example.com', phone: '406-555-0100' }),
			minutesLater(1)
		);

		expect(again).toEqual({ outcome: 'already registered', status: 'confirmed', waitlistPosition: null });
		const registrations = await room.listRegistrations(tournament.id);
		expect(registrations).toHaveLength(1);
		expect(registrations[0].player.phone).toBe('406-555-0100');
		expect(await room.getSeats(tournament.id)).toEqual({ registered: 1, seatsLeft: 39, waitlisted: 0 });
	});

	it('tells a waitlisted Player their current Waitlist position', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, player({ email: 'seated@example.com' }), beforeDeadline);
		await room.register(tournament.id, player({ email: 'waiting@example.com' }), beforeDeadline);

		const again = await room.register(tournament.id, player({ email: 'waiting@example.com' }), minutesLater(1));

		expect(again).toEqual({ outcome: 'already registered', status: 'waitlisted', waitlistPosition: 1 });
	});

	it('resends the confirmation email at most once every 10 minutes', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const register = (minutes: number) =>
			room.register(tournament.id, player({ email: 'ada@example.com' }), minutesLater(minutes));
		const queuedTimes = async () => (await room.listUnsentEmails()).map((e) => e.createdAt);

		await register(0);
		await register(5);
		await register(9);
		expect(await queuedTimes()).toEqual([minutesLater(0).toISOString()]);

		await register(10);
		await register(15);
		await register(20);
		expect(await queuedTimes()).toEqual([
			minutesLater(0).toISOString(),
			minutesLater(10).toISOString(),
			minutesLater(20).toISOString()
		]);
	});
});

describe('matching Players by email', () => {
	it('reuses the Player with the same email, updating their name and phone', async () => {
		const room = createCardRoom(env.DB);
		const first = await createPublished({ name: 'First' });
		const second = await createPublished({ name: 'Second' });
		await room.register(
			first.id,
			player({ firstName: 'Ada', lastName: 'Lovelace', email: '  Ada@Example.COM ', phone: '' }),
			beforeDeadline
		);

		await room.register(
			second.id,
			player({ firstName: 'Augusta', lastName: 'King', email: 'ada@example.com', phone: '406-555-0100' }),
			beforeDeadline
		);

		const [inFirst] = await room.listRegistrations(first.id);
		const [inSecond] = await room.listRegistrations(second.id);
		expect(inSecond.player).toEqual(inFirst.player);
		expect(inFirst.player).toEqual({
			id: expect.any(Number),
			firstName: 'Augusta',
			lastName: 'King',
			email: 'ada@example.com',
			phone: '406-555-0100'
		});
	});

	it('keeps the Player\'s saved phone when a later Registration leaves it blank', async () => {
		const room = createCardRoom(env.DB);
		const first = await createPublished({ name: 'First' });
		const second = await createPublished({ name: 'Second' });
		await room.register(first.id, player({ email: 'ada@example.com', phone: '406-555-0100' }), beforeDeadline);

		await room.register(second.id, player({ email: 'ada@example.com', phone: '' }), beforeDeadline);

		const [inSecond] = await room.listRegistrations(second.id);
		expect(inSecond.player.phone).toBe('406-555-0100');
	});

	it('creates a separate Player for a different email', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.register(tournament.id, player({ email: 'one@example.com' }), beforeDeadline);
		await room.register(tournament.id, player({ email: 'two@example.com' }), beforeDeadline);

		const registrations = await room.listRegistrations(tournament.id);

		expect(registrations.map((r) => r.player.email)).toEqual(['one@example.com', 'two@example.com']);
		expect(registrations[0].player.id).not.toBe(registrations[1].player.id);
	});
});

describe('what the Player enters', () => {
	it('requires first name, last name and email, and registers nothing without them', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		const result = await room.register(
			tournament.id,
			{ firstName: ' ', lastName: '', email: '', phone: '' },
			beforeDeadline
		);

		expect(result).toEqual({
			outcome: 'invalid',
			errors: {
				firstName: 'Enter your first name.',
				lastName: 'Enter your last name.',
				email: 'Enter your email address.'
			}
		});
		expect(await room.listRegistrations(tournament.id)).toEqual([]);
		expect(await room.listUnsentEmails()).toEqual([]);
	});

	it('refuses an email address that is not one', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		const result = await room.register(tournament.id, player({ email: 'ada at example' }), beforeDeadline);

		expect(result).toEqual({ outcome: 'invalid', errors: { email: 'Enter a valid email address.' } });
	});

	it('keeps names and phone trimmed, and treats a blank phone as none', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		await room.register(
			tournament.id,
			player({ firstName: ' Ada ', lastName: ' Lovelace ', phone: '   ' }),
			beforeDeadline
		);

		const [registration] = await room.listRegistrations(tournament.id);
		expect(registration.player).toMatchObject({ firstName: 'Ada', lastName: 'Lovelace', phone: null });
	});
});

describe('registration closed', () => {
	it('is open until the Registration Deadline and closed from that moment on', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({
			startsAt: '2026-12-17T19:00',
			registrationDeadline: '2026-12-17T12:00'
		});
		const oneMinuteBefore = new Date('2026-12-17T18:59:00Z'); // 11:59 AM MST
		const atDeadline = new Date('2026-12-17T19:00:00Z'); // noon MST

		const onTime = await room.register(tournament.id, player({ email: 'early@example.com' }), oneMinuteBefore);
		const late = await room.register(tournament.id, player({ email: 'late@example.com' }), atDeadline);

		expect(onTime).toEqual({ outcome: 'confirmed' });
		expect(late).toEqual({ outcome: 'closed' });
		expect(await room.getSeats(tournament.id)).toEqual({ registered: 1, seatsLeft: 39, waitlisted: 0 });
	});

	it('is closed for a Draft', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();

		expect(await room.register(draft.id, player(), beforeDeadline)).toEqual({ outcome: 'closed' });
		expect(await room.getSeats(draft.id)).toEqual({ registered: 0, seatsLeft: 40, waitlisted: 0 });
	});

	it('tells the Tournament page whether online Registration is open', async () => {
		const room = createCardRoom(env.DB);
		const published = await createPublished({ registrationDeadline: '2026-12-17T12:00' });
		const draft = await createDraft();

		expect(await room.isRegistrationOpen(published.id, beforeDeadline)).toBe(true);
		expect(await room.isRegistrationOpen(published.id, new Date('2026-12-17T19:00:00Z'))).toBe(false);
		expect(await room.isRegistrationOpen(draft.id, beforeDeadline)).toBe(false);
	});

	it('is closed for a Tournament that does not exist', async () => {
		const room = createCardRoom(env.DB);

		expect(await room.register(999, player(), beforeDeadline)).toEqual({ outcome: 'closed' });
	});
});

describe('registering online with a name another Player has', () => {
	it('is never refused, and creates a separate Player for the new email', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.addPlayer({ firstName: 'Ada', lastName: 'Lovelace', email: '' }, created, ADMIN);

		const result = await room.register(tournament.id, player({ firstName: ' ADA ', lastName: 'lovelace' }), beforeDeadline);

		expect(result).toEqual({ outcome: 'confirmed' });
		expect(await room.listPlayers('lovelace')).toHaveLength(2);
	});

	it('is not refused when it renames the Player an email belongs to', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.addPlayer({ firstName: 'Ada', lastName: 'Lovelace', email: '' }, created, ADMIN);
		await room.addPlayer({ firstName: 'Ada', lastName: 'L', email: 'ada@example.com' }, created, ADMIN);

		const result = await room.register(tournament.id, player(), beforeDeadline);

		expect(result).toEqual({ outcome: 'confirmed' });
		expect((await room.searchPlayers('ada@example.com'))[0].lastName).toBe('Lovelace');
	});
});

describe('whether any Tournament is taking online Registrations', () => {
	/** Noon MST on Dec 17, the Registration Deadline used below. */
	const atDeadline = new Date('2026-12-17T19:00:00Z');

	it('is true for a Published Tournament before its Registration Deadline', async () => {
		const room = createCardRoom(env.DB);
		await createPublished({ registrationDeadline: '2026-12-17T12:00' });

		expect(await room.hasOpenRegistration(beforeDeadline)).toBe(true);
	});

	it('is false from the Registration Deadline on', async () => {
		const room = createCardRoom(env.DB);
		await createPublished({ registrationDeadline: '2026-12-17T12:00' });

		expect(await room.hasOpenRegistration(atDeadline)).toBe(false);
	});

	it('is false for a Draft', async () => {
		const room = createCardRoom(env.DB);
		await createDraft();

		expect(await room.hasOpenRegistration(beforeDeadline)).toBe(false);
	});

	it('is false for a Cancelled Tournament', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.cancelTournament(tournament.id, beforeDeadline, ADMIN);

		expect(await room.hasOpenRegistration(beforeDeadline)).toBe(false);
	});

	it('is false when there are no Tournaments', async () => {
		const room = createCardRoom(env.DB);

		expect(await room.hasOpenRegistration(beforeDeadline)).toBe(false);
	});

	it('is true when any one of several Tournaments is open', async () => {
		const room = createCardRoom(env.DB);
		await createDraft();
		await createPublished({ startsAt: '2026-12-03T19:00' });
		await createPublished({ registrationDeadline: '2026-12-17T12:00' });

		expect(await room.hasOpenRegistration(beforeDeadline)).toBe(true);
	});
});

/** The Player Log entries, newest first. */
async function playerLog() {
	return (await createCardRoom(env.DB).listLog({ kind: 'player', limit: 50 })).entries;
}

/** Adds a Player straight into the database, as an Admin's earlier add would have. */
async function insertPlayer(firstName: string, lastName: string, email: string | null = null) {
	const row = await env.DB.prepare(
		`INSERT INTO players (first_name, last_name, email, created_at) VALUES (?, ?, ?, ?) RETURNING id`
	)
		.bind(firstName, lastName, email, created.toISOString())
		.first<{ id: number }>();
	return row!.id;
}

/** The ID of the Player with this email. */
async function playerIdOf(email: string) {
	const row = await env.DB.prepare(`SELECT id FROM players WHERE email = ?`).bind(email).first<{ id: number }>();
	return row!.id;
}

describe('the Log of online registrations', () => {
	const minutesLater = (minutes: number) => new Date(beforeDeadline.getTime() + minutes * 60_000);

	it('records a confirmed Registration, naming the Player and the Tournament', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		await room.register(tournament.id, player({ firstName: ' Ada ', lastName: 'Lovelace ' }), beforeDeadline);

		expect(await playerLog()).toEqual([
			{
				id: expect.any(Number),
				at: beforeDeadline.toISOString(),
				kind: 'player',
				level: 'info',
				actor: 'Ada Lovelace',
				message: "Registered for Thursday Night Hold'em: confirmed.",
				tournamentId: tournament.id,
				playerId: await playerIdOf('ada@example.com'),
				relatedPlayerId: null
			}
		]);
	});

	it('records a waitlisted Registration with its Waitlist position', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, player({ firstName: 'Seated', email: 'seated@example.com' }), beforeDeadline);

		await room.register(tournament.id, player({ firstName: 'Waiting', email: 'waiting@example.com' }), beforeDeadline);

		const [latest] = await playerLog();
		expect(latest).toMatchObject({
			actor: 'Waiting Lovelace',
			message: "Registered for Thursday Night Hold'em: waitlisted at position 1.",
			playerId: await playerIdOf('waiting@example.com')
		});
	});

	it('records a repeat registration, saying whether it resent the confirmation email', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await room.register(tournament.id, player({ firstName: 'Seated', email: 'seated@example.com' }), minutesLater(0));
		await room.register(tournament.id, player({ firstName: 'Waiting', email: 'waiting@example.com' }), minutesLater(0));

		await room.register(tournament.id, player({ firstName: 'Seated', email: 'seated@example.com' }), minutesLater(5));
		await room.register(tournament.id, player({ firstName: 'Seated', email: 'seated@example.com' }), minutesLater(10));
		await room.register(tournament.id, player({ firstName: 'Waiting', email: 'waiting@example.com' }), minutesLater(11));

		const entries = await playerLog();
		expect(entries.slice(0, 3).map((e) => [e.at, e.message, e.playerId])).toEqual([
			[
				minutesLater(11).toISOString(),
				"Registered again for Thursday Night Hold'em, already waitlisted: resent the confirmation email.",
				await playerIdOf('waiting@example.com')
			],
			[
				minutesLater(10).toISOString(),
				"Registered again for Thursday Night Hold'em, already confirmed: resent the confirmation email.",
				await playerIdOf('seated@example.com')
			],
			[
				minutesLater(5).toISOString(),
				"Registered again for Thursday Night Hold'em, already confirmed: the confirmation email went out in the last 10 minutes, so it wasn't resent.",
				await playerIdOf('seated@example.com')
			]
		]);
		expect(entries).toHaveLength(5);
	});

	it('records nothing when registration is closed or the form is incomplete', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();
		const tournament = await createPublished();

		await room.register(draft.id, player(), beforeDeadline);
		await room.register(tournament.id, player({ lastName: ' ' }), beforeDeadline);

		expect(await playerLog()).toEqual([]);
	});

	it('never copies the email address or the cancel token', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await insertPlayer('Ada', 'Lovelace');

		await room.register(tournament.id, player({ email: 'ada@example.com' }), minutesLater(0));
		await room.register(tournament.id, player({ email: 'ada@example.com' }), minutesLater(10));

		const [confirmation] = await unsentConfirmations();
		const token = confirmation.data.cancelPath.replace('/cancel/', '');
		const logged = JSON.stringify(await playerLog());
		expect(logged).not.toContain('ada@example.com');
		expect(logged).not.toContain(token);
	});
});

describe('the possible-duplicate warning', () => {
	it('is written when online registration creates a Player with another Player\'s name', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const other = await insertPlayer('Ada', 'Lovelace');

		await room.register(tournament.id, player({ firstName: ' ADA ', lastName: 'lovelace' }), beforeDeadline);

		const warnings = (await room.listLog({ minLevel: 'warning', limit: 50 })).entries;
		expect(warnings).toEqual([
			{
				id: expect.any(Number),
				at: beforeDeadline.toISOString(),
				kind: 'player',
				level: 'warning',
				actor: 'ADA lovelace',
				message: 'Possible duplicate Player: ADA lovelace',
				tournamentId: tournament.id,
				playerId: await playerIdOf('ada@example.com'),
				relatedPlayerId: other
			}
		]);
	});

	it('is written when online registration renames a Player to another Player\'s name', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const other = await insertPlayer('Ada', 'Lovelace');
		const renamed = await insertPlayer('Ada', 'L', 'ada@example.com');

		await room.register(tournament.id, player(), beforeDeadline);

		const warnings = (await room.listLog({ minLevel: 'warning', limit: 50 })).entries;
		expect(warnings).toHaveLength(1);
		expect(warnings[0]).toMatchObject({
			message: 'Possible duplicate Player: Ada Lovelace',
			playerId: renamed,
			relatedPlayerId: other
		});
	});

	it('is not written again when the Player registers again under the same name', async () => {
		const room = createCardRoom(env.DB);
		const first = await createPublished({ name: 'First' });
		const second = await createPublished({ name: 'Second' });
		await insertPlayer('Ada', 'Lovelace');
		await room.register(first.id, player(), beforeDeadline);

		await room.register(second.id, player({ firstName: 'ada' }), beforeDeadline);

		expect((await room.listLog({ minLevel: 'warning', limit: 50 })).entries).toHaveLength(1);
	});

	it('is not written for a name no other Player has', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await insertPlayer('Ada', 'L');
		await insertPlayer('Ada', 'Lovelace', 'ada@example.com');

		await room.register(tournament.id, player({ lastName: 'King' }), beforeDeadline);
		await room.register(tournament.id, player({ email: 'other@example.com', lastName: 'Byron' }), beforeDeadline);

		expect((await room.listLog({ minLevel: 'warning', limit: 50 })).entries).toEqual([]);
	});
});
