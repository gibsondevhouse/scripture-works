import { afterAll, describe, expect, it } from 'vitest';
import { writer } from '#lib/server/db-write.js';
import { GET, POST } from './+server.js';

// Needs the local database (`npm run db:up`), like ownership.spec.ts.

const ENVELOPE = 'sw1.AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBBBB';
const users = [`test-user-${crypto.randomUUID()}`, `test-user-${crypto.randomUUID()}`];

afterAll(async () => {
	try {
		await writer().query('DELETE FROM "user" WHERE id = ANY($1::text[])', [users]);
	} finally {
		await writer().end();
	}
});

await writer().query(
	`INSERT INTO "user" (id, name, email, "emailVerified")
	 SELECT id, 'Visitor', id || '@example.test', TRUE FROM unnest($1::text[]) AS id`,
	[users]
);

function post(userId: string, body: unknown) {
	const event = {
		locals: { user: { id: userId } },
		request: new Request('http://localhost/api/tracking', { method: 'POST', body: JSON.stringify(body) })
	};
	return POST(event as unknown as Parameters<typeof POST>[0]);
}

function get(userId: string, query = '') {
	const url = new URL(`http://localhost/api/tracking${query}`);
	const event = {
		locals: { user: { id: userId } },
		url
	};
	return GET(event as unknown as Parameters<typeof GET>[0]);
}

const passage = {
	bookAbbrev: 'jo',
	chapter: 3,
	verseStart: 16,
	verseEnd: 16,
	status: 'studying',
	priority: 'high'
};

describe('POST /api/tracking (CC-001-15)', () => {
	it('rejects malformed optional fields with 400 instead of coercing them', async () => {
		const [a] = users;
		await expect(post(a, { ...passage, status: 'done' })).rejects.toMatchObject({ status: 400 });
		await expect(post(a, { ...passage, priority: 7 })).rejects.toMatchObject({ status: 400 });
		await expect(post(a, { ...passage, id: 42 })).rejects.toMatchObject({ status: 400 });
		await expect(post(a, { ...passage, id: 'not-a-uuid' })).rejects.toMatchObject({ status: 400 });
		await expect(post(a, { ...passage, tagsEnc: 42 })).rejects.toMatchObject({ status: 400 });
	});

	it('clears tags on an explicit null and keeps them when left out', async () => {
		const [a] = users;
		await post(a, { ...passage, tagsEnc: ENVELOPE });
		const kept = await (await post(a, passage)).json();
		expect(kept.item.tagsEnc).toBe(ENVELOPE);
		const cleared = await (await post(a, { ...passage, tagsEnc: null })).json();
		expect(cleared.item.tagsEnc).toBeNull();
	});

	it("never stores a client id, so another visitor's row id neither collides nor leaks", async () => {
		const [a, b] = users;
		const mine = await (await post(a, passage)).json();
		const res = await post(b, { ...passage, id: mine.item.id });
		expect(res.status).toBe(200);
		const theirs = await res.json();
		expect(theirs.item.id).not.toBe(mine.item.id);
	});
});

describe('GET /api/tracking?book=...&chapter=...', () => {
	it('returns only verse-level tracking rows for the requested chapter and user', async () => {
		const [a, b] = users;
		await post(a, { ...passage, chapter: 1, verseStart: 1, verseEnd: 1, status: 'reading' });
		await post(a, {
			...passage,
			chapter: 3,
			verseStart: 0,
			verseEnd: 0,
			status: 'studying',
			priority: 'none'
		});
		await post(b, { ...passage, chapter: 3, verseStart: 17, verseEnd: 17, status: 'revisit' });

		const res = await get(a, '?book=jo&chapter=3');
		expect(res.status).toBe(200);
		const data = await res.json();
		expect(
			data.items.every(
				(item: { chapter: number; verseStart: number }) => item.chapter === 3 && item.verseStart > 0
			)
		).toBe(true);
		expect(data.items.some((item: { verseStart: number }) => item.verseStart === 16)).toBe(true);
		expect(data.items.some((item: { verseStart: number }) => item.verseStart === 17)).toBe(false);
	});

	it('rejects partial or invalid book/chapter query params with 400', async () => {
		const [a] = users;
		await expect(get(a, '?book=jo')).rejects.toMatchObject({ status: 400 });
		await expect(get(a, '?chapter=3')).rejects.toMatchObject({ status: 400 });
		await expect(get(a, '?book=xx&chapter=1')).rejects.toMatchObject({ status: 400 });
		await expect(get(a, '?book=jo&chapter=99')).rejects.toMatchObject({ status: 400 });
	});
});
