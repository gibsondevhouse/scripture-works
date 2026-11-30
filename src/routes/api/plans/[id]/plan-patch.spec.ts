import { afterAll, describe, expect, it } from 'vitest';
import { writer } from '#lib/server/db-write.js';
import { createPlan, getPlan, parseNewPlan } from '#lib/server/plans.js';
import { PATCH } from './+server.js';

// Needs the local database (`npm run db:up`), like ownership.spec.ts.

const TODAY = new Date().toISOString().slice(0, 10);
const user = `test-user-${crypto.randomUUID()}`;

afterAll(async () => {
	try {
		await writer().query('DELETE FROM "user" WHERE id = $1', [user]);
	} finally {
		await writer().end();
	}
});

await writer().query(
	`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, 'Visitor', $2, TRUE)`,
	[user, `${user}@example.test`]
);

async function newPlan(): Promise<string> {
	const parsed = parseNewPlan(
		{ id: crypto.randomUUID(), books: ['sl'], order: 'canonical', pace: { kind: 'perDay', perDay: 1 } },
		TODAY
	);
	if (typeof parsed === 'string') throw new Error(parsed);
	const created = await createPlan(user, parsed);
	if (typeof created === 'string') throw new Error(created);
	return created.id;
}

function patch(id: string, body: unknown) {
	const event = {
		locals: { user: { id: user } },
		params: { id },
		request: new Request(`http://localhost/api/plans/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
	};
	return PATCH(event as unknown as Parameters<typeof PATCH>[0]);
}

describe('PATCH /api/plans/[id] (CC-001-17)', () => {
	it('checks the whole request before writing anything', async () => {
		const id = await newPlan();
		await expect(patch(id, { status: 'paused', titleEnc: 'not an envelope' })).rejects.toMatchObject({
			status: 400
		});
		await expect(
			patch(id, { status: 'paused', schedule: { readDays: 0, endDate: '2099-01-01' } })
		).rejects.toMatchObject({ status: 400 });
		await expect(patch(id, { status: 'paused', rebalance: 'yes' })).rejects.toMatchObject({ status: 400 });
		await expect(patch(id, { status: 'paused', extra: 1 })).rejects.toMatchObject({ status: 400 });
		expect((await getPlan(user, id, TODAY))?.status).toBe('active');
	});

	it('rolls back the status change when the new schedule is refused', async () => {
		const id = await newPlan();
		const tooSoon = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
		await expect(
			patch(id, { status: 'paused', today: TODAY, schedule: { readDays: 127, endDate: tooSoon } })
		).rejects.toMatchObject({ status: 400 });
		expect((await getPlan(user, id, TODAY))?.status).toBe('active');
	});

	it('applies status and title together', async () => {
		const id = await newPlan();
		const res = await patch(id, {
			status: 'paused',
			titleEnc: 'sw1.AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBBBB'
		});
		expect(await res.json()).toEqual({ ok: true });
		const plan = await getPlan(user, id, TODAY);
		expect(plan?.status).toBe('paused');
		expect(plan?.titleEnc).not.toBeNull();
	});

	it('answers 404 for a plan that is not the visitor’s', async () => {
		await expect(patch(crypto.randomUUID(), { status: 'paused' })).rejects.toMatchObject({ status: 404 });
	});
});
