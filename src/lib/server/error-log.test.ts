import { describe, expect, it } from 'vitest';
import type { NewLogEntry } from './cardroom/index.ts';
import { logServerError } from './error-log.ts';

const now = new Date('2026-12-10T18:00:00Z');

function recorder() {
	const entries: NewLogEntry[] = [];
	return { entries, record: async (entry: NewLogEntry) => void entries.push(entry) };
}

describe('logServerError', () => {
	it('records a system error with the method, path and error message', async () => {
		const log = recorder();

		await logServerError(
			log.record,
			new Error('D1_ERROR: no such table: tournaments'),
			{ method: 'GET', pathname: '/tournaments/5', params: { id: '5' } },
			now
		);

		expect(log.entries).toEqual([
			{
				at: now,
				kind: 'system',
				level: 'error',
				message: 'Server error on GET /tournaments/5: D1_ERROR: no such table: tournaments'
			}
		]);
	});

	it('leaves the stack out', async () => {
		const log = recorder();
		const error = new Error('boom');

		await logServerError(log.record, error, { method: 'POST', pathname: '/admin', params: {} }, now);

		expect(log.entries[0].message).toBe('Server error on POST /admin: boom');
		expect(log.entries[0].message).not.toContain('at ');
	});

	it('leaves a cancel token out of the path', async () => {
		const log = recorder();

		await logServerError(
			log.record,
			new Error('boom'),
			{ method: 'GET', pathname: '/cancel/s3cr3t-t0ken', params: { token: 's3cr3t-t0ken' } },
			now
		);

		expect(log.entries[0].message).toBe('Server error on GET /cancel/[token]: boom');
	});

	it('records something thrown that is not an Error', async () => {
		const log = recorder();

		await logServerError(log.record, 'just a string', { method: 'GET', pathname: '/', params: {} }, now);

		expect(log.entries[0].message).toBe('Server error on GET /: just a string');
	});

	it('shortens a very long error message', async () => {
		const log = recorder();

		await logServerError(log.record, new Error('x'.repeat(2000)), { method: 'GET', pathname: '/', params: {} }, now);

		expect(log.entries[0].message.length).toBeLessThanOrEqual(500);
		expect(log.entries[0].message.endsWith('…')).toBe(true);
	});

	it("doesn't throw when the entry can't be recorded", async () => {
		const failing = async () => {
			throw new Error('D1 is down');
		};

		await expect(
			logServerError(failing, new Error('boom'), { method: 'GET', pathname: '/', params: {} }, now)
		).resolves.toBeUndefined();
	});
});
