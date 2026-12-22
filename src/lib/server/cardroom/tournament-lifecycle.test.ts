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
		rebuyPrice: '40',
		rebuyChips: '20000',
		rebuyPeriod: 'Rebuys through the first 2 hours',
		addOnPrice: '20',
		addOnChips: '10000',
		dealerAppreciationPrice: '20',
		dealerAppreciationChips: '5000',
		dealerAppreciationWithRebuys: true,
		startingChips: '20000',
		notes: 'Food at the break.',
		seatLimit: '40',
		showRegistrantNames: true,
		countsTowardLeaderboard: false,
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

async function unsentCancellationEmails() {
	const emails = await createCardRoom(env.DB).listUnsentEmails();
	return emails.filter((e) => e.kind === 'tournament cancelled');
}

describe('cancelling a Tournament', () => {
	it('marks a Published Tournament a Cancelled Tournament', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();

		expect(await room.cancelTournament(tournament.id, beforeDeadline, ADMIN)).toEqual({ ok: true });
		expect((await room.getTournament(tournament.id))?.status).toBe('cancelled');
	});

	it('queues a "tournament cancelled" email for every confirmed and waitlisted Player', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ name: 'Friday Deepstack', seatLimit: '1' });
		await register(tournament.id, 'Ada'); // confirmed
		await register(tournament.id, 'Alan'); // waitlisted
		const graceToken = await register(tournament.id, 'Grace'); // waitlisted, then cancels
		await room.cancelByToken(graceToken, beforeDeadline);

		await room.cancelTournament(tournament.id, beforeDeadline, ADMIN);

		expect(await unsentCancellationEmails()).toEqual([
			expect.objectContaining({
				recipient: 'ada@example.com',
				createdAt: beforeDeadline.toISOString(),
				data: {
					tournamentId: tournament.id,
					tournamentName: 'Friday Deepstack',
					startsAt: '2026-12-18T02:00:00.000Z',
					firstName: 'Ada',
					lastName: 'Player'
				}
			}),
			expect.objectContaining({
				recipient: 'alan@example.com',
				data: {
					tournamentId: tournament.id,
					tournamentName: 'Friday Deepstack',
					startsAt: '2026-12-18T02:00:00.000Z',
					firstName: 'Alan',
					lastName: 'Player'
				}
			})
		]);
	});

	it('refuses to cancel a Draft, or a Tournament already cancelled, queueing nothing more', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();
		const published = await createPublished();
		await register(published.id, 'Ada');
		await room.cancelTournament(published.id, beforeDeadline, ADMIN);

		const refusal = { ok: false, error: 'Only a Published Tournament can be cancelled.' };
		expect(await room.cancelTournament(draft.id, beforeDeadline, ADMIN)).toEqual(refusal);
		expect(await room.cancelTournament(published.id, beforeDeadline, ADMIN)).toEqual(refusal);
		expect(await room.cancelTournament(999, beforeDeadline, ADMIN)).toEqual({ ok: false, error: 'Tournament not found.' });
		expect((await room.getTournament(draft.id))?.status).toBe('draft');
		expect((await unsentCancellationEmails()).map((e) => e.recipient)).toEqual(['ada@example.com']);
	});

	it('closes online Registration', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await room.cancelTournament(tournament.id, beforeDeadline, ADMIN);

		expect(await room.register(tournament.id, player('Ada'), beforeDeadline)).toEqual({ outcome: 'closed' });
		expect(await room.isRegistrationOpen(tournament.id, beforeDeadline)).toBe(false);
		expect(await room.listRegistrations(tournament.id)).toEqual([]);
	});
});

describe('copying a Tournament', () => {
	it('creates a Draft with every field copied, starting at the new time', async () => {
		const room = createCardRoom(env.DB);
		const original = await createPublished();

		const copied = await room.copyTournament(original.id, '2026-12-24T19:00', created, ADMIN);

		if (!copied.ok) throw new Error(`expected a copy, got ${copied.error}`);
		expect(copied.tournamentId).not.toBe(original.id);
		expect(await room.getTournament(copied.tournamentId)).toEqual({
			id: copied.tournamentId,
			name: "Thursday Night Hold'em",
			status: 'draft',
			startsAt: '2026-12-25T02:00:00.000Z', // 7:00 PM MST on Dec 24
			registrationDeadline: '2026-12-24T19:00:00.000Z', // noon MST, 7 hours before, as in the original
			buyInCents: 6000,
			rebuyPriceCents: 4000,
			rebuyChips: 20000,
			rebuyPeriod: 'Rebuys through the first 2 hours',
			addOnPriceCents: 2000,
			addOnChips: 10000,
			dealerAppreciationPriceCents: 2000,
			dealerAppreciationChips: 5000,
			dealerAppreciationWithRebuys: true,
			startingChips: 20000,
			notes: 'Food at the break.',
			seatLimit: 40,
			showRegistrantNames: true,
			countsTowardLeaderboard: false
		});
	});
});

describe('copying a Tournament, whatever its status', () => {
	it('copies a Draft and a Cancelled Tournament into new Drafts, without Registrations', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft({ name: 'Draft' });
		const cancelled = await createPublished({ name: 'Cancelled' });
		await register(cancelled.id, 'Ada');
		await room.cancelTournament(cancelled.id, beforeDeadline, ADMIN);

		const fromDraft = await room.copyTournament(draft.id, '2026-12-24T19:00', created, ADMIN);
		const fromCancelled = await room.copyTournament(cancelled.id, '2026-12-24T19:00', created, ADMIN);

		if (!fromDraft.ok || !fromCancelled.ok) throw new Error('expected copies');
		expect(await room.getTournament(fromDraft.tournamentId)).toMatchObject({ name: 'Draft', status: 'draft' });
		expect(await room.getTournament(fromCancelled.tournamentId)).toMatchObject({ name: 'Cancelled', status: 'draft' });
		expect(await room.listRegistrations(fromCancelled.tournamentId)).toEqual([]);
	});

	it('keeps the deadline offset across a change to daylight saving time', async () => {
		const room = createCardRoom(env.DB);
		// Registration closes an hour before the start (the default).
		const original = await createDraft({ startsAt: '2026-12-17T19:00', registrationDeadline: '' });

		const copied = await room.copyTournament(original.id, '2027-07-15T19:00', created, ADMIN);

		if (!copied.ok) throw new Error(`expected a copy, got ${copied.error}`);
		expect(await room.getTournament(copied.tournamentId)).toMatchObject({
			startsAt: '2027-07-16T01:00:00.000Z', // 7:00 PM MDT
			registrationDeadline: '2027-07-16T00:00:00.000Z' // 6:00 PM MDT
		});
	});

	it('refuses a start time that is not a date and time, or a Tournament that does not exist', async () => {
		const room = createCardRoom(env.DB);
		const original = await createDraft();

		expect(await room.copyTournament(original.id, 'next Thursday', created, ADMIN)).toEqual({
			ok: false,
			error: 'Enter the date and start time.'
		});
		expect(await room.copyTournament(999, '2026-12-24T19:00', created, ADMIN)).toEqual({
			ok: false,
			error: 'Tournament not found.'
		});
		expect(await room.listTournaments()).toHaveLength(1);
	});
});

/** How many rows of `table` belong to the Tournament. */
async function rowsFor(table: 'registrations' | 'entries', tournamentId: number) {
	const row = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${table} WHERE tournament_id = ?`)
		.bind(tournamentId)
		.first<{ n: number }>();
	return row!.n;
}

/** The ids of every queued email, sent or not, about the Tournament. */
async function emailsAbout(tournamentId: number) {
	const { results } = await env.DB.prepare(
		`SELECT id, sent_at FROM outbox_emails WHERE json_extract(data, '$.tournamentId') = ? ORDER BY id`
	)
		.bind(tournamentId)
		.all<{ id: number; sent_at: string | null }>();
	return results;
}

/** Marks every queued email as sent, as the cron job would. */
async function sendEverything() {
	await env.DB.prepare(`UPDATE outbox_emails SET sent_at = ? WHERE sent_at IS NULL`)
		.bind(beforeDeadline.toISOString())
		.run();
}

/** Posts Results for a Published Tournament: an Entry for each of its Registrations. */
async function postResults(tournamentId: number) {
	const room = createCardRoom(env.DB);
	const entries = (await room.listRegistrations(tournamentId)).map((r) => ({
		playerId: r.player.id,
		rebuys: '0',
		tookAddOn: false,
		paidDealerAppreciation: false,
		dealerAppreciationRebuys: '0',
		place: '',
		payout: ''
	}));
	const saved = await room.saveResults(tournamentId, entries, beforeDeadline, ADMIN);
	if (!saved.ok) throw new Error(`expected Results, got ${saved.error}`);
}

describe('deleting a Tournament', () => {
	it('deletes a Draft', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft({ name: 'Never mind' });
		const kept = await createDraft({ name: 'Kept' });

		expect(await room.deleteTournament(draft.id, new Date(), ADMIN)).toEqual({ ok: true, name: 'Never mind' });
		expect(await room.getTournament(draft.id)).toBeNull();
		expect((await room.listTournaments()).map((t) => t.id)).toEqual([kept.id]);
	});

	it('deletes a Published Tournament with its Registrations, cancelled ones included, and its unsent emails', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '1' });
		const kept = await createPublished({ name: 'Kept' });
		await register(tournament.id, 'Ada'); // confirmed
		await register(tournament.id, 'Alan'); // waitlisted
		await room.cancelByToken(await register(tournament.id, 'Grace'), beforeDeadline);
		await register(kept.id, 'Ada');
		expect(await rowsFor('registrations', tournament.id)).toBe(3);

		expect(await room.deleteTournament(tournament.id, new Date(), ADMIN)).toEqual({
			ok: true,
			name: "Thursday Night Hold'em"
		});

		expect(await room.getTournament(tournament.id)).toBeNull();
		expect(await rowsFor('registrations', tournament.id)).toBe(0);
		expect(await emailsAbout(tournament.id)).toEqual([]);
		expect(await room.listRegistrations(kept.id)).toHaveLength(1);
		expect((await emailsAbout(kept.id)).length).toBeGreaterThan(0);
	});

	it('deletes a Cancelled Tournament with its Results', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await register(tournament.id, 'Ada');
		await register(tournament.id, 'Alan');
		await postResults(tournament.id);
		await room.cancelTournament(tournament.id, beforeDeadline, ADMIN);
		expect(await rowsFor('entries', tournament.id)).toBe(2);

		expect(await room.deleteTournament(tournament.id, new Date(), ADMIN)).toEqual({
			ok: true,
			name: "Thursday Night Hold'em"
		});

		expect(await room.getTournament(tournament.id)).toBeNull();
		expect(await rowsFor('entries', tournament.id)).toBe(0);
		expect(await rowsFor('registrations', tournament.id)).toBe(0);
		expect(await emailsAbout(tournament.id)).toEqual([]);
	});

	it('keeps emails already sent, drops the rest, and queues none', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished();
		await register(tournament.id, 'Ada');
		await sendEverything();
		const sent = await emailsAbout(tournament.id);
		await register(tournament.id, 'Alan'); // its confirmation is still unsent

		await room.deleteTournament(tournament.id, new Date(), ADMIN);

		expect(await emailsAbout(tournament.id)).toEqual(sent);
		expect(await room.listUnsentEmails()).toEqual([]);
	});

	it('refuses a Tournament that does not exist', async () => {
		const room = createCardRoom(env.DB);
		const kept = await createDraft();

		expect(await room.deleteTournament(999, new Date(), ADMIN)).toEqual({ ok: false, error: 'Tournament not found.' });
		expect((await room.listTournaments()).map((t) => t.id)).toEqual([kept.id]);
	});

	it('logs the delete, without a link to what no longer exists', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ name: 'Friday Deep Stack' });
		const at = new Date('2026-12-20T18:00:00Z');

		await room.deleteTournament(tournament.id, at, ADMIN);
		await room.deleteTournament(tournament.id, at, ADMIN); // already gone: logs nothing

		const { entries } = await room.listLog({ kind: 'admin', limit: 50 });
		expect(entries.filter((e) => e.message.startsWith('Deleted'))).toEqual([
			expect.objectContaining({
				at: at.toISOString(),
				kind: 'admin',
				level: 'info',
				actor: ADMIN,
				message: "Deleted Tournament 'Friday Deep Stack'",
				tournamentId: null,
				playerId: null
			})
		]);
	});
});
