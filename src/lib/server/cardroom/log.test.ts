import { env } from 'cloudflare:test';
import { describe, expect, it } from 'vitest';
import { createCardRoom, type NewLogEntry, type TournamentFields } from './index.ts';
import { adminEntry, logStatement, logStatementIfChanged } from './log.ts';
import { ADMIN } from '../../../test/admin.ts';

const room = () => createCardRoom(env.DB);

function tournamentFields(name: string): TournamentFields {
	return {
		name,
		startsAt: '2026-12-18T19:00',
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
		countsTowardLeaderboard: true
	};
}

async function createTournament(name = 'Friday Deep Stack') {
	const result = await room().createTournament(tournamentFields(name), minute(0), ADMIN);
	if (!result.ok) throw new Error('expected a Draft');
	return result.tournament.id;
}

async function addPlayer(firstName: string, lastName: string) {
	const result = await room().addPlayer({ firstName, lastName, email: '' }, minute(0), ADMIN);
	if (!result.ok) throw new Error('expected a Player');
	return result.player.id;
}

/** The test's own entries, leaving out those its setup recorded. */
async function entriesWith(message: string) {
	return (await room().listLog({ limit: 50 })).entries.filter((e) => e.message === message);
}

/** One entry a minute from 18:00 UTC on Dec 1, 2026. */
function minute(n: number): Date {
	return new Date(Date.UTC(2026, 11, 1, 18, n));
}

function entry(overrides: Partial<NewLogEntry> = {}): NewLogEntry {
	return { at: minute(0), kind: 'system', message: 'Something happened.', ...overrides };
}

/** Records `count` entries, a minute apart, with messages "Entry 0", "Entry 1", ... */
async function recordMany(count: number, overrides: Partial<NewLogEntry> = {}) {
	for (let i = 0; i < count; i++) {
		await room().record(entry({ at: minute(i), message: `Entry ${i}`, ...overrides }));
	}
}

const messages = (page: { entries: { message: string }[] }) => page.entries.map((e) => e.message);

describe('record', () => {
	it('stores an entry with everything it was given', async () => {
		const tournamentId = await createTournament();
		const playerId = await addPlayer('Ada', 'Lovelace');
		const relatedPlayerId = await addPlayer('Alan', 'Turing');
		await room().record({
			at: new Date('2026-12-01T18:30:00Z'),
			kind: 'admin',
			level: 'warning',
			actor: 'admin@example.com',
			message: 'Cancelled Thursday Night Hold\'em.',
			tournamentId,
			playerId,
			relatedPlayerId
		});

		expect(await entriesWith("Cancelled Thursday Night Hold'em.")).toEqual([
			{
				id: expect.any(Number),
				at: '2026-12-01T18:30:00.000Z',
				kind: 'admin',
				level: 'warning',
				actor: 'admin@example.com',
				message: "Cancelled Thursday Night Hold'em.",
				tournamentId,
				playerId,
				relatedPlayerId
			}
		]);
	});

	it('defaults to level info, with no actor and no links', async () => {
		await room().record({ at: minute(0), kind: 'system', message: 'Email run: sent 1, failed 0.' });

		const [stored] = (await room().listLog({ limit: 50 })).entries;
		expect(stored).toMatchObject({
			level: 'info',
			actor: null,
			tournamentId: null,
			playerId: null,
			relatedPlayerId: null
		});
	});

	it('can be written in the same batch as the change it describes', async () => {
		await env.DB.batch([logStatement(env.DB, entry({ message: 'Batched.' }))]);

		expect(messages(await room().listLog({ limit: 50 }))).toEqual(['Batched.']);
	});

	it('can be written only when the statement before it in the batch changed something', async () => {
		const id = (
			await env.DB.prepare(`INSERT INTO series (number) VALUES (1) RETURNING id`).first<{ id: number }>()
		)!.id;
		const end = () => env.DB.prepare(`UPDATE series SET ended_at = 'x' WHERE id = ? AND ended_at IS NULL`).bind(id);

		await env.DB.batch([end(), logStatementIfChanged(env.DB, entry({ message: 'Ended.' }))]);
		await env.DB.batch([end(), logStatementIfChanged(env.DB, entry({ message: 'Ended again.' }))]);

		expect(messages(await room().listLog({ limit: 50 }))).toEqual(['Ended.']);
	});
});

describe('adminEntry', () => {
	it('is an info entry by the acting Admin, with its links', () => {
		const at = minute(0);
		expect(adminEntry(at, 'admin@example.com', 'Published Tournament.', { tournamentId: 4 })).toEqual({
			at,
			kind: 'admin',
			level: 'info',
			actor: 'admin@example.com',
			message: 'Published Tournament.',
			tournamentId: 4
		});
	});
});

describe('listLog', () => {
	it('lists the newest entries first', async () => {
		await recordMany(3);

		expect(messages(await room().listLog({ limit: 50 }))).toEqual(['Entry 2', 'Entry 1', 'Entry 0']);
	});

	it('orders entries made at the same moment newest first by the order they were recorded', async () => {
		await room().record(entry({ message: 'First' }));
		await room().record(entry({ message: 'Second' }));

		expect(messages(await room().listLog({ limit: 50 }))).toEqual(['Second', 'First']);
	});

	it('filters by kind', async () => {
		await room().record(entry({ at: minute(0), kind: 'admin', message: 'Admin' }));
		await room().record(entry({ at: minute(1), kind: 'player', message: 'Player' }));
		await room().record(entry({ at: minute(2), kind: 'system', message: 'System' }));

		expect(messages(await room().listLog({ kind: 'player', limit: 50 }))).toEqual(['Player']);
		expect(messages(await room().listLog({ kind: 'admin', limit: 50 }))).toEqual(['Admin']);
	});

	it('filters by minimum level', async () => {
		await room().record(entry({ at: minute(0), level: 'info', message: 'Info' }));
		await room().record(entry({ at: minute(1), level: 'warning', message: 'Warning' }));
		await room().record(entry({ at: minute(2), level: 'error', message: 'Error' }));

		expect(messages(await room().listLog({ minLevel: 'info', limit: 50 }))).toEqual([
			'Error',
			'Warning',
			'Info'
		]);
		expect(messages(await room().listLog({ minLevel: 'warning', limit: 50 }))).toEqual([
			'Error',
			'Warning'
		]);
		expect(messages(await room().listLog({ minLevel: 'error', limit: 50 }))).toEqual(['Error']);
	});

	it('searches the message and the actor, ignoring case', async () => {
		await room().record(entry({ at: minute(0), message: 'Published Friday Deepstack.' }));
		await room().record(entry({ at: minute(1), actor: 'pat@example.com', message: 'Edited a Player.' }));
		await room().record(entry({ at: minute(2), message: 'Something else.' }));

		expect(messages(await room().listLog({ query: 'deepSTACK', limit: 50 }))).toEqual([
			'Published Friday Deepstack.'
		]);
		expect(messages(await room().listLog({ query: 'PAT@', limit: 50 }))).toEqual(['Edited a Player.']);
	});

	it('matches % and _ in a search literally', async () => {
		await room().record(entry({ at: minute(0), message: 'Raised the cap 100%.' }));
		await room().record(entry({ at: minute(1), message: 'Raised the cap 1000.' }));

		expect(messages(await room().listLog({ query: '0%', limit: 50 }))).toEqual(['Raised the cap 100%.']);
		expect(messages(await room().listLog({ query: '_', limit: 50 }))).toEqual([]);
	});

	it('ignores a blank search', async () => {
		await recordMany(2);

		expect(messages(await room().listLog({ query: '   ', limit: 50 }))).toHaveLength(2);
	});

	it('combines its filters', async () => {
		await room().record(entry({ at: minute(0), kind: 'admin', level: 'error', message: 'Admin error' }));
		await room().record(entry({ at: minute(1), kind: 'system', level: 'error', message: 'System error' }));
		await room().record(entry({ at: minute(2), kind: 'system', level: 'info', message: 'System info' }));

		expect(
			messages(await room().listLog({ kind: 'system', minLevel: 'warning', query: 'system', limit: 50 }))
		).toEqual(['System error']);
	});

	describe('paging', () => {
		it('returns at most `limit` entries, with a cursor to the older ones', async () => {
			await recordMany(5);

			const page = await room().listLog({ limit: 2 });
			expect(messages(page)).toEqual(['Entry 4', 'Entry 3']);
			expect(page.newer).toBeNull();
			expect(page.older).toEqual({ at: minute(3).toISOString(), id: page.entries[1].id });
		});

		it('pages back through older entries and forward again through newer ones', async () => {
			await recordMany(5);
			const log = room();

			const first = await log.listLog({ limit: 2 });
			const second = await log.listLog({ before: first.older!, limit: 2 });
			expect(messages(second)).toEqual(['Entry 2', 'Entry 1']);
			expect(second.newer).not.toBeNull();
			expect(second.older).not.toBeNull();

			const last = await log.listLog({ before: second.older!, limit: 2 });
			expect(messages(last)).toEqual(['Entry 0']);
			expect(last.older).toBeNull();

			const back = await log.listLog({ after: last.newer!, limit: 2 });
			expect(messages(back)).toEqual(['Entry 2', 'Entry 1']);

			const top = await log.listLog({ after: back.newer!, limit: 2 });
			expect(messages(top)).toEqual(['Entry 4', 'Entry 3']);
			expect(top.newer).toBeNull();
		});

		it('pages through entries made at the same moment without skipping or repeating any', async () => {
			for (let i = 0; i < 3; i++) await room().record(entry({ message: `Same ${i}` }));

			const first = await room().listLog({ limit: 2 });
			const second = await room().listLog({ before: first.older!, limit: 2 });
			expect([...messages(first), ...messages(second)]).toEqual(['Same 2', 'Same 1', 'Same 0']);
		});

		it('keeps its filters while paging', async () => {
			for (let i = 0; i < 6; i++) {
				await room().record(
					entry({ at: minute(i), kind: i % 2 === 0 ? 'admin' : 'system', message: `Entry ${i}` })
				);
			}

			const first = await room().listLog({ kind: 'admin', limit: 2 });
			expect(messages(first)).toEqual(['Entry 4', 'Entry 2']);
			const second = await room().listLog({ kind: 'admin', before: first.older!, limit: 2 });
			expect(messages(second)).toEqual(['Entry 0']);
			expect(second.older).toBeNull();
		});

		it('has no older cursor when the page holds exactly the last entries', async () => {
			await recordMany(2);

			expect((await room().listLog({ limit: 2 })).older).toBeNull();
		});
	});
});

describe('links', () => {
	it('leaves out a Tournament that has since been deleted, keeping the Player links', async () => {
		const tournamentId = await createTournament();
		const playerId = await addPlayer('Ada', 'Lovelace');
		const relatedPlayerId = await addPlayer('Alan', 'Turing');
		await room().record(entry({ message: 'Linked.', tournamentId, playerId, relatedPlayerId }));

		await env.DB.prepare('DELETE FROM tournaments WHERE id = ?').bind(tournamentId).run();

		expect(await entriesWith('Linked.')).toEqual([
			expect.objectContaining({ tournamentId: null, playerId, relatedPlayerId })
		]);
	});

	it('leaves out a Player merged away, keeping the Tournament and other Player links', async () => {
		const tournamentId = await createTournament();
		const duplicate = await addPlayer('Ada', 'L');
		const survivor = await addPlayer('Ada', 'Lovelace');
		const other = await addPlayer('Alan', 'Turing');
		await room().record(entry({ message: 'Linked.', tournamentId, playerId: duplicate, relatedPlayerId: other }));

		await room().mergePlayers(duplicate, survivor, minute(1), ADMIN);

		expect(await entriesWith('Linked.')).toEqual([
			expect.objectContaining({ tournamentId, playerId: null, relatedPlayerId: other })
		]);
	});

	it('leaves out an other Player that has since been deleted, keeping the rest', async () => {
		const tournamentId = await createTournament();
		const playerId = await addPlayer('Ada', 'Lovelace');
		const relatedPlayerId = await addPlayer('Alan', 'Turing');
		await room().record(entry({ message: 'Linked.', tournamentId, playerId, relatedPlayerId }));

		await env.DB.prepare('DELETE FROM players WHERE id = ?').bind(relatedPlayerId).run();

		expect(await entriesWith('Linked.')).toEqual([
			expect.objectContaining({ tournamentId, playerId, relatedPlayerId: null })
		]);
	});

	it('keeps the ids as stored, so a link never points at a different row', async () => {
		await room().record(entry({ message: 'Never existed.', tournamentId: 9999, playerId: 9998, relatedPlayerId: 9997 }));

		expect(await entriesWith('Never existed.')).toEqual([
			expect.objectContaining({ tournamentId: null, playerId: null, relatedPlayerId: null })
		]);
		const stored = await env.DB.prepare(
			`SELECT tournament_id, player_id, related_player_id FROM log_entries WHERE message = 'Never existed.'`
		).first();
		expect(stored).toEqual({ tournament_id: 9999, player_id: 9998, related_player_id: 9997 });
	});
});

describe('pruneLog', () => {
	it('deletes entries older than 90 days and keeps the rest', async () => {
		const now = new Date('2027-03-01T12:00:00Z');
		const day = 24 * 60 * 60 * 1000;
		await room().record(entry({ at: new Date(now.getTime() - 90 * day - 1), message: 'Too old' }));
		await room().record(entry({ at: new Date(now.getTime() - 90 * day), message: 'Exactly 90 days' }));
		await room().record(entry({ at: new Date(now.getTime() - day), message: 'Yesterday' }));

		expect(await room().pruneLog(now)).toBe(1);
		expect(messages(await room().listLog({ limit: 50 }))).toEqual(['Yesterday', 'Exactly 90 days']);
	});
});
