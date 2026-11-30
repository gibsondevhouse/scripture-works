import { afterAll, describe, expect, it } from 'vitest';
import { writer } from './db-write.js';
import { listNotes, listTracking, upsertNote, upsertTracking } from './notes.js';
import { MAX_PLANS, createPlan, getPlan, parseNewPlan, reschedulePlan, updatePlan } from './plans.js';
import { getBookProgress, setChapterRead } from './progress.js';
import { validateVaultRecord } from './vault.js';

// Needs the local database (`npm run db:up`), like ownership.spec.ts.

const TODAY = '2026-11-27';
const ENVELOPE = 'sw1.AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBBBB';
const fixtureUsers: string[] = [];

async function visitor(): Promise<string> {
	const id = `test-user-${crypto.randomUUID()}`;
	fixtureUsers.push(id);
	await writer().query(
		`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, 'Visitor', $2, TRUE)`,
		[id, `${id}@example.test`]
	);
	return id;
}

async function plan(userId: string, body: Record<string, unknown>) {
	const parsed = parseNewPlan({ id: crypto.randomUUID(), startDate: TODAY, ...body }, TODAY);
	if (typeof parsed === 'string') throw new Error(parsed);
	const created = await createPlan(userId, parsed);
	if (typeof created === 'string') throw new Error(created);
	return created.id;
}

afterAll(async () => {
	try {
		await writer().query('DELETE FROM "user" WHERE id = ANY($1::text[])', [fixtureUsers]);
	} finally {
		await writer().end();
	}
});

const chapterRow = { bookAbbrev: 'jo', chapter: 3, verseStart: 0, verseEnd: 0 };

describe('chapter-level tracking shared with reading progress (CC-001-14)', () => {
	it('keeps priority and tags when a chapter is marked unread again', async () => {
		const user = await visitor();
		await upsertTracking(user, { ...chapterRow, status: 'studying', priority: 'high', tagsEnc: ENVELOPE });
		await setChapterRead(user, 'jo', 3, true);
		expect(await getBookProgress(user, 'jo')).toEqual([3]);

		await setChapterRead(user, 'jo', 3, false);
		expect(await getBookProgress(user, 'jo')).toEqual([]);
		const [row] = await listTracking(user);
		expect(row).toMatchObject({ ...chapterRow, status: 'unread', priority: 'high', tagsEnc: ENVELOPE });
	});

	it('removes the row when nothing but the read mark was kept on it', async () => {
		const user = await visitor();
		await setChapterRead(user, 'jo', 3, true);
		await setChapterRead(user, 'jo', 3, false);
		const { rowCount } = await writer().query('SELECT 1 FROM passage_tracking WHERE user_id = $1', [user]);
		expect(rowCount).toBe(0);
	});

	it('marks plan chapters read and unread when the study queue completes a chapter', async () => {
		const user = await visitor();
		const planId = await plan(user, {
			books: ['jo'],
			order: 'canonical',
			pace: { kind: 'perDay', perDay: 1 }
		});

		await upsertTracking(user, { ...chapterRow, status: 'completed', priority: 'none' });
		expect((await getPlan(user, planId, TODAY))?.completedCount).toBe(1);
		expect(await getBookProgress(user, 'jo')).toEqual([3]);

		await upsertTracking(user, { ...chapterRow, status: 'revisit', priority: 'none' });
		expect((await getPlan(user, planId, TODAY))?.completedCount).toBe(0);
		expect(await getBookProgress(user, 'jo')).toEqual([]);
	});
});

describe('upsertTracking tags and ids (CC-001-15)', () => {
	it('keeps tags when left out and clears them on an explicit null', async () => {
		const user = await visitor();
		const passage = { bookAbbrev: 'jo', chapter: 3, verseStart: 16, verseEnd: 16 };
		await upsertTracking(user, { ...passage, status: 'studying', priority: 'low', tagsEnc: ENVELOPE });

		const kept = await upsertTracking(user, { ...passage, status: 'revisit', priority: 'low' });
		expect(kept?.tagsEnc).toBe(ENVELOPE);

		const cleared = await upsertTracking(user, {
			...passage,
			status: 'revisit',
			priority: 'low',
			tagsEnc: null
		});
		expect(cleared?.tagsEnc).toBeNull();
		expect(
			await upsertTracking(user, { ...passage, status: 'revisit', priority: 'low', tagsEnc: 'x' })
		).toBeNull();
	});

	it('assigns ids on the server and keeps a row’s id across updates', async () => {
		const user = await visitor();
		const passage = { bookAbbrev: 'jo', chapter: 3, verseStart: 1, verseEnd: 2 };
		const first = await upsertTracking(user, { ...passage, status: 'studying', priority: 'none' });
		const again = await upsertTracking(user, { ...passage, status: 'completed', priority: 'none' });
		expect(first?.id).toMatch(/^[0-9a-f-]{36}$/);
		expect(again?.id).toBe(first?.id);
	});
});

describe('validation bounds (CC-001-20)', () => {
	const record = {
		kdfAlgorithm: 'PBKDF2-HMAC-SHA-256',
		kdfIterations: 600_000,
		kdfSalt: 'AAAAAAAAAAAAAAAAAAAAAA',
		wrappedKeyPassphrase: ENVELOPE,
		recoverySalt: 'CCCCCCCCCCCCCCCCCCCCCC',
		wrappedKeyRecovery: ENVELOPE,
		keyVersion: 1
	};

	it('caps KDF iterations and key version', () => {
		expect(validateVaultRecord(record)).not.toBeNull();
		expect(validateVaultRecord({ ...record, kdfIterations: 5_000_001 })).toBeNull();
		expect(validateVaultRecord({ ...record, keyVersion: 2 ** 31 })).toBeNull();
	});

	it('accepts only a model id as a note’s AI source', async () => {
		const user = await visitor();
		const note = { bookAbbrev: 'jo', chapter: 3, verseStart: 16, verseEnd: 16, bodyEnc: ENVELOPE };
		expect(
			await upsertNote(user, { ...note, id: crypto.randomUUID(), sourceAiModel: 'gemini-2.5-flash' })
		).not.toBeNull();
		expect(
			await upsertNote(user, { ...note, id: crypto.randomUUID(), sourceAiModel: 'Some free text here' })
		).toBeNull();
		expect(await listNotes(user, { bookAbbrev: 'jo', chapter: 3 })).toHaveLength(1);
	});

	it('refuses another visitor’s note id without writing', async () => {
		const [a, b] = [await visitor(), await visitor()];
		const id = crypto.randomUUID();
		const note = { id, bookAbbrev: 'jo', chapter: 3, verseStart: 16, verseEnd: 16, bodyEnc: ENVELOPE };
		expect(await upsertNote(a, note)).not.toBeNull();
		expect(await upsertNote(b, note)).toBeNull();
		expect(await listNotes(b)).toEqual([]);
	});

	it(`caps a visitor at ${MAX_PLANS} plans`, async () => {
		const user = await visitor();
		await writer().query(
			`INSERT INTO reading_plans (id, user_id, plan_type, start_date, target_end_date, daily_chapter_target, include_apocrypha)
			 SELECT gen_random_uuid(), $1, 'canonical', $2::date, $2::date, 1, FALSE FROM generate_series(1, $3)`,
			[user, TODAY, MAX_PLANS]
		);
		const parsed = parseNewPlan(
			{ id: crypto.randomUUID(), books: ['ob'], order: 'canonical', pace: { kind: 'perDay', perDay: 1 } },
			TODAY
		);
		if (typeof parsed === 'string') throw new Error(parsed);
		expect(await createPlan(user, parsed)).toMatch(/Delete one/);
	});
});

describe('plan changes (CC-001-17, CC-001-18)', () => {
	it('reports the stored finish date when every chapter is already read', async () => {
		const user = await visitor();
		const planId = await plan(user, {
			books: ['ob'],
			order: 'canonical',
			pace: { kind: 'perDay', perDay: 1 }
		});
		await setChapterRead(user, 'ob', 1, true);
		const before = await getPlan(user, planId, TODAY);

		const result = await reschedulePlan(user, planId, TODAY, { readDays: 0b1000001, endDate: '2027-06-01' });
		expect(result).toEqual({ rescheduled: 0, targetEndDate: before?.targetEndDate });
		expect((await getPlan(user, planId, TODAY))?.targetEndDate).toBe(before?.targetEndDate);
	});

	it('rolls back every change when the schedule part is refused', async () => {
		const user = await visitor();
		const planId = await plan(user, {
			books: ['sl'],
			order: 'canonical',
			pace: { kind: 'perDay', perDay: 1 }
		});

		const refused = await updatePlan(user, planId, TODAY, {
			status: 'paused',
			titleEnc: ENVELOPE,
			schedule: { readDays: 127, endDate: '2026-11-28' }
		});
		expect(refused).toMatch(/chapters a reading day/);
		const after = await getPlan(user, planId, TODAY);
		expect(after?.status).toBe('active');
		expect(after?.titleEnc).toBeNull();
	});
});
