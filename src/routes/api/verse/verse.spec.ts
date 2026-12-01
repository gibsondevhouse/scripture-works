import { afterAll, describe, expect, it } from 'vitest';
import { db } from '#lib/server/db.js';
import { VERSE_TEXT_SPAN, type VerseText } from '#lib/server/bible.js';
import { GET } from './+server.js';

// Needs the local database (`npm run db:up`), like lineage.spec.ts.

afterAll(async () => {
	await db().end();
});

async function get(query: string): Promise<{ status: number; body: VerseText | null }> {
	const event = { url: new URL(`http://localhost/api/verse${query}`), setHeaders: () => {} };
	try {
		const response = await GET(event as unknown as Parameters<typeof GET>[0]);
		return { status: response.status, body: await response.json() };
	} catch (thrown) {
		const status = (thrown as { status?: number }).status;
		if (typeof status !== 'number') throw thrown;
		return { status, body: null };
	}
}

describe('GET /api/verse', () => {
	it('gives one verse in the BSB', async () => {
		const { status, body } = await get('?b=jo&c=3&v=16');
		expect(status).toBe(200);
		expect(body).toMatchObject({ book: 'jo', chapter: 3, verse: 16, end: 16, textId: 'bsb' });
		expect(body!.text).toContain('For God so loved the world');
	});

	it('gives a short run of verses, and cuts a long one', async () => {
		const short = (await get('?b=gn&c=22&v=1&e=2')).body!;
		expect(short.end).toBe(2);
		expect(short.text).toContain('Abraham');
		const long = (await get('?b=gn&c=22&v=1&e=14')).body!;
		expect(long.end).toBe(VERSE_TEXT_SPAN);
	});

	it('refuses what is not a verse', async () => {
		for (const query of [
			'',
			'?b=jo&c=3',
			'?b=zz&c=1&v=1',
			'?b=jo&c=22&v=1',
			'?b=jo&c=3&v=0',
			'?b=jo&c=3&v=5&e=4',
			'?b=jo&c=3&v=1.5',
			'?b=jo&c=3&v=1&x=1',
			'?b=jo&b=gn&c=3&v=1'
		]) {
			expect((await get(query)).status, query).toBe(400);
		}
		expect((await get('?b=jo&c=3&v=99')).status).toBe(404);
	});
});
