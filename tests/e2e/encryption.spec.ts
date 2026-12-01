import { expect, test } from '@playwright/test';
import { openNotes, ready, removeTestUsers, signIn, testEmail, withDb } from './helpers';

// PS-24, PS-25, PS-27: what a visitor writes leaves the browser only as ciphertext, and a second
// device shows nothing until the passphrase is entered. Any readable copy blocks the release.

const emails: string[] = [];
test.afterAll(() => removeTestUsers(emails));

const NOTE_MARK = 'zqxj-note-marker-7391';
const TAG_MARK = 'zqxjtagmarker7391';
const PASSPHRASE = 'e2e-vault-passphrase-zqxj-7391';

test('notes and tags are stored and sent only in encrypted form', async ({ browser }) => {
	const email = testEmail('enc');
	emails.push(email);
	const first = await browser.newContext();
	const page = await first.newPage();

	// Everything this browser sends, to check afterwards.
	const sent: string[] = [];
	page.on('request', (request) => {
		sent.push(request.url());
		const body = request.postData();
		if (body) sent.push(body);
	});

	await signIn(page, email);
	await openNotes(page, '/app/romans/8?v=28', PASSPHRASE);
	await page
		.getByRole('textbox', { name: /^Note on verse 28/ })
		.fill(`A note holding ${NOTE_MARK} in the middle.`);
	await expect(page.getByText('Updated just now').first()).toBeVisible();

	const tag = page.getByRole('textbox', { name: /^Add a tag to verse 28/ });
	await tag.fill(TAG_MARK);
	await tag.press('Enter');
	await expect(page.getByText(`#${TAG_MARK}`).first()).toBeVisible();
	await expect
		.poll(async () => {
			const items = (await (await page.request.get('/api/tracking?book=rm&chapter=8')).json()).items;
			return items.some((t: { tagsEnc: string | null }) => t.tagsEnc);
		})
		.toBe(true);

	// Nothing sent held the words, the tag, or the passphrase.
	const everything = sent.join('\n');
	expect(everything).not.toContain(NOTE_MARK);
	expect(everything).not.toContain(TAG_MARK);
	expect(everything).not.toContain(PASSPHRASE);
	expect(everything).toContain('sw1.');

	// Nothing the server answers holds them either.
	for (const path of [
		'/api/notes',
		'/api/notes?book=rm&chapter=8',
		'/api/notes?export=1',
		'/api/tracking',
		'/api/tracking?book=rm&chapter=8',
		'/api/vault'
	]) {
		const text = await (await page.request.get(path)).text();
		expect(text, path).not.toContain(NOTE_MARK);
		expect(text, path).not.toContain(TAG_MARK);
		expect(text, path).not.toContain(PASSPHRASE);
	}

	// And no column of this visitor's rows in the database does.
	const stored = await withDb(async (db) => {
		const user = await db.query('SELECT id FROM "user" WHERE email = $1', [email]);
		const id = user.rows[0].id;
		const out: string[] = [];
		for (const table of ['study_notes', 'passage_tracking', 'reading_plans']) {
			const rows = await db.query(`SELECT row_to_json(t)::text AS row FROM ${table} t WHERE user_id = $1`, [
				id
			]);
			out.push(...rows.rows.map((r) => r.row));
		}
		const vault = await db.query(
			`SELECT table_name FROM information_schema.columns WHERE column_name = 'user_id' AND table_schema = 'public'`
		);
		for (const { table_name } of vault.rows) {
			if (['study_notes', 'passage_tracking', 'reading_plans'].includes(table_name)) continue;
			const rows = await db.query(
				`SELECT row_to_json(t)::text AS row FROM "${table_name}" t WHERE user_id = $1`,
				[id]
			);
			out.push(...rows.rows.map((r) => r.row));
		}
		return out.join('\n');
	});
	expect(stored).toContain('sw1.');
	expect(stored).not.toContain(NOTE_MARK);
	expect(stored).not.toContain(TAG_MARK);
	expect(stored).not.toContain(PASSPHRASE);

	// A second device: signed in to the same account, the note stays locked.
	// (It carries the sign-in cookies only: the notes key never leaves the first browser.)
	const second = await browser.newContext();
	await second.addCookies(await first.cookies());
	const other = await second.newPage();
	await other.goto('/app/romans/8?v=28');
	await ready(other);
	await other.keyboard.press('n');
	await expect(other.getByText('Unlock your notes')).toBeVisible();
	await expect(other.getByText(NOTE_MARK)).toHaveCount(0);
	await expect(other.getByText(`#${TAG_MARK}`)).toHaveCount(0);

	// A wrong passphrase reveals nothing.
	await other.getByLabel('Notes passphrase').fill('not-the-passphrase-at-all');
	await other.getByRole('button', { name: 'Unlock', exact: true }).click();
	await expect(
		other
			.getByRole('alert')
			.or(other.getByText(/incorrect|wrong|did not|could not/i))
			.first()
	).toBeVisible();
	await expect(other.getByText(NOTE_MARK)).toHaveCount(0);

	// The right one opens it.
	await other.getByLabel('Notes passphrase').fill(PASSPHRASE);
	await other.getByRole('button', { name: 'Unlock', exact: true }).click();
	await expect(other.getByRole('textbox', { name: /^Note on verse 28/ })).toHaveValue(new RegExp(NOTE_MARK));
	await expect(other.getByText(`#${TAG_MARK}`).first()).toBeVisible();

	await first.close();
	await second.close();
});
