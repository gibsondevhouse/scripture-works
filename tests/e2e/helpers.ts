import { expect, type Page } from '@playwright/test';
import pg from 'pg';
import { readFileSync } from 'node:fs';

const MAILPIT = process.env.MAILPIT_URL ?? 'http://127.0.0.1:8025';

/** A throwaway address; every account made in a test is removed again by `removeTestUsers`. */
export const testEmail = (name: string) => `e2e-${name}-${Date.now().toString(36)}@example.test`;

function databaseUrl(): string {
	if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
	const line = readFileSync('.env', 'utf8')
		.split('\n')
		.find((l) => l.startsWith('DATABASE_URL='));
	if (!line) throw new Error('DATABASE_URL is not set and .env has none.');
	return line
		.slice('DATABASE_URL='.length)
		.trim()
		.replace(/^["']|["']$/g, '');
}

export async function withDb<T>(run: (client: pg.Client) => Promise<T>): Promise<T> {
	const client = new pg.Client({ connectionString: databaseUrl() });
	await client.connect();
	try {
		return await run(client);
	} finally {
		await client.end();
	}
}

export async function removeTestUsers(emails: string[]): Promise<void> {
	if (!emails.length) return;
	await withDb((db) => db.query('DELETE FROM "user" WHERE email = ANY($1::text[])', [emails]));
}

/** The newest sign-in code mailed to an address, read from the local mail catcher. */
export async function latestCode(email: string): Promise<{ code: string; html: string; text: string }> {
	for (let attempt = 0; attempt < 40; attempt++) {
		const list = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`).then(
			(r) => r.json()
		);
		const first = list.messages?.[0];
		if (first) {
			const message = await fetch(`${MAILPIT}/api/v1/message/${first.ID}`).then((r) => r.json());
			const code = /\b(\d{6})\b/.exec(`${message.Subject} ${message.Text}`)?.[1];
			if (code) return { code, html: message.HTML ?? '', text: message.Text ?? '' };
		}
		await new Promise((r) => setTimeout(r, 250));
	}
	throw new Error(`No sign-in email arrived for ${email}`);
}

export async function mailCount(email: string): Promise<number> {
	const list = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`).then((r) =>
		r.json()
	);
	return list.messages?.length ?? 0;
}

/** Asks for a code by email and stops at the six boxes. */
export async function requestCode(page: Page, email: string): Promise<void> {
	await page.goto('/login');
	await page.getByPlaceholder('you@example.com').fill(email);
	await page.getByRole('button', { name: 'Email me a sign-in code' }).click();
	await expect(page.getByRole('textbox', { name: 'Digit 1' })).toBeVisible();
}

export async function enterCode(page: Page, code: string): Promise<void> {
	const submit = page.getByRole('button', { name: 'Sign in', exact: true });
	// On a cold server the boxes can be on screen before the page has started; type until they take it.
	await expect(async () => {
		await page.getByRole('textbox', { name: 'Digit 1' }).click();
		await page.keyboard.type(code, { delay: 20 });
		await expect(submit).toBeEnabled({ timeout: 1000 });
	}).toPass({ timeout: 20_000 });
	await submit.click();
}

/** Signs in by email code, the way a visitor does, and lands in the reader. */
export async function signIn(page: Page, email: string): Promise<void> {
	await requestCode(page, email);
	const { code } = await latestCode(email);
	await enterCode(page, code);
	await page.waitForURL(/\/app\//);
}

/** Opens a verse's side panel and its note editor, making the notes key when there is none. */
export async function openNotes(page: Page, path: string, passphrase: string): Promise<void> {
	await page.goto(path);
	await page.keyboard.press('n');
	const setup = page.getByText('Set a notes passphrase');
	const editor = page.getByRole('textbox', { name: /^Note on verse/ });
	await expect(setup.or(editor).first()).toBeVisible();
	if (await setup.isVisible()) {
		await page.getByLabel(/^Passphrase \(at least/).fill(passphrase);
		await page.getByLabel('Confirm passphrase').fill(passphrase);
		await page.getByRole('button', { name: 'Create encryption key' }).click();
		await page.getByRole('checkbox').check();
		await page.getByRole('button', { name: 'Continue' }).click();
	}
	await expect(editor).toBeVisible();
}

/** Console errors and failed page scripts seen while a test ran, minus the expected sign-in refusals. */
export function watchErrors(page: Page): string[] {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
	page.on('console', (m) => {
		if (m.type() !== 'error') return;
		const text = m.text();
		// A signed-out visitor's requests for saved data are refused; the page expects that.
		if (/status of 401/.test(text)) return;
		errors.push(text);
	});
	return errors;
}

/** Waits until the workspace has started in the browser, so key presses are heard. */
export async function ready(page: Page): Promise<void> {
	await expect(page.locator('.ws.ready')).toBeVisible();
}
