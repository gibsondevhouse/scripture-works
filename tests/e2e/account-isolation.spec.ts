import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { openNotes, ready, removeTestUsers, signIn, testEmail, withDb } from './helpers';

// PS-1, PS-2: no visitor can see or change another visitor's saved data, through the page or by
// calling the API with the other visitor's ids. A single failure here blocks the release.

const emails: string[] = [];
test.afterAll(() => removeTestUsers(emails));

const PASS_A = 'e2e-throwaway-passphrase-a';
const PASS_B = 'e2e-throwaway-passphrase-b';

async function visitor(context: BrowserContext, name: string): Promise<{ page: Page; email: string }> {
	const email = testEmail(name);
	emails.push(email);
	const page = await context.newPage();
	await signIn(page, email);
	return { page, email };
}

test('two visitors each see only their own study data', async ({ browser }) => {
	const contextA = await browser.newContext();
	const contextB = await browser.newContext();
	const a = await visitor(contextA, 'iso-a');
	const b = await visitor(contextB, 'iso-b');

	// A writes a note and tracks a verse.
	await openNotes(a.page, '/app/john/3?v=16', PASS_A);
	await a.page
		.getByRole('textbox', { name: /^Note on verse 16/ })
		.fill('A private note for the isolation test.');
	await expect(a.page.getByText('Updated just now').first()).toBeVisible();
	const tracked = await a.page.request.post('/api/tracking', {
		data: { bookAbbrev: 'jo', chapter: 3, verseStart: 16, verseEnd: 16, status: 'studying', priority: 'high' }
	});
	expect(tracked.status()).toBe(200);
	const progress = await a.page.request.post('/api/progress', {
		data: { book: 'jo', chapter: 3, read: true }
	});
	expect(progress.ok()).toBe(true);

	const notesA = (await (await a.page.request.get('/api/notes?book=jo&chapter=3')).json()).notes;
	const trackingA = (await (await a.page.request.get('/api/tracking?book=jo&chapter=3')).json()).items;
	expect(notesA).toHaveLength(1);
	expect(trackingA.length).toBeGreaterThan(0);
	const noteId: string = notesA[0].id;
	const trackingId: string = trackingA.find((t: { verseStart: number }) => t.verseStart === 16).id;

	// B sees none of it, on the page or from the API.
	expect((await (await b.page.request.get('/api/notes?book=jo&chapter=3')).json()).notes).toEqual([]);
	expect((await (await b.page.request.get('/api/notes')).json()).notes).toEqual([]);
	expect((await (await b.page.request.get('/api/notes?export=1')).json()).notes).toEqual([]);
	expect((await (await b.page.request.get('/api/tracking?book=jo&chapter=3')).json()).items).toEqual([]);
	expect((await (await b.page.request.get('/api/tracking')).json()).items).toEqual([]);
	await openNotes(b.page, '/app/john/3?v=16', PASS_B);
	await expect(b.page.getByRole('textbox', { name: /^Note on verse 16/ })).toHaveValue('');
	await b.page.goto('/app/plans/study');
	await ready(b.page);
	await expect(b.page.getByText('A private note for the isolation test.')).toHaveCount(0);
	await expect(b.page.getByText('John 3:16')).toHaveCount(0);

	// B cannot change or delete A's rows by naming their ids.
	const overwrite = await b.page.request.post('/api/notes', {
		data: {
			id: noteId,
			bookAbbrev: 'jo',
			chapter: 3,
			verseStart: 16,
			verseEnd: 16,
			bodyEnc: notesA[0].bodyEnc
		}
	});
	expect(overwrite.ok()).toBe(false);
	expect((await b.page.request.delete(`/api/notes?id=${noteId}`)).status()).toBe(404);
	const hijack = await b.page.request.post('/api/tracking', {
		data: {
			id: trackingId,
			bookAbbrev: 'jo',
			chapter: 3,
			verseStart: 16,
			verseEnd: 16,
			status: 'completed',
			priority: 'none'
		}
	});
	// Whatever that answered, it wrote to B's own row or to none: A's is untouched.
	expect(hijack.status()).toBeLessThan(500);

	const after = (await (await a.page.request.get('/api/notes?book=jo&chapter=3')).json()).notes;
	expect(after).toHaveLength(1);
	expect(after[0].bodyEnc).toBe(notesA[0].bodyEnc);
	const trackingAfter = (await (await a.page.request.get('/api/tracking?book=jo&chapter=3')).json()).items;
	expect(trackingAfter.find((t: { verseStart: number }) => t.verseStart === 16)).toMatchObject({
		id: trackingId,
		status: 'studying',
		priority: 'high'
	});

	// In the database, every row belongs to the visitor who made it.
	const owners = await withDb(async (db) => {
		const rows = await db.query(
			`SELECT u.email, (SELECT count(*) FROM study_notes n WHERE n.user_id = u.id)::int AS notes,
			        (SELECT count(*) FROM passage_tracking t WHERE t.user_id = u.id AND t.verse_start = 16)::int AS tracked
			   FROM "user" u WHERE u.email = ANY($1::text[])`,
			[[a.email, b.email]]
		);
		return Object.fromEntries(rows.rows.map((r) => [r.email, { notes: r.notes, tracked: r.tracked }]));
	});
	expect(owners[a.email]).toEqual({ notes: 1, tracked: 1 });
	expect(owners[b.email].notes).toBe(0);

	await contextA.close();
	await contextB.close();
});

test('a signed-out visitor reads everything and saves nothing', async ({ page }) => {
	await page.goto('/app/john/3?v=16');
	await ready(page);
	await expect(
		page.locator('aside.drawer').getByText('Sign in to save private encrypted notes.')
	).toBeVisible();
	for (const [method, path, data] of [
		[
			'post',
			'/api/notes',
			{
				id: crypto.randomUUID(),
				bookAbbrev: 'jo',
				chapter: 3,
				verseStart: 1,
				verseEnd: 1,
				bodyEnc: 'sw1.AAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBBBB'
			}
		],
		[
			'post',
			'/api/tracking',
			{ bookAbbrev: 'jo', chapter: 3, verseStart: 1, verseEnd: 1, status: 'reading', priority: 'none' }
		],
		['post', '/api/progress', { book: 'jo', chapter: 3, read: true }],
		['post', '/api/plans', {}],
		['put', '/api/vault', {}]
	] as const) {
		const res = await page.request[method](path, { data });
		expect([401, 403, 405], `${method} ${path} answered ${res.status()}`).toContain(res.status());
	}
	// Public reading data still answers.
	expect((await page.request.get('/api/echoes?b=jo&c=3&v=16')).status()).toBe(200);
	expect((await page.request.get('/api/search?q=light')).status()).toBe(200);
	expect((await page.request.get('/api/verse?b=jo&c=3&v=16')).status()).toBe(200);
});

test("deleting an account removes that visitor's data", async ({ browser }) => {
	const context = await browser.newContext();
	const { page, email } = await visitor(context, 'iso-del');
	await openNotes(page, '/app/john/1?v=1', PASS_A);
	await page.getByRole('textbox', { name: /^Note on verse 1/ }).fill('To be deleted with the account.');
	await expect(page.getByText('Updated just now').first()).toBeVisible();
	const before = await withDb((db) =>
		db.query(
			'SELECT (SELECT count(*) FROM study_notes n WHERE n.user_id = u.id)::int AS notes FROM "user" u WHERE u.email = $1',
			[email]
		)
	);
	expect(before.rows[0].notes).toBe(1);

	await page.goto('/account');
	await page.waitForLoadState('networkidle');
	const box = page.getByRole('checkbox', { name: /permanently deletes my account/ });
	// The page may still be starting when the button is first pressed; press until it answers.
	await expect(async () => {
		if (!(await box.isVisible())) await page.getByRole('button', { name: 'Delete my account' }).click();
		await expect(box).toBeVisible({ timeout: 1000 });
	}).toPass({ timeout: 15_000 });
	await box.check();
	await page.getByRole('button', { name: 'Confirm permanent deletion' }).click();
	await expect
		.poll(async () => (await page.request.get('/api/vault')).status(), { timeout: 15_000 })
		.toBe(401);

	const left = await withDb((db) =>
		db.query(
			`SELECT (SELECT count(*) FROM "user" WHERE email = $1)::int AS users,
			        (SELECT count(*) FROM study_notes n WHERE NOT EXISTS (SELECT 1 FROM "user" u WHERE u.id = n.user_id))::int AS orphans`,
			[email]
		)
	);
	expect(left.rows[0]).toEqual({ users: 0, orphans: 0 });
	await context.close();
});
