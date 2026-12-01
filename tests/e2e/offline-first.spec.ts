import { expect, test } from '@playwright/test';
import { ready, watchErrors } from './helpers';

// With no Gemini key and every outside address blocked, everything but Gemini works (Subphase 6.1).

test('reading, comparing, searching and Echoes work with the outside world blocked', async ({
	page,
	baseURL
}) => {
	const origin = new URL(baseURL!).origin;
	const blocked: string[] = [];
	await page.route('**/*', (route) => {
		const url = route.request().url();
		if (url.startsWith(origin) || url.startsWith('data:') || url.startsWith('blob:')) return route.continue();
		blocked.push(url);
		return route.abort();
	});
	const errors = watchErrors(page);

	// Read, in running text, and turn the chapter.
	await page.goto('/app/psalms/23');
	await expect(page.getByText('The LORD is my shepherd', { exact: false }).first()).toBeVisible();
	await ready(page);

	// Study mode: translations side by side with the Hebrew.
	await page.getByRole('button', { name: 'Study' }).click();
	await expect(page.locator('.verse.he').first()).toBeVisible();

	// Compare a verse across translations, with word differences marked.
	await page.goto('/app/john/3?v=16');
	await ready(page);
	const panel = page.locator('aside.drawer');
	await expect(panel).toHaveClass(/open/);
	await expect(panel.getByText('KJV').first()).toBeVisible();
	await expect(panel.getByText(/only begotten/).first()).toBeVisible();

	// Find words anywhere in the Bible.
	await page.keyboard.press('/');
	await page.keyboard.type('living water');
	await expect(
		page
			.getByRole('dialog')
			.getByText(/John 4:1[01]|John 7:38/)
			.first()
	).toBeVisible();
	// The first Escape empties a search field that holds words; the next closes the palette.
	await page.keyboard.press('Escape');
	if (await page.getByRole('dialog').isVisible()) await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog')).toBeHidden();

	// Echoes: the list, the timeline and the tree.
	await expect(panel.getByRole('link', { name: 'Open the Echo map' })).toBeVisible();
	await panel.getByRole('link', { name: 'Open the Echo map' }).click();
	await page.waitForURL(/\/app\/echoes\?b=jo&c=3&v=16/);
	await expect(page.locator('button[data-mark]').first()).toBeVisible();
	await page.getByRole('button', { name: 'Family tree' }).click();
	await expect(page.locator('[data-card="jo.3.16"].root')).toBeVisible();

	// Plans can be browsed signed out.
	await page.goto('/app/plans/discover');
	await expect(page.getByRole('heading').first()).toBeVisible();

	// Gemini asks for nothing and reaches nowhere until a key is added.
	await page.goto('/app/john/3?v=16');
	await ready(page);
	await page.getByRole('button', { name: /Ask Gemini/ }).click();
	await expect(page.getByRole('button', { name: 'Add API key in Settings' })).toBeVisible();

	expect(blocked).toEqual([]);
	expect(errors).toEqual([]);
});
