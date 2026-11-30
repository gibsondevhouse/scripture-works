import { afterAll, describe, expect, it } from 'vitest';
import { writer } from '#lib/server/db-write.js';
import { POST } from './+server.js';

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
