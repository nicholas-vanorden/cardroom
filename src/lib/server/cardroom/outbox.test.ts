import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import {
	createCardRoom,
	renderEmail,
	type EmailContent,
	type EmailSender,
	type ReplyContact,
	type OutgoingEmail,
	type RegistrationFields,
	type TournamentFields
} from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const created = new Date('2026-12-01T18:00:00Z');
/** 11:00 AM MST on Dec 10, well before the default Registration Deadline. */
const registeredAt = new Date('2026-12-10T18:00:00Z');
/** Later the same UTC day. */
const sendAt = new Date('2026-12-10T18:05:00Z');

const SITE_URL = 'https://cardroom.example';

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
	const result = await room.createTournament(tournamentFields(overrides), created, ADMIN);
	if (!result.ok) throw new Error(`expected a draft, got ${JSON.stringify(result.errors)}`);
	await room.publishTournament(result.tournament.id, new Date(), ADMIN);
	return result.tournament;
}

function player(email: string, overrides: Partial<RegistrationFields> = {}): RegistrationFields {
	return { firstName: 'Ada', lastName: 'Lovelace', email, phone: '', ...overrides };
}

/** Queues one confirmation email for each address, oldest first. */
async function queueConfirmations(...emails: string[]) {
	const room = createCardRoom(env.DB);
	const tournament = await createPublished();
	for (const email of emails) await room.register(tournament.id, player(email), registeredAt);
	return tournament;
}

/** An email sender that records what it was asked to send, standing in for Resend. */
function recordingSender(fail: (email: OutgoingEmail) => string | null = () => null) {
	const sent: OutgoingEmail[] = [];
	const send: EmailSender = async (email) => {
		const error = fail(email);
		if (error) throw new Error(error);
		sent.push(email);
	};
	return { send, sent, recipients: () => sent.map((e) => e.to) };
}

/** No one to call or text: the no-reply line is left off. */
const NO_CONTACT = { name: '', number: '' };

function deliver(
	send: EmailSender,
	now: Date,
	dailyCap = 100,
	maxSendsPerRun = 40,
	contact: ReplyContact = NO_CONTACT
) {
	return createCardRoom(env.DB).deliverOutbox({
		send,
		now,
		dailyCap,
		maxSendsPerRun,
		siteUrl: SITE_URL,
		contact
	});
}

describe('delivering the outbox', () => {
	it('sends unsent emails oldest first, and they are then no longer unsent', async () => {
		await queueConfirmations('first@example.com', 'second@example.com', 'third@example.com');
		const sender = recordingSender();

		const result = await deliver(sender.send, sendAt);

		expect(result).toEqual({ sent: 3, failed: 0 });
		expect(sender.recipients()).toEqual(['first@example.com', 'second@example.com', 'third@example.com']);
		expect(await createCardRoom(env.DB).listUnsentEmails()).toEqual([]);
	});

	it("stops once the day's sent count reaches the daily cap, counting earlier runs that day", async () => {
		await queueConfirmations('a@example.com', 'b@example.com', 'c@example.com', 'd@example.com');
		const sender = recordingSender();

		const first = await deliver(sender.send, new Date('2026-12-10T18:05:00Z'), 3);
		const second = await deliver(sender.send, new Date('2026-12-10T23:55:00Z'), 3);

		expect(first).toEqual({ sent: 3, failed: 0 });
		expect(second).toEqual({ sent: 0, failed: 0 });
		expect(sender.recipients()).toEqual(['a@example.com', 'b@example.com', 'c@example.com']);
		expect((await createCardRoom(env.DB).listUnsentEmails()).map((e) => e.recipient)).toEqual([
			'd@example.com'
		]);
	});

	it('sends what the cap held back once the next UTC day begins', async () => {
		await queueConfirmations('a@example.com', 'b@example.com', 'c@example.com');
		const sender = recordingSender();
		await deliver(sender.send, new Date('2026-12-10T18:05:00Z'), 2);

		// 5:00 PM MST on Dec 10 is already Dec 11 in UTC.
		const nextDay = await deliver(sender.send, new Date('2026-12-11T00:00:00Z'), 2);

		expect(nextDay).toEqual({ sent: 1, failed: 0 });
		expect(sender.recipients()).toEqual(['a@example.com', 'b@example.com', 'c@example.com']);
	});
});

describe('a failed send', () => {
	it('records its attempt count and last error, and the rest of the run carries on', async () => {
		await queueConfirmations('bounce@example.com', 'fine@example.com');
		const sender = recordingSender((email) =>
			email.to === 'bounce@example.com' ? 'Resend responded 422: invalid recipient' : null
		);

		const result = await deliver(sender.send, sendAt);

		expect(result).toEqual({ sent: 1, failed: 1 });
		expect(sender.recipients()).toEqual(['fine@example.com']);
		const [unsent, ...rest] = await createCardRoom(env.DB).listUnsentEmails();
		expect(rest).toEqual([]);
		expect(unsent).toMatchObject({
			recipient: 'bounce@example.com',
			attempts: 1,
			lastError: 'Resend responded 422: invalid recipient'
		});
	});

	it('is retried on a later run, and keeps counting attempts', async () => {
		await queueConfirmations('flaky@example.com');
		let resendIsDown = true;
		const sender = recordingSender(() => (resendIsDown ? 'fetch failed' : null));

		await deliver(sender.send, new Date('2026-12-10T18:05:00Z'));
		await deliver(sender.send, new Date('2026-12-10T18:10:00Z'));
		const [unsent] = await createCardRoom(env.DB).listUnsentEmails();
		resendIsDown = false;
		const retry = await deliver(sender.send, new Date('2026-12-10T18:15:00Z'));

		expect(unsent).toMatchObject({ attempts: 2, lastError: 'fetch failed' });
		expect(retry).toEqual({ sent: 1, failed: 0 });
		expect(sender.recipients()).toEqual(['flaky@example.com']);
		expect(await createCardRoom(env.DB).listUnsentEmails()).toEqual([]);
	});

	it("doesn't count toward the daily cap", async () => {
		await queueConfirmations('bounce@example.com', 'fine@example.com');
		const sender = recordingSender((email) => (email.to === 'bounce@example.com' ? 'rejected' : null));

		const result = await deliver(sender.send, sendAt, 1);

		expect(result).toEqual({ sent: 1, failed: 1 });
		expect(sender.recipients()).toEqual(['fine@example.com']);
	});
});

describe('one run', () => {
	it('tries email that has never been tried before retrying failed email', async () => {
		await queueConfirmations('bounce@example.com', 'later@example.com');
		const bouncing = recordingSender((email) => (email.to === 'bounce@example.com' ? 'rejected' : null));
		await deliver(bouncing.send, new Date('2026-12-10T18:05:00Z'), 100, 1);

		const sender = recordingSender();
		await deliver(sender.send, new Date('2026-12-10T18:10:00Z'), 100, 1);

		expect(bouncing.recipients()).toEqual([]);
		expect(sender.recipients()).toEqual(['later@example.com']);
	});

	it('makes at most the given number of attempts, sent or failed, leaving the rest for later', async () => {
		await queueConfirmations('a@example.com', 'b@example.com', 'c@example.com', 'd@example.com');
		const sender = recordingSender((email) => (email.to === 'a@example.com' ? 'rejected' : null));

		const result = await deliver(sender.send, sendAt, 100, 3);

		expect(result).toEqual({ sent: 2, failed: 1 });
		expect((await createCardRoom(env.DB).listUnsentEmails()).map((e) => [e.recipient, e.attempts])).toEqual([
			['a@example.com', 1],
			['d@example.com', 0]
		]);
	});
});

describe('email text', () => {
	it('renders a confirmation with the Mountain-time start and the full cancel link', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ name: 'Friday Deepstack', startsAt: '2026-12-18T18:30' });
		await room.register(tournament.id, player('ada@example.com'), registeredAt);
		const [queued] = await room.listUnsentEmails();
		const cancelPath = queued.kind === 'confirmation' ? queued.data.cancelPath : '';
		const sender = recordingSender();

		await deliver(sender.send, sendAt);

		expect(sender.sent).toEqual([
			{
				to: 'ada@example.com',
				subject: "You're registered for Friday Deepstack",
				text: [
					'Hi Ada,',
					'',
					"You're registered for Friday Deepstack on Fri, Dec 18, 2026, 6:30 PM MST. Your seat is confirmed.",
					'',
					`Tournament details: https://cardroom.example/tournaments/${tournament.id}`,
					'',
					"Can't make it? Cancel your registration so someone else can have the seat:",
					`https://cardroom.example${cancelPath}`,
					'',
					'93 Poker Room, Eureka, MT'
				].join('\n'),
				idempotencyKey: `outbox-${queued.id}`
			}
		]);
	});

	it('tells a waitlisted Player their position', () => {
		const email = renderEmail(
			{
				kind: 'confirmation',
				data: {
					tournamentId: 7,
					tournamentName: 'Friday Deepstack',
					startsAt: '2026-07-04T00:30:00.000Z',
					firstName: 'Ada',
					lastName: 'Lovelace',
					status: 'waitlisted',
					waitlistPosition: 2,
					cancelPath: '/cancel/abc'
				}
			},
			'https://cardroom.example/'
		);

		expect(email).toEqual({
			subject: "You're on the Waitlist for Friday Deepstack",
			text: [
				'Hi Ada,',
				'',
				"Friday Deepstack on Fri, Jul 3, 2026, 6:30 PM MDT is full, so you're number 2 on the Waitlist.",
				"If a seat opens up before registration closes, you'll move up automatically and we'll email you.",
				'',
				'Tournament details: https://cardroom.example/tournaments/7',
				'',
				'No longer want a spot? Cancel your registration:',
				'https://cardroom.example/cancel/abc',
				'',
				'93 Poker Room, Eureka, MT'
			].join('\n')
		});
	});

	it('tells a promoted Player they now have a seat', () => {
		const email = renderEmail(
			{
				kind: 'promoted',
				data: {
					tournamentId: 7,
					tournamentName: 'Friday Deepstack',
					startsAt: '2026-12-19T01:30:00.000Z',
					firstName: 'Ada',
					lastName: 'Lovelace',
					cancelPath: '/cancel/abc'
				}
			},
			'https://cardroom.example'
		);

		expect(email).toEqual({
			subject: "You're in: a seat opened up for Friday Deepstack",
			text: [
				'Hi Ada,',
				'',
				"A seat opened up and you've moved up from the Waitlist.",
				'Your seat for Friday Deepstack on Fri, Dec 18, 2026, 6:30 PM MST is confirmed.',
				'',
				'Tournament details: https://cardroom.example/tournaments/7',
				'',
				"Can't make it? Cancel your registration so someone else can have the seat:",
				'https://cardroom.example/cancel/abc',
				'',
				'93 Poker Room, Eureka, MT'
			].join('\n')
		});
	});

	it('tells registered Players what changed about a Tournament', () => {
		const email = renderEmail(
			{
				kind: 'tournament changed',
				data: {
					tournamentId: 7,
					tournamentName: 'Friday Deepstack',
					startsAt: '2026-12-20T02:00:00.000Z',
					previousStartsAt: '2026-12-19T01:30:00.000Z',
					buyInCents: 8000,
					previousBuyInCents: 6000,
					firstName: 'Ada',
					lastName: 'Lovelace',
					cancelPath: '/cancel/abc'
				}
			},
			'https://cardroom.example'
		);

		expect(email).toEqual({
			subject: 'Friday Deepstack has changed',
			text: [
				'Hi Ada,',
				'',
				"Friday Deepstack, which you're registered for, has changed:",
				'',
				'Starts: Sat, Dec 19, 2026, 7:00 PM MST (was Fri, Dec 18, 2026, 6:30 PM MST)',
				'Buy-in: $80 (was $60)',
				'',
				'Tournament details: https://cardroom.example/tournaments/7',
				'',
				"Can't make it now? Cancel your registration so someone else can have the seat:",
				'https://cardroom.example/cancel/abc',
				'',
				'93 Poker Room, Eureka, MT'
			].join('\n')
		});
	});

	it('only marks what actually changed', () => {
		const email = renderEmail(
			{
				kind: 'tournament changed',
				data: {
					tournamentId: 7,
					tournamentName: 'Friday Deepstack',
					startsAt: '2026-12-19T01:30:00.000Z',
					previousStartsAt: '2026-12-19T01:30:00.000Z',
					buyInCents: 8050,
					previousBuyInCents: 6000,
					firstName: 'Ada',
					lastName: 'Lovelace',
					cancelPath: '/cancel/abc'
				}
			},
			'https://cardroom.example'
		);

		expect(email.text).toContain('Starts: Fri, Dec 18, 2026, 6:30 PM MST\nBuy-in: $80.50 (was $60)\n');
	});

	it('tells registered Players a Tournament is cancelled', () => {
		const email = renderEmail(
			{
				kind: 'tournament cancelled',
				data: {
					tournamentId: 7,
					tournamentName: 'Friday Deepstack',
					startsAt: '2026-12-19T01:30:00.000Z',
					firstName: 'Ada',
					lastName: 'Lovelace'
				}
			},
			'https://cardroom.example'
		);

		expect(email).toEqual({
			subject: 'Cancelled: Friday Deepstack',
			text: [
				'Hi Ada,',
				'',
				'Friday Deepstack on Fri, Dec 18, 2026, 6:30 PM MST has been cancelled and will not be played.',
				"Your registration is void, and there's nothing you need to do.",
				'',
				'93 Poker Room, Eureka, MT'
			].join('\n')
		});
	});
});

describe('the no-reply line', () => {
	const cancelled: EmailContent = {
		kind: 'tournament cancelled',
		data: {
			tournamentId: 7,
			tournamentName: 'Friday Deepstack',
			startsAt: '2026-12-19T01:30:00.000Z',
			firstName: 'Ada',
			lastName: 'Lovelace'
		}
	};
	const NO_REPLY = "Replies to this address aren't read. Questions? Call or text Dana at 406-555-0123.";

	it('ends every sent email, after the sign-off, when both contact settings are set', async () => {
		await queueConfirmations('ada@example.com');
		const sender = recordingSender();

		await deliver(sender.send, sendAt, 100, 40, { name: 'Dana', number: '406-555-0123' });

		expect(sender.sent).toHaveLength(1);
		expect(sender.sent[0].text.endsWith(`\n\n93 Poker Room, Eureka, MT\n\n${NO_REPLY}`)).toBe(true);
	});

	it('ends an email with who to call or text', () => {
		const email = renderEmail(cancelled, SITE_URL, { name: ' Dana ', number: ' 406-555-0123 ' });

		expect(email.text).toEqual(
			[
				'Hi Ada,',
				'',
				'Friday Deepstack on Fri, Dec 18, 2026, 6:30 PM MST has been cancelled and will not be played.',
				"Your registration is void, and there's nothing you need to do.",
				'',
				'93 Poker Room, Eureka, MT',
				'',
				NO_REPLY
			].join('\n')
		);
	});

	it.each([
		['the contact name is blank', { name: '  ', number: '406-555-0123' }],
		['the contact number is blank', { name: 'Dana', number: '' }],
		['both are blank', { name: '', number: '' }]
	])('is left out when %s', (_, contact) => {
		const email = renderEmail(cancelled, SITE_URL, contact);

		expect(email.text).not.toContain('Replies to this address');
		expect(email.text.endsWith('\n\n93 Poker Room, Eureka, MT')).toBe(true);
	});

	it('is left out when no contact is given', () => {
		expect(renderEmail(cancelled, SITE_URL).text).not.toContain('Replies to this address');
	});
});

describe('the Log of a run', () => {
	const systemLog = async () =>
		(await createCardRoom(env.DB).listLog({ kind: 'system', limit: 50 })).entries;

	it('records one entry with the counts when something was sent', async () => {
		await queueConfirmations('a@example.com', 'b@example.com');

		await deliver(recordingSender().send, sendAt);

		expect(await systemLog()).toEqual([
			expect.objectContaining({
				at: sendAt.toISOString(),
				kind: 'system',
				level: 'info',
				actor: null,
				message: 'Email run: sent 2, failed 0.'
			})
		]);
	});

	it('records nothing when there was nothing to send', async () => {
		await deliver(recordingSender().send, sendAt);

		expect(await systemLog()).toEqual([]);
	});

	it('records nothing when the daily cap held everything back', async () => {
		await queueConfirmations('a@example.com', 'b@example.com');
		await deliver(recordingSender().send, sendAt, 1);

		await deliver(recordingSender().send, new Date('2026-12-10T18:10:00Z'), 1);

		expect((await systemLog()).map((e) => e.message)).toEqual(['Email run: sent 1, failed 0.']);
	});

	it('records an error for each failed email, linked to its Tournament, and a warning for the run', async () => {
		const tournament = await queueConfirmations('bounce@example.com', 'fine@example.com', 'gone@example.com');
		const sender = recordingSender((email) =>
			email.to === 'fine@example.com' ? null : 'Resend responded 422: invalid recipient'
		);

		await deliver(sender.send, sendAt);

		const log = await systemLog();
		expect(log.map((e) => [e.level, e.message])).toEqual([
			['warning', 'Email run: sent 1, failed 2.'],
			['error', "Couldn't send the confirmation email to gone@example.com: Resend responded 422: invalid recipient"],
			['error', "Couldn't send the confirmation email to bounce@example.com: Resend responded 422: invalid recipient"]
		]);
		expect(log[1].tournamentId).toBe(tournament.id);
		expect(log[2].tournamentId).toBe(tournament.id);
	});
});
