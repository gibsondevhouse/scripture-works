import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { writer } from './db-write.js';
import { deleteNote, listNotes, listTracking, upsertNote, upsertTracking } from './notes.js';
import { getActivePlan, rebalancePlan, startPlan } from './plans.js';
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

describe('per-visitor data isolation (PS-2, PS-3)', () => {
	const userA = `test-user-a-${crypto.randomUUID()}`;
	const userB = `test-user-b-${crypto.randomUUID()}`;

	beforeAll(async () => {
		const pool = writer();
		await pool.query(
			`INSERT INTO "user" (id, name, email, "emailVerified")
			 VALUES ($1, 'Visitor A', $2, TRUE), ($3, 'Visitor B', $4, TRUE)`,
			[userA, `${userA}@example.test`, userB, `${userB}@example.test`]
		);
	});

	afterAll(async () => {
		await writer().query('DELETE FROM "user" WHERE id = ANY($1::text[])', [[userA, userB]]);
	});

	it('isolates reading progress and reading plans between visitors', async () => {
		await setChapterRead(userA, 'gn', 1, true);
		await startPlan(userA, 'canonical', '2026-11-27', '2027-11-26');

		expect(await getBookProgress(userA, 'gn')).toEqual([1]);
		expect(await getBookProgress(userB, 'gn')).toEqual([]);

		const planA = await getActivePlan(userA);
		const planB = await getActivePlan(userB);
		expect(planA?.planType).toBe('canonical');
		expect(planA?.totalCount).toBe(1189);
		expect(planA?.completedCount).toBe(1);
		expect(planB).toBeNull();
	});

	it('cascades deletion of visitor A without touching visitor B', async () => {
		await setChapterRead(userB, 'jo', 3, true);
		await writer().query('DELETE FROM "user" WHERE id = $1', [userA]);

		expect(await getBookProgress(userA, 'gn')).toEqual([]);
		expect(await getActivePlan(userA)).toBeNull();
		expect(await getBookProgress(userB, 'jo')).toEqual([3]);
	});

	it('isolates wrapped vault keys per visitor and erases them cleanly', async () => {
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

		await startPlan(userB, 'balanced', '2026-11-01', '2027-10-31');
		const rebalanced = await rebalancePlan(userB);
		expect(rebalanced?.rescheduled).toBeGreaterThan(1000);
	});
});
