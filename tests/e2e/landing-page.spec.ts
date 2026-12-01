import { expect, test } from '@playwright/test';

// The home page (Phase 0): it loads, shares well, leads into the reader and fits a small phone.

test('the home page has share tags and a way into the reader', async ({ page }) => {
	await page.goto('/');
	await expect(page).toHaveTitle(/scripture\.works/);
	await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /.+/);
	await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /.+/);
	await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
	await expect(page.locator('h1')).toHaveCount(1);
	const reader = page.locator('a[href^="/app"]').first();
	await expect(reader).toBeVisible();
});

for (const width of [320, 390, 768]) {
	test(`no sideways scrolling at ${width}px on the home page and the reader`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		for (const path of ['/', '/app/john/3', '/app/echoes?b=is&c=40&v=3', '/login', '/privacy']) {
			await page.goto(path);
			await page.waitForLoadState('networkidle');
			const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
			expect(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(1);
		}
	});
}
