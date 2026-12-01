import { expect, test } from '@playwright/test';
import { ready, watchErrors } from './helpers';

// PS-7: a signed-out visitor with no Gemini key never causes a request to another site.

test('the home page, the reader and the Echoes map contact this site only', async ({ page, baseURL }) => {
	const origin = new URL(baseURL!).origin;
	const outside: string[] = [];
	page.on('request', (request) => {
		const url = new URL(request.url());
		if (url.protocol === 'data:' || url.protocol === 'blob:') return;
		if (url.origin !== origin) outside.push(request.url());
	});
	const errors = watchErrors(page);

	await page.goto('/');
	await page.waitForLoadState('networkidle');
	await page.goto('/privacy');
	await page.goto('/login');
	await page.goto('/app/isaiah/40?v=3');
	await expect(page.getByRole('heading', { name: /Isaiah/ }).first()).toBeVisible();
	await ready(page);
	await page.keyboard.press('e');
	await expect(page.getByRole('heading', { name: /Echoes/ })).toBeVisible();
	await page.getByRole('button', { name: /Ask Gemini/ }).click();
	await expect(page.getByRole('button', { name: 'Add API key in Settings' })).toBeVisible();
	await page.goto('/app/echoes?b=is&c=40&v=3');
	await expect(page.getByRole('button', { name: /Matthew 3:3 — Direct quotation/ })).toBeVisible();
	await page.goto('/app/echoes?b=is&c=40&v=3&view=tree');
	await expect(page.locator('[data-card="mt.3.3"]')).toBeVisible();
	await page.goto('/app/plans');
	await page.waitForLoadState('networkidle');

	expect(outside).toEqual([]);
	expect(errors).toEqual([]);
});
