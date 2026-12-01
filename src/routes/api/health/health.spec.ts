import { afterAll, describe, expect, it, vi } from 'vitest';
import { db } from '#lib/server/db.js';
import { GET } from './+server.js';

// Needs the local database (`npm run db:up`), seeded.

afterAll(async () => {
	await db().end();
});

function call() {
	const headers: Record<string, string> = {};
	const event = { setHeaders: (h: Record<string, string>) => Object.assign(headers, h) };
	return Promise.resolve(GET(event as unknown as Parameters<typeof GET>[0])).then(async (res) => ({
		status: res.status,
		body: await res.json(),
		cache: headers['cache-control']
	}));
}

describe('GET /api/health', () => {
	it('answers ok when the library is whole', async () => {
		const { status, body, cache } = await call();
		expect(status).toBe(200);
		expect(body).toEqual({ status: 'ok', corpusTranslations: 10, echoesSeeded: true, vectorExtension: true });
		expect(cache).toBe('no-store');
	});

	it('answers 503 with no detail when the library cannot be reached', async () => {
		const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
		const down = vi
			.spyOn(db(), 'query')
			.mockRejectedValue(new Error('password authentication failed') as never);
		try {
			const { status, body } = await call();
			expect(status).toBe(503);
			expect(body).toEqual({ status: 'down' });
			expect(quiet.mock.calls.flat().join(' ')).not.toContain('password');
		} finally {
			down.mockRestore();
			quiet.mockRestore();
		}
	});

	it('answers 503 when a text is missing', async () => {
		const short = vi
			.spyOn(db(), 'query')
			.mockResolvedValue({ rows: [{ translations: 9, echoes: true, vector: true }] } as never);
		try {
			const { status, body } = await call();
			expect(status).toBe(503);
			expect(body.status).toBe('degraded');
			expect(body.corpusTranslations).toBe(9);
		} finally {
			short.mockRestore();
		}
	});
});
