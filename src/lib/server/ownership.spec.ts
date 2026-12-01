import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { writer } from './db-write.js';
import { deleteNote, listNotes, listTracking, upsertNote, upsertTracking } from './notes.js';
import {
	createPlan,
	deletePlan,
	getPlan,
	getPlanSchedule,
	listPlans,
	parseNewPlan,
	parseScheduleChange,
	rebalancePlan,
	reschedulePlan,
	updatePlan
} from './plans.js';

const TODAY = '2026-11-27';
function newPlan(body: Record<string, unknown>) {
	const plan = parseNewPlan({ id: crypto.randomUUID(), ...body }, TODAY);
	if (typeof plan === 'string') throw new Error(plan);
	return plan;
}
import { getBookProgress, setChapterRead } from './progress.js';
import { requireUser } from './require-user.js';
import { eraseEncryptedData, getVaultRecord, upsertVaultRecord, validateVaultRecord } from './vault.js';

describe('requireUser (PS-1)', () => {
	it('throws 401 when no user is signed in', () => {
		expect(() => requireUser({ user: null })).toThrowError();
		try {
			requireUser({ user: null });
		} catch (err) {
			expect((err as { status: number }).status).toBe(401);
		}
	});
});

// Every test makes its own visitors, so no test depends on what an earlier one left behind.
const fixtureUsers: string[] = [];

async function visitors(n: number): Promise<string[]> {
	const ids = Array.from({ length: n }, (_, i) => `test-user-${i}-${crypto.randomUUID()}`);
	fixtureUsers.push(...ids);
	await writer().query(
		`INSERT INTO "user" (id, name, email, "emailVerified")
		 SELECT id, 'Visitor', id || '@example.test', TRUE FROM unnest($1::text[]) AS id`,
		[ids]
	);
	return ids;
}

afterAll(async () => {
	try {
		await writer().query('DELETE FROM "user" WHERE id = ANY($1::text[])', [fixtureUsers]);
	} finally {
		await writer().end();
	}
});

describe('per-visitor data isolation (PS-2, PS-3)', () => {
	it('isolates reading progress and reading plans between visitors', async () => {
		const [userA, userB] = await visitors(2);
		await setChapterRead(userA, 'gn', 1, true);
		const created = await createPlan(userA, newPlan({ templateId: 'bible-in-a-year', startDate: TODAY }));
		if (typeof created === 'string') throw new Error(created);

		expect(await getBookProgress(userA, 'gn')).toEqual([1]);
		expect(await getBookProgress(userB, 'gn')).toEqual([]);

		const [planA] = await listPlans(userA, TODAY);
		expect(planA.order).toBe('canonical');
		expect(planA.totalCount).toBe(1189);
		expect(planA.completedCount).toBe(1);
		expect(planA.today[0]).toMatchObject({ bookAbbrev: 'gn', chapter: 1, completed: true });
		expect(await listPlans(userB, TODAY)).toEqual([]);

		// A library plan at the reader's own length, started fresh: Genesis 1 (read before) stays unread in it.
		expect(
			parseNewPlan({ id: crypto.randomUUID(), templateId: 'bible-in-a-year', fresh: 'yes' }, TODAY)
		).toBeTypeOf('string');
		const fresh = await createPlan(
			userA,
			newPlan({
				templateId: 'bible-in-a-year',
				startDate: TODAY,
				pace: { kind: 'days', days: 730 },
				fresh: true
			})
		);
		if (typeof fresh === 'string') throw new Error(fresh);
		const freshPlan = await getPlan(userA, fresh.id, TODAY);
		expect(freshPlan?.completedCount).toBe(0);
		expect(freshPlan?.totalDays).toBe(730);
		expect(freshPlan?.templateId).toBe('bible-in-a-year');
		await deletePlan(userA, fresh.id);

		// Visitor B cannot read, pause, rebalance or delete visitor A's plan by its id.
		expect(await getPlan(userB, created.id, TODAY)).toBeNull();
		expect(await updatePlan(userB, created.id, TODAY, { status: 'paused' })).toBeNull();
		expect(await rebalancePlan(userB, created.id, TODAY)).toBeNull();
		expect(await getPlanSchedule(userB, created.id)).toBeNull();
		expect(
			await reschedulePlan(userB, created.id, TODAY, { readDays: 127, endDate: '2027-12-31' })
		).toBeNull();
		expect(await deletePlan(userB, created.id)).toBe(false);
		expect((await getPlanSchedule(userA, created.id))?.days).toHaveLength(365);
		expect(await getPlan(userA, created.id, TODAY)).not.toBeNull();
	});

	it('cascades deletion of visitor A without touching visitor B', async () => {
		const [userA, userB] = await visitors(2);
		await setChapterRead(userA, 'gn', 1, true);
		await createPlan(userA, newPlan({ templateId: 'bible-in-a-year', startDate: TODAY }));
		await setChapterRead(userB, 'jo', 3, true);
		expect(await getBookProgress(userA, 'gn')).toEqual([1]);
		await writer().query('DELETE FROM "user" WHERE id = $1', [userA]);

		expect(await getBookProgress(userA, 'gn')).toEqual([]);
		expect(await listPlans(userA, TODAY)).toEqual([]);
		expect(await getBookProgress(userB, 'jo')).toEqual([3]);
	});

	it('isolates wrapped vault keys per visitor and erases them cleanly', async () => {
		const [userA, userB] = await visitors(2);
		await setChapterRead(userB, 'jo', 3, true);
		const sampleRecord = validateVaultRecord({
			kdfAlgorithm: 'PBKDF2-HMAC-SHA-256',
			kdfIterations: 600_000,
			kdfSalt: 'AAAAAAAAAAAAAAAAAAAAAA',
			wrappedKeyPassphrase: 'sw1.AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBBBB',
			recoverySalt: 'CCCCCCCCCCCCCCCCCCCCCC',
			wrappedKeyRecovery: 'sw1.DDDDDDDDDDDDDDDD.EEEEEEEEEEEEEEEEEEEEEEEE',
			keyVersion: 1
		});
		expect(sampleRecord).not.toBeNull();

		await upsertVaultRecord(userB, sampleRecord!);
		expect(await getVaultRecord(userB)).toEqual(sampleRecord);
		expect(await getVaultRecord(userA)).toBeNull();

		await eraseEncryptedData(userB);
		expect(await getVaultRecord(userB)).toBeNull();
		expect(await getBookProgress(userB, 'jo')).toEqual([3]);
	});

	it('isolates encrypted notes, passage tracking, and rebalances plans cleanly', async () => {
		const [userA, userB] = await visitors(2);
		const noteId = crypto.randomUUID();
		const saved = await upsertNote(userB, {
			id: noteId,
			bookAbbrev: 'jo',
			chapter: 3,
			verseStart: 16,
			verseEnd: 16,
			bodyEnc: 'sw1.AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBBBB'
		});
		expect(saved?.id).toBe(noteId);

		// Visitor A cannot delete or read Visitor B's note.
		expect(await deleteNote(userA, noteId)).toBe(false);
		expect(await listNotes(userA)).toEqual([]);
		expect(await listNotes(userB)).toHaveLength(1);

		await upsertTracking(userB, {
			bookAbbrev: 'jo',
			chapter: 3,
			verseStart: 16,
			verseEnd: 16,
			status: 'studying',
			priority: 'high'
		});
		expect(await listTracking(userA)).toEqual([]);
		expect(await listTracking(userB)).toHaveLength(1);

		const first = await createPlan(
			userB,
			// Started weeks ago and not read since, so it is behind.
			{ ...newPlan({ templateId: 'old-and-new' }), startDate: '2026-11-01' }
		);
		const second = await createPlan(
			userB,
			newPlan({
				books: ['sl', 'pv'],
				order: 'canonical',
				pace: { kind: 'perDay', perDay: 3 },
				readDays: 0b0111110
			})
		);
		if (typeof first === 'string' || typeof second === 'string') throw new Error('plan not created');

		// Several plans run at once.
		const plans = await listPlans(userB, TODAY);
		expect(plans.map((p) => p.id).sort()).toEqual([first.id, second.id].sort());

		// Far behind: Today lists the first 40 and counts the rest instead of dropping them silently.
		const behind = plans.find((p) => p.id === first.id)!;
		expect(behind.overdueCount).toBeGreaterThan(40);
		expect(behind.today).toHaveLength(40);
		expect(behind.today.length + behind.todayMore).toBeGreaterThanOrEqual(behind.overdueCount);

		const rebalanced = await rebalancePlan(userB, first.id, TODAY);
		expect(rebalanced?.rescheduled).toBeGreaterThan(1000);
		const after = await getPlan(userB, first.id, TODAY);
		expect(after?.overdueCount).toBe(0);

		// A weekday-only plan never schedules a weekend.
		const custom = await getPlan(userB, second.id, TODAY);
		expect(custom?.books).toEqual(['sl', 'pv']);
		expect(custom?.totalCount).toBe(181);
		for (const item of [...(custom?.today ?? []), ...(custom?.upcoming ?? [])]) {
			expect([0, 6]).not.toContain(new Date(`${item.scheduledDate}T00:00:00Z`).getUTCDay());
		}

		// New reading days and finish date lay the unread chapters out again, weekends only.
		const weekends = 0b1000001;
		expect(parseScheduleChange({ readDays: 0, endDate: '2027-06-01' }, TODAY)).toBeTypeOf('string');
		expect(parseScheduleChange({ readDays: weekends, endDate: '2026-11-01' }, TODAY)).toBeTypeOf('string');
		expect(
			await reschedulePlan(userB, second.id, TODAY, { readDays: weekends, endDate: '2026-11-29' })
		).toMatch(/chapters a reading day/);
		const moved = await reschedulePlan(userB, second.id, TODAY, {
			readDays: weekends,
			endDate: '2027-06-01'
		});
		if (!moved || typeof moved === 'string') throw new Error(String(moved));
		expect(moved.rescheduled).toBe(181);
		expect(moved.targetEndDate <= '2027-06-01').toBe(true);
		const full = await getPlanSchedule(userB, second.id);
		expect(full?.days.flatMap((d) => d.items)).toHaveLength(181);
		for (const day of full?.days ?? []) {
			expect([0, 6]).toContain(new Date(`${day.date}T00:00:00Z`).getUTCDay());
		}
		const rescheduled = await getPlan(userB, second.id, TODAY);
		expect(rescheduled?.readDays).toBe(weekends);
		expect(rescheduled?.bookCounts.sl).toEqual({ read: 0, total: 150, firstUnread: 1 });

		expect(await updatePlan(userB, second.id, TODAY, { status: 'paused' })).toEqual({});
		expect((await getPlan(userB, second.id, TODAY))?.today).toEqual([]);
		expect(await deletePlan(userB, second.id)).toBe(true);
	});
});

describe("a calendar that reads a chapter twice (M'Cheyne)", () => {
	const user = `test-user-c-${crypto.randomUUID()}`;

	beforeAll(async () => {
		await writer().query(
			`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, 'Visitor C', $2, TRUE)`,
			[user, `${user}@example.test`]
		);
	});

	afterAll(async () => {
		await writer().query('DELETE FROM "user" WHERE id = $1', [user]);
	});

	it('stores both readings and counts one at a time', async () => {
		// Read before the plan starts: counts toward the first reading of Matthew 1 only.
		await setChapterRead(user, 'mt', 1, true);
		const plan = newPlan({ templateId: 'mcheyne', startDate: TODAY });
		expect(plan.schedule).toHaveLength(365);
		const created = await createPlan(user, plan);
		if (typeof created === 'string') throw new Error(created);
		expect(created.totalCount).toBe(1599);

		let detail = await getPlan(user, created.id, TODAY);
		expect(detail?.totalDays).toBe(365);
		expect(detail?.completedCount).toBe(1);
		expect(detail?.bookCounts.mt).toMatchObject({ read: 1, total: 56 });
		expect(detail?.today.map((i) => `${i.bookAbbrev} ${i.chapter} ${i.completed}`)).toEqual([
			'gn 1 false',
			'mt 1 true',
			'ed 1 false',
			'atos 1 false'
		]);

		// Marking Acts 1 completes its first reading; marking it again, the second.
		await setChapterRead(user, 'atos', 1, true);
		detail = await getPlan(user, created.id, TODAY);
		expect(detail?.bookCounts.atos).toMatchObject({ read: 1, total: 56 });
		await setChapterRead(user, 'atos', 1, true);
		expect((await getPlan(user, created.id, TODAY))?.bookCounts.atos).toMatchObject({ read: 2, total: 56 });

		// Unmarking takes back the reading marked last.
		await setChapterRead(user, 'atos', 1, false);
		detail = await getPlan(user, created.id, TODAY);
		expect(detail?.bookCounts.atos).toMatchObject({ read: 1, total: 56 });
		expect(detail?.today.find((i) => i.bookAbbrev === 'atos')?.completed).toBe(true);
	});
});
