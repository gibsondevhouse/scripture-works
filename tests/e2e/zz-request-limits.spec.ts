import { expect, test } from '@playwright/test';
import { removeTestUsers, testEmail } from './helpers';

// PS-16, PS-30: asking for sign-in codes is limited. Runs last, because it uses the limit up for
// this address until the test server stops.

const emails: string[] = [];
test.afterAll(() => removeTestUsers(emails));

test('asking for too many sign-in codes is refused, calmly', async ({ page }) => {
	let refused = false;
	for (let attempt = 0; attempt < 12 && !refused; attempt++) {
		const email = testEmail(`limit${attempt}`);
		emails.push(email);
		await page.goto('/login');
		await page.getByPlaceholder('you@example.com').fill(email);
		const [response] = await Promise.all([
			page.waitForResponse((r) => r.url().includes('/login') && r.request().method() === 'POST'),
			page.getByRole('button', { name: 'Email me a sign-in code' }).click()
		]);
		const body = await response.text();
		refused = response.status() === 429 || /"status":429/.test(body);
	}
	expect(refused).toBe(true);
	// The visitor is told to wait, on the same page, with no error page and no code boxes.
	await expect(page.getByRole('textbox', { name: 'Digit 1' })).toHaveCount(0);
	await expect(page.getByText(/too many|wait|try again/i).first()).toBeVisible();
});
