import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type NewPlayerFields } from './index.ts';

const now = new Date('2026-12-18T16:00:00Z');

function newPlayer(overrides: Partial<NewPlayerFields> = {}): NewPlayerFields {
	return { firstName: 'Grace', lastName: 'Hopper', email: '', ...overrides };
}

async function addPlayer(overrides: Partial<NewPlayerFields> = {}) {
	const result = await createCardRoom(env.DB).addPlayer(newPlayer(overrides), now);
	if (!result.ok) throw new Error(`expected a Player, got ${JSON.stringify(result.errors)}`);
	return result.player;
}

describe('adding a Player by hand', () => {
	it('needs only a first and last name, as for a walk-in', async () => {
		const result = await createCardRoom(env.DB).addPlayer(newPlayer({ firstName: ' Grace ', lastName: ' Hopper ' }), now);

		expect(result).toEqual({
			ok: true,
			player: { id: expect.any(Number), firstName: 'Grace', lastName: 'Hopper', email: null, phone: null }
		});
	});

	it('requires a first and last name', async () => {
		const result = await createCardRoom(env.DB).addPlayer(newPlayer({ firstName: ' ', lastName: '' }), now);

		expect(result).toEqual({
			ok: false,
			errors: { firstName: 'Enter a first name.', lastName: 'Enter a last name.' }
		});
	});

	it('stores an optional email trimmed and lowercased', async () => {
		const player = await addPlayer({ email: ' Grace@Example.COM ' });

		expect(player.email).toBe('grace@example.com');
	});

	it('refuses an email that is not valid', async () => {
		const result = await createCardRoom(env.DB).addPlayer(newPlayer({ email: 'grace at example' }), now);

		expect(result).toEqual({ ok: false, errors: { email: 'Enter a valid email address, or leave it blank.' } });
	});

	it('refuses an email another Player already has, so a regular does not become a duplicate', async () => {
		await addPlayer({ firstName: 'Ada', lastName: 'Lovelace', email: 'ada@example.com' });

		const result = await createCardRoom(env.DB).addPlayer(
			newPlayer({ firstName: 'Ada', lastName: 'King', email: 'ADA@example.com' }),
			now
		);

		expect(result).toEqual({
			ok: false,
			errors: { email: 'Ada Lovelace already has this email. Pick them from the search instead.' }
		});
	});

	it('allows two Players with the same name, since only an email identifies a Player', async () => {
		await addPlayer();

		const result = await createCardRoom(env.DB).addPlayer(newPlayer(), now);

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
