import { afterAll, describe, expect, it } from 'vitest';
import { writer } from '#lib/server/db-write.js';
import { GET } from './+server.js';

function get(query: string) {
	const event = { locals: { user: { id: 'nobody' } }, url: new URL(`http://localhost/api/notes?${query}`) };
	return GET(event as unknown as Parameters<typeof GET>[0]);
}

// The cursor cases reach the local database (`npm run db:up`), like study-tools.spec.ts.
afterAll(async () => {
	await writer().end();
});

describe('GET /api/notes (CC-001-20)', () => {
	it('refuses a book without a chapter, or a chapter without a book, before any query', async () => {
		await expect(get('book=gn')).rejects.toMatchObject({ status: 400 });
		await expect(get('chapter=1')).rejects.toMatchObject({ status: 400 });
		await expect(get('book=gn&chapter=99')).rejects.toMatchObject({ status: 400 });
	});
});

describe('GET /api/notes export (CC-003-01)', () => {
	const ID = '11111111-1111-4111-8111-111111111111';
	const after = (stamp: string) => `export=1&after=${encodeURIComponent(`${stamp}|${ID}`)}`;

	it('only pages in export mode, and only over every note', async () => {
		await expect(get(after('2026-11-30 10:00:00+00').replace('export=1&', ''))).rejects.toMatchObject({
			status: 400
		});
		await expect(get('export=yes')).rejects.toMatchObject({ status: 400 });
		await expect(get('export=1&book=gn&chapter=1')).rejects.toMatchObject({ status: 400 });
		await expect(get('export=1&after=nope')).rejects.toMatchObject({ status: 400 });
	});

	it('answers a real cursor, and the first page, with a page and no error', async () => {
		for (const query of ['export=1', after('2026-11-30 10:00:00.123456+00')]) {
			const res = await get(query);
			expect(res.status).toBe(200);
			expect(await res.json()).toEqual({ notes: [], next: null });
		}
	});

	it('refuses a well-shaped cursor for a moment that cannot exist with 400, not 500', async () => {
		await expect(get(after('2026-99-99 99:99:99+00'))).rejects.toMatchObject({ status: 400 });
		await expect(get(after('2026-02-30 10:00:00+00'))).rejects.toMatchObject({ status: 400 });
		await expect(get(after('2026-11-30 10:00:00+99'))).rejects.toMatchObject({ status: 400 });
	});

	it('gives the recent list one page and no cursor', async () => {
		const res = await get('');
		expect(await res.json()).toEqual({ notes: [] });
	});
});
