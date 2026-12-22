import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type NewPlayerFields, type PlayerFields } from './index.ts';
import { ADMIN } from '../../../test/admin.ts';

const now = new Date('2026-12-18T16:00:00Z');

function newPlayer(overrides: Partial<NewPlayerFields> = {}): NewPlayerFields {
	return { firstName: 'Grace', lastName: 'Hopper', email: '', phone: '', ...overrides };
}

async function addPlayer(overrides: Partial<NewPlayerFields> = {}) {
	const result = await createCardRoom(env.DB).addPlayer(newPlayer(overrides), now, ADMIN);
	if (!result.ok) throw new Error(`expected a Player, got ${JSON.stringify(result.errors)}`);
	return result.player;
}

describe('adding a Player by hand', () => {
	it('needs only a first and last name, as for a walk-in', async () => {
		const result = await createCardRoom(env.DB).addPlayer(newPlayer({ firstName: ' Grace ', lastName: ' Hopper ' }), now, ADMIN);

		expect(result).toEqual({
			ok: true,
			player: { id: expect.any(Number), firstName: 'Grace', lastName: 'Hopper', email: null, phone: null }
		});
	});

	it('requires a first and last name', async () => {
		const result = await createCardRoom(env.DB).addPlayer(newPlayer({ firstName: ' ', lastName: '' }), now, ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: { firstName: 'Enter a first name.', lastName: 'Enter a last name.' }
		});
	});

	it('stores an optional phone, trimmed', async () => {
		const player = await addPlayer({ phone: ' 406-555-0101 ' });

		expect(player.phone).toBe('406-555-0101');
	});

	it('stores an optional email trimmed and lowercased', async () => {
		const player = await addPlayer({ email: ' Grace@Example.COM ' });

		expect(player.email).toBe('grace@example.com');
	});

	it('refuses an email that is not valid', async () => {
		const result = await createCardRoom(env.DB).addPlayer(newPlayer({ email: 'grace at example' }), now, ADMIN);

		expect(result).toEqual({ ok: false, errors: { email: 'Enter a valid email address, or leave it blank.' } });
	});

	it('refuses an email another Player already has, naming them so the Admin can find them', async () => {
		const ada = await addPlayer({ firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' });

		const result = await createCardRoom(env.DB).addPlayer(
			newPlayer({ firstName: 'Ada', lastName: 'King', email: 'ADA@example.com' }),
			now,
			ADMIN
		);

		expect(result).toEqual({
			ok: false,
			errors: { email: 'Ada Lovelace already has this email. Pick them from the search instead.' },
			clashes: { email: ada }
		});
	});

	it('refuses a name another Player already has, ignoring case and surrounding spaces', async () => {
		const nick = await addPlayer({ firstName: 'Nick', lastName: 'Smith' });

		const result = await createCardRoom(env.DB).addPlayer(newPlayer({ firstName: 'nick  ', lastName: ' SMITH' }), now, ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: {
				lastName:
					"There's already a Player named Nick Smith. Add a last name or initial, or pick them from the search."
			},
			clashes: { lastName: nick }
		});
		expect(await createCardRoom(env.DB).listPlayers('nick')).toHaveLength(1);
	});

	it('refuses a duplicate name even when the new Player has an email of their own', async () => {
		await addPlayer({ firstName: 'Nick', lastName: 'Smith' });

		const result = await createCardRoom(env.DB).addPlayer(
			newPlayer({ firstName: 'Nick', lastName: 'Smith', email: 'nick@example.com' }),
			now,
			ADMIN
		);

		expect(result).toMatchObject({ ok: false, clashes: { lastName: { firstName: 'Nick', lastName: 'Smith' } } });
	});

	it('allows the same first name with a different last name or initial', async () => {
		await addPlayer({ firstName: 'Nick', lastName: 'Smith' });

		const result = await createCardRoom(env.DB).addPlayer(newPlayer({ firstName: 'Nick', lastName: 'S' }), now, ADMIN);

		expect(result.ok).toBe(true);
	});
});

describe('searching Players', () => {
	async function namesFound(query: string) {
		return (await createCardRoom(env.DB).searchPlayers(query)).map((p) => `${p.firstName} ${p.lastName}`);
	}

	it('finds Players by any part of their first name, last name or email, ignoring case', async () => {
		await addPlayer({ firstName: 'Ada', lastName: 'Lovelace', email: 'countess@example.com' });
		await addPlayer({ firstName: 'Alan', lastName: 'Turing' });
		await addPlayer({ firstName: 'Grace', lastName: 'Hopper' });

		expect(await namesFound('ADA')).toEqual(['Ada Lovelace']);
		expect(await namesFound('ring')).toEqual(['Alan Turing']);
		expect(await namesFound('countess')).toEqual(['Ada Lovelace']);
		expect(await namesFound('a')).toEqual(['Ada Lovelace', 'Alan Turing', 'Grace Hopper']);
	});

	it('matches every word typed, so a full name narrows the search', async () => {
		await addPlayer({ firstName: 'Ada', lastName: 'Lovelace' });
		await addPlayer({ firstName: 'Ada', lastName: 'Byron' });

		expect(await namesFound('ada love')).toEqual(['Ada Lovelace']);
	});

	it('finds nothing for a blank search', async () => {
		await addPlayer();

		expect(await namesFound('  ')).toEqual([]);
	});

	it('treats % and _ as ordinary characters', async () => {
		await addPlayer({ firstName: 'Grace', lastName: 'Hopper' });

		expect(await namesFound('%')).toEqual([]);
		expect(await namesFound('_')).toEqual([]);
	});

	it('returns at most 20 Players, in name order', async () => {
		for (let i = 25; i > 0; i--) await addPlayer({ firstName: 'Sam', lastName: `Player${String(i).padStart(2, '0')}` });

		const found = await namesFound('sam');

		expect(found).toHaveLength(20);
		expect(found[0]).toBe('Sam Player01');
		expect(found[19]).toBe('Sam Player20');
	});
});

describe('editing a Player', () => {
	function details(overrides: Partial<PlayerFields> = {}): PlayerFields {
		return { firstName: 'Grace', lastName: 'Hopper', email: '', phone: '', ...overrides };
	}

	it("changes a Player's name, email and phone, tidied as when they were added", async () => {
		const room = createCardRoom(env.DB);
		const player = await addPlayer({ firstName: 'Grase', lastName: 'Hoper' });

		const result = await room.updatePlayer(
			player.id,
			details({ firstName: ' Grace ', lastName: ' Hopper ', email: ' Grace@Navy.MIL ', phone: ' 406-555-0101 ' }),
			new Date(),
			ADMIN
		);

		const edited = { id: player.id, firstName: 'Grace', lastName: 'Hopper', email: 'grace@navy.mil', phone: '406-555-0101' };
		expect(result).toEqual({ ok: true, player: edited });
		expect(await room.getPlayer(player.id)).toEqual(edited);
	});

	it('requires a first and last name, and a valid email if one is given', async () => {
		const player = await addPlayer();

		const result = await createCardRoom(env.DB).updatePlayer(
			player.id,
			details({ firstName: ' ', lastName: '', email: 'grace at navy' }),
			new Date(),
			ADMIN
		);

		expect(result).toEqual({
			ok: false,
			errors: {
				firstName: 'Enter a first name.',
				lastName: 'Enter a last name.',
				email: 'Enter a valid email address, or leave it blank.'
			}
		});
	});

	it('can clear the email and phone, as for a walk-in', async () => {
		const room = createCardRoom(env.DB);
		const player = await addPlayer({ email: 'grace@navy.mil' });

		await room.updatePlayer(player.id, details({ email: ' ', phone: ' ' }), new Date(), ADMIN);

		expect(await room.getPlayer(player.id)).toMatchObject({ email: null, phone: null });
	});

	it("refuses an email another Player already has, and explains who has it", async () => {
		const room = createCardRoom(env.DB);
		const ada = await addPlayer({ firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' });
		const grace = await addPlayer({ email: 'grace@navy.mil' });

		const result = await room.updatePlayer(grace.id, details({ email: 'ADA@example.com' }), new Date(), ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: {
				email: 'Ada Lovelace already has this email. If they are the same person, merge the two Players instead.'
			},
			clashes: { email: ada }
		});
		expect((await room.getPlayer(grace.id))?.email).toBe('grace@navy.mil');
	});

	it('keeps a Player\'s own email when only their name changes', async () => {
		const player = await addPlayer({ email: 'grace@navy.mil' });

		const result = await createCardRoom(env.DB).updatePlayer(player.id, details({ firstName: 'Amazing', email: 'grace@navy.mil' }), new Date(), ADMIN);

		expect(result).toMatchObject({ ok: true, player: { firstName: 'Amazing', email: 'grace@navy.mil' } });
	});

	it('refuses renaming a Player to a name another Player already has, ignoring case and spaces', async () => {
		const room = createCardRoom(env.DB);
		const nick = await addPlayer({ firstName: 'Nick', lastName: 'Smith' });
		const other = await addPlayer({ firstName: 'Nick', lastName: 'S' });

		const result = await room.updatePlayer(other.id, details({ firstName: ' NICK', lastName: 'smith ' }), new Date(), ADMIN);

		expect(result).toEqual({
			ok: false,
			errors: {
				lastName:
					"There's already a Player named Nick Smith. Add a last name or initial, or pick them from the search."
			},
			clashes: { lastName: nick }
		});
		expect((await room.getPlayer(other.id))?.lastName).toBe('S');
	});

	it("lets a Player keep their own name, or change only its case", async () => {
		const room = createCardRoom(env.DB);
		const player = await addPlayer({ firstName: 'nick', lastName: 'smith' });

		const result = await room.updatePlayer(player.id, details({ firstName: 'Nick', lastName: 'Smith' }), new Date(), ADMIN);

		expect(result).toMatchObject({ ok: true, player: { firstName: 'Nick', lastName: 'Smith' } });
	});

	it('does not check the name when it is unchanged, so a duplicate from online registration can still be edited', async () => {
		const room = createCardRoom(env.DB);
		const tournament = await room.createTournament(
			{
				name: 'Test', startsAt: '2026-12-30T19:00', registrationDeadline: '', buyIn: '60', rebuyPrice: '',
				rebuyChips: '', rebuyPeriod: '', addOnPrice: '', addOnChips: '', dealerAppreciationPrice: '',
				dealerAppreciationChips: '', dealerAppreciationWithRebuys: false, startingChips: '20000', notes: '',
				seatLimit: '40', showRegistrantNames: false, countsTowardLeaderboard: true
			},
			now,
			ADMIN
		);
		if (!tournament.ok) throw new Error('expected a draft');
		await room.publishTournament(tournament.tournament.id, new Date(), ADMIN);
		await addPlayer({ firstName: 'Nick', lastName: 'Smith' });
		await room.register(
			tournament.tournament.id,
			{ firstName: 'Nick', lastName: 'Smith', email: 'nick@example.com', phone: '' },
			now
		);
		const [, online] = await room.listPlayers('nick smith');

		const result = await room.updatePlayer(
			online.id,
			details({ firstName: 'Nick', lastName: 'Smith', email: 'nick@example.com', phone: '406-555-0101' }),
			new Date(),
			ADMIN
		);

		expect(result).toMatchObject({ ok: true, player: { phone: '406-555-0101' } });
	});

	it('reports a Player who does not exist', async () => {
		expect(await createCardRoom(env.DB).updatePlayer(999, details(), new Date(), ADMIN)).toEqual({ ok: false, error: 'Player not found.' });
	});
});

describe('listing Players for an Admin', () => {
	async function namesListed(query: string) {
		return (await createCardRoom(env.DB).listPlayers(query)).map((p) => `${p.firstName} ${p.lastName}`);
	}

	it('lists every Player in name order when nothing is searched for', async () => {
		for (let i = 25; i > 0; i--) await addPlayer({ firstName: 'Sam', lastName: `Player${String(i).padStart(2, '0')}` });
		await addPlayer({ firstName: 'Ada', lastName: 'Lovelace' });

		const listed = await namesListed(' ');

		expect(listed).toHaveLength(26);
		expect(listed.slice(0, 3)).toEqual(['Ada Lovelace', 'Sam Player01', 'Sam Player02']);
	});

	it('narrows the list the same way the Player search does, without its limit', async () => {
		for (let i = 1; i <= 25; i++) await addPlayer({ firstName: 'Sam', lastName: `Player${String(i).padStart(2, '0')}` });
		await addPlayer({ firstName: 'Ada', lastName: 'Lovelace', email: 'countess@example.com' });

		expect(await namesListed('countess')).toEqual(['Ada Lovelace']);
		expect(await namesListed('sam player')).toHaveLength(25);
	});
});
