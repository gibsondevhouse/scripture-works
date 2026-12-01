import { expect, test } from '@playwright/test';
import { enterCode, latestCode, mailCount, removeTestUsers, requestCode, testEmail } from './helpers';

// Signing in by emailed code (PS-30, PS-31), with the local mail catcher standing in for the inbox.

// Codes are limited to ten per address per ten minutes, and the whole suite shares one address, so
// these tests ask for as few as they can. zz-request-limits.spec.ts then checks the limit itself.
const emails: string[] = [];
let knownEmail = '';
test.afterAll(() => removeTestUsers(emails));

test('a visitor signs in with a code, and the code works once', async ({ page, browser }) => {
	const email = testEmail('code');
	emails.push(email);
	knownEmail = email;
	await requestCode(page, email);
	const { code, html, text } = await latestCode(email);

	// The message is plain: no pictures, no tracked or outside links.
	expect(html).not.toMatch(/<img/i);
	expect(html).not.toMatch(/https?:\/\/(?!localhost|127\.0\.0\.1|scripture\.works)/i);
	expect(text).toContain(code);

	await enterCode(page, code);
	await page.waitForURL(/\/app\//);
	const cookies = await page.context().cookies();
	const session = cookies.find((c) => /session/i.test(c.name));
	expect(session, 'a session cookie').toBeTruthy();
	expect(session!.httpOnly).toBe(true);
	expect(session!.sameSite).not.toBe('None');
	expect((await page.request.get('/api/vault')).status()).toBe(200);

	// The same code in another browser gets nowhere.
	const other = await browser.newContext();
	const second = await other.newPage();
	await requestCodeQuietly(second, email);
	await enterCode(second, code);
	await expect(
		second
			.getByRole('alert')
			.or(second.getByText(/not right|expired|try again|invalid/i))
			.first()
	).toBeVisible();
	expect((await second.request.get('/api/vault')).status()).toBe(401);
	await other.close();
});

/** Reaches the six boxes for an address; the new code this sends is not the one under test. */
async function requestCodeQuietly(page: import('@playwright/test').Page, email: string) {
	await requestCode(page, email);
}

test('a wrong code is refused', async ({ page }) => {
	const email = testEmail('wrong');
	emails.push(email);
	await requestCode(page, email);
	const { code } = await latestCode(email);
	const wrong = code === '000000' ? '111111' : '000000';
	await enterCode(page, wrong);
	await expect(page.getByRole('textbox', { name: 'Digit 1' })).toBeVisible();
	expect((await page.request.get('/api/vault')).status()).toBe(401);
});

test('asking for a code looks the same whether or not the address is known', async ({ browser }) => {
	expect(knownEmail, 'the first test made an account').not.toBe('');
	const shape = async (email: string) => {
		const context = await browser.newContext();
		const p = await context.newPage();
		await requestCode(p, email);
		const seen = await p.locator('main').innerText();
		await context.close();
		return seen.replaceAll(email, '<address>');
	};
	const stranger = testEmail('stranger');
	emails.push(stranger);
	expect(await shape(knownEmail)).toBe(await shape(stranger));
	expect(await mailCount(knownEmail)).toBeGreaterThan(0);
});
