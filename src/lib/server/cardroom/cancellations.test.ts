import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type RegistrationFields, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const created = new Date('2026-12-01T18:00:00Z');
/** 11:00 AM MST on Dec 10, well before the Registration Deadline. */
const beforeDeadline = new Date('2026-12-10T18:00:00Z');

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

/** 12:30 PM MST on Dec 17: after the Registration Deadline, before the start. */
const afterDeadline = new Date('2026-12-17T19:30:00Z');
/** 7:00 PM MST on Dec 17: the start time. */
const atStart = new Date('2026-12-18T02:00:00Z');

async function createPublished(overrides: Partial<TournamentFields> = {}) {
	const room = createCardRoom(env.DB);
	const result = await room.createTournament(tournamentFields(overrides), created, ADMIN);
	if (!result.ok) throw new Error(`expected a draft, got ${JSON.stringify(result.errors)}`);
	await room.publishTournament(result.tournament.id, new Date(), ADMIN);
	return result.tournament;
}

function player(email: string, overrides: Partial<RegistrationFields> = {}): RegistrationFields {
	const name = email.split('@')[0];
	return { firstName: name, lastName: 'Player', email, phone: '', ...overrides };
}

/** Registers a Player and returns the cancel token from their confirmation email. */
async function registerAndGetToken(tournamentId: number, email: string, now = beforeDeadline) {
	const room = createCardRoom(env.DB);
	await room.register(tournamentId, player(email), now);
	const confirmation = (await room.listUnsentEmails()).findLast(
		(e) => e.kind === 'confirmation' && e.recipient === email
	);
	if (confirmation?.kind !== 'confirmation') throw new Error(`no confirmation for ${email}`);
	return confirmation.data.cancelPath.replace('/cancel/', '');
}

/** Who is confirmed and who is waitlisted, in order, by email. */
async function lineup(tournamentId: number) {
	const registrations = await createCardRoom(env.DB).listRegistrations(tournamentId);
	return registrations.map((r) => `${r.status}: ${r.player.email}`);
}

async function unsentPromotions() {
	const emails = await createCardRoom(env.DB).listUnsentEmails();
	return emails.flatMap((e) => (e.kind === 'promoted' ? [e] : []));
}

describe('the cancel link page', () => {
	it('shows the Registration and offers to cancel it, changing nothing', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ name: 'Friday Deepstack' });
		const token = await registerAndGetToken(tournament.id, 'ada@example.com');

		const view = await room.getCancelView(token, beforeDeadline);

		expect(view).toEqual({
			tournament: { id: tournament.id, name: 'Friday Deepstack', startsAt: '2026-12-18T02:00:00.000Z' },
			firstName: 'ada',
			lastName: 'Player',
			status: 'confirmed',
			waitlistPosition: null,
			state: 'cancellable'
		});
		expect(await lineup(tournament.id)).toEqual(['confirmed: ada@example.com']);
	});

	it('is not found for an unknown token', async () => {
		const room = createCardRoom(env.DB);

		expect(await room.getCancelView('no-such-token', beforeDeadline)).toBeNull();
	});
});

describe('cancelling a confirmed Registration', () => {
	it('before the Registration Deadline moves the oldest waitlisted Registration up and emails them', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ name: 'Friday Deepstack', seatLimit: '2' });
		const token = await registerAndGetToken(tournament.id, 'seated@example.com');
		await registerAndGetToken(tournament.id, 'other@example.com');
		const firstWaiting = await registerAndGetToken(tournament.id, 'first@example.com');
		await registerAndGetToken(tournament.id, 'second@example.com');

		const result = await room.cancelByToken(token, beforeDeadline);

		expect(result).toEqual({ outcome: 'cancelled' });
		expect(await lineup(tournament.id)).toEqual([
			'confirmed: other@example.com',
			'confirmed: first@example.com',
			'waitlisted: second@example.com'
		]);
		expect(await unsentPromotions()).toEqual([
			{
				id: expect.any(Number),
				recipient: 'first@example.com',
				kind: 'promoted',
				createdAt: beforeDeadline.toISOString(),
				attempts: 0,
				lastError: null,
				data: {
					tournamentId: tournament.id,
					tournamentName: 'Friday Deepstack',
					startsAt: '2026-12-18T02:00:00.000Z',
					firstName: 'first',
					lastName: 'Player',
					cancelPath: `/cancel/${firstWaiting}`
				}
			}
		]);
		expect(await room.getCancelView(token, beforeDeadline)).toMatchObject({
			status: 'cancelled',
			state: 'already cancelled'
		});
	});

	it('after the Registration Deadline moves no one up', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		const token = await registerAndGetToken(tournament.id, 'seated@example.com');
		await registerAndGetToken(tournament.id, 'waiting@example.com');

		const result = await room.cancelByToken(token, afterDeadline);

		expect(result).toEqual({ outcome: 'cancelled' });
		expect(await lineup(tournament.id)).toEqual(['waitlisted: waiting@example.com']);
		expect(await unsentPromotions()).toEqual([]);
	});
});

describe('cancelling a waitlisted Registration', () => {
	it('moves no one up, and everyone behind it moves up one position', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		await registerAndGetToken(tournament.id, 'seated@example.com');
		const token = await registerAndGetToken(tournament.id, 'first@example.com');
		const secondToken = await registerAndGetToken(tournament.id, 'second@example.com');
		const thirdToken = await registerAndGetToken(tournament.id, 'third@example.com');

		const result = await room.cancelByToken(token, beforeDeadline);

		expect(result).toEqual({ outcome: 'cancelled' });
		expect(await lineup(tournament.id)).toEqual([
			'confirmed: seated@example.com',
			'waitlisted: second@example.com',
			'waitlisted: third@example.com'
		]);
		expect((await room.getCancelView(secondToken, beforeDeadline))?.waitlistPosition).toBe(1);
		expect((await room.getCancelView(thirdToken, beforeDeadline))?.waitlistPosition).toBe(2);
		expect(await unsentPromotions()).toEqual([]);
	});
});

describe('too late to cancel', () => {
	it('from the start time on, the page says so and cancelling changes nothing', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		const token = await registerAndGetToken(tournament.id, 'seated@example.com');
		await registerAndGetToken(tournament.id, 'waiting@example.com');
		const oneMinuteBefore = new Date(atStart.getTime() - 60_000);

		expect((await room.getCancelView(token, oneMinuteBefore))?.state).toBe('cancellable');
		expect((await room.getCancelView(token, atStart))?.state).toBe('too late');
		expect(await room.cancelByToken(token, atStart)).toEqual({ outcome: 'too late' });
		expect(await lineup(tournament.id)).toEqual([
			'confirmed: seated@example.com',
			'waitlisted: waiting@example.com'
		]);
	});

	it('a Player can still cancel after the Registration Deadline, up to the start', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const token = await registerAndGetToken(tournament.id, 'seated@example.com');
		const oneMinuteBefore = new Date(atStart.getTime() - 60_000);

		expect(await room.cancelByToken(token, oneMinuteBefore)).toEqual({ outcome: 'cancelled' });
	});
});

describe('a Cancelled Tournament', () => {
	it('the page says the Registration is void and offers no cancel, and cancelling changes nothing', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		const token = await registerAndGetToken(tournament.id, 'seated@example.com');
		await registerAndGetToken(tournament.id, 'waiting@example.com');
		await room.cancelTournament(tournament.id, beforeDeadline, ADMIN);

		expect(await room.getCancelView(token, beforeDeadline)).toMatchObject({
			status: 'confirmed',
			state: 'tournament cancelled'
		});
		expect(await room.cancelByToken(token, beforeDeadline)).toEqual({ outcome: 'tournament cancelled' });
		expect(await lineup(tournament.id)).toEqual([
			'confirmed: seated@example.com',
			'waitlisted: waiting@example.com'
		]);
		expect(await unsentPromotions()).toEqual([]);
	});
});

describe('cancelling twice', () => {
	it('says the Registration is already cancelled and moves no one else up', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		const token = await registerAndGetToken(tournament.id, 'seated@example.com');
		await registerAndGetToken(tournament.id, 'first@example.com');
		await registerAndGetToken(tournament.id, 'second@example.com');
		await room.cancelByToken(token, beforeDeadline);

		const again = await room.cancelByToken(token, beforeDeadline);

		expect(again).toEqual({ outcome: 'already cancelled' });
		expect(await lineup(tournament.id)).toEqual([
			'confirmed: first@example.com',
			'waitlisted: second@example.com'
		]);
		expect(await unsentPromotions()).toHaveLength(1);
		expect(await room.getCancelView(token, beforeDeadline)).toMatchObject({
			status: 'cancelled',
			waitlistPosition: null,
			state: 'already cancelled'
		});
	});

	it('is not found for an unknown token', async () => {
		const room = createCardRoom(env.DB);

		expect(await room.cancelByToken('no-such-token', beforeDeadline)).toEqual({ outcome: 'not found' });
	});
});

describe('registering again after cancelling', () => {
	it('creates a new Registration at the end of the line', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		const token = await registerAndGetToken(tournament.id, 'ada@example.com');
		await registerAndGetToken(tournament.id, 'waiting@example.com');
		await room.cancelByToken(token, beforeDeadline);
		await registerAndGetToken(tournament.id, 'behind@example.com');

		const again = await room.register(tournament.id, player('ada@example.com'), beforeDeadline);

		expect(again).toEqual({ outcome: 'waitlisted', waitlistPosition: 2 });
		expect(await lineup(tournament.id)).toEqual([
			'confirmed: waiting@example.com',
			'waitlisted: behind@example.com',
			'waitlisted: ada@example.com'
		]);
		const newToken = await registerAndGetToken(tournament.id, 'ada@example.com');
		expect(newToken).not.toBe(token);
		expect((await room.getCancelView(newToken, beforeDeadline))?.state).toBe('cancellable');
	});
});

describe('the Log of cancellations by link', () => {
	/** The Player Log entries about cancelling, newest first. */
	async function cancelEntries() {
		const { entries } = await createCardRoom(env.DB).listLog({ kind: 'player', query: 'Cancelled', limit: 50 });
		return entries;
	}

	it('records the cancellation, naming the Player and the Tournament', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const token = await registerAndGetToken(tournament.id, 'ada@example.com');
		const [registration] = await room.listRegistrations(tournament.id);

		await room.cancelByToken(token, beforeDeadline);

		expect(await cancelEntries()).toEqual([
			{
				id: expect.any(Number),
				at: beforeDeadline.toISOString(),
				kind: 'player',
				level: 'info',
				actor: 'ada Player',
				message: "Cancelled their Registration for Thursday Night Hold'em.",
				tournamentId: tournament.id,
				playerId: registration.player.id,
				relatedPlayerId: null
			}
		]);
	});

	it('never copies the email address or the cancel token', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const token = await registerAndGetToken(tournament.id, 'ada@example.com');

		await room.cancelByToken(token, beforeDeadline);

		const logged = JSON.stringify(await cancelEntries());
		expect(logged).not.toContain('ada@example.com');
		expect(logged).not.toContain(token);
	});

	it('records nothing when nothing is cancelled', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		const token = await registerAndGetToken(tournament.id, 'ada@example.com');
		const late = await registerAndGetToken(tournament.id, 'late@example.com');
		await room.cancelByToken(token, beforeDeadline);

		await room.cancelByToken(token, beforeDeadline);
		await room.cancelByToken(late, atStart);
		await room.cancelByToken('no-such-token', beforeDeadline);

		expect(await cancelEntries()).toHaveLength(1);
	});
});

describe('the Log of Waitlist moves', () => {
	/** The system Log entries about moving up from the Waitlist, newest first. */
	async function moveEntries() {
		const { entries } = await createCardRoom(env.DB).listLog({ kind: 'system', query: 'Waitlist', limit: 50 });
		return entries;
	}

	it('records each Player moved up when a cancellation frees a seat', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ name: 'Friday Deepstack', seatLimit: '1' });
		const token = await registerAndGetToken(tournament.id, 'seated@example.com');
		await registerAndGetToken(tournament.id, 'first@example.com');
		await registerAndGetToken(tournament.id, 'second@example.com');
		const first = (await room.listRegistrations(tournament.id)).find((r) => r.player.email === 'first@example.com')!;

		await room.cancelByToken(token, beforeDeadline);

		expect(await moveEntries()).toEqual([
			{
				id: expect.any(Number),
				at: beforeDeadline.toISOString(),
				kind: 'system',
				level: 'info',
				actor: null,
				message: 'Moved first Player up from the Waitlist for Friday Deepstack.',
				tournamentId: tournament.id,
				playerId: first.player.id,
				relatedPlayerId: null
			}
		]);
		expect(JSON.stringify(await moveEntries())).not.toContain('first@example.com');
	});

	it('records nothing when no one moves up', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		const afterDeadlineToken = await registerAndGetToken(tournament.id, 'seated@example.com');
		const waitingToken = await registerAndGetToken(tournament.id, 'waiting@example.com');

		await room.cancelByToken(waitingToken, beforeDeadline);
		await room.cancelByToken(afterDeadlineToken, afterDeadline);

		expect(await moveEntries()).toEqual([]);
	});
});
