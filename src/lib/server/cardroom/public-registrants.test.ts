import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type RegistrationFields, type TournamentFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const created = new Date('2026-12-01T18:00:00Z');
const beforeDeadline = new Date('2026-12-10T18:00:00Z');

function tournamentFields(overrides: Partial<TournamentFields> = {}): TournamentFields {
	return {
		name: "Thursday Night Hold'em",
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
		seatLimit: '2',
		showRegistrantNames: true,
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

function player(firstName: string, lastName: string): RegistrationFields {
	return { firstName, lastName, email: `${firstName.toLowerCase()}@example.com`, phone: '555-0100' };
}

/** Registers a Player online and returns the cancel token from their confirmation email. */
async function register(tournamentId: number, firstName: string, lastName: string) {
	const room = createCardRoom(env.DB);
	await room.register(tournamentId, player(firstName, lastName), beforeDeadline);
	const confirmation = (await room.listUnsentEmails()).findLast(
		(e) => e.kind === 'confirmation' && e.data.firstName === firstName
	);
	if (confirmation?.kind !== 'confirmation') throw new Error(`no confirmation for ${firstName}`);
	return confirmation.data.cancelPath.replace('/cancel/', '');
}

describe('registrant names on the public Tournament page', () => {
	it('when shown, lists confirmed Players and then the Waitlist, each in order, as "Firstname Lastname"', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ seatLimit: '2' });
		await register(tournament.id, 'Ada', 'Lovelace'); // confirmed
		const alanToken = await register(tournament.id, 'Alan', 'Turing'); // confirmed, then cancels
		await register(tournament.id, 'Grace', 'Hopper'); // waitlisted, then moved up
		await register(tournament.id, 'Linus', 'Torvalds'); // waitlisted
		await register(tournament.id, 'Edsger', 'Dijkstra'); // waitlisted
		await room.cancelByToken(alanToken, beforeDeadline);

		expect(await room.getPublicRegistrants(tournament.id)).toEqual({
			confirmed: ['Ada Lovelace', 'Grace Hopper'],
			waitlist: ['Linus Torvalds', 'Edsger Dijkstra']
		});
	});

	it('when not shown, gives no names, leaving the page to show counts only', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ showRegistrantNames: false });
		await register(tournament.id, 'Ada', 'Lovelace');

		expect(await room.getPublicRegistrants(tournament.id)).toBeNull();
		expect(await room.getSeats(tournament.id)).toEqual({ registered: 1, seatsLeft: 1, waitlisted: 0 });
	});

	it('follows the setting when an Admin turns it on or off', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await createPublished({ showRegistrantNames: false });
		await register(tournament.id, 'Ada', 'Lovelace');

		await room.updateTournament(tournament.id, tournamentFields({ showRegistrantNames: true }), beforeDeadline, ADMIN);
		expect(await room.getPublicRegistrants(tournament.id)).toEqual({ confirmed: ['Ada Lovelace'], waitlist: [] });

		await room.updateTournament(tournament.id, tournamentFields({ showRegistrantNames: false }), beforeDeadline, ADMIN);
		expect(await room.getPublicRegistrants(tournament.id)).toBeNull();
	});

	it('gives no names for a Draft or a Tournament that does not exist', async () => {
		const room = createCardRoom(env.DB);
		const draft = await createDraft();

		expect(await room.getPublicRegistrants(draft.id)).toBeNull();
		expect(await room.getPublicRegistrants(999)).toBeNull();
	});
});
