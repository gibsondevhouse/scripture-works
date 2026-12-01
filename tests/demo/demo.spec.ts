import { expect, test } from '@playwright/test';

// The first three shots of the 60-second demo: read and study, jump and compare, Scripture Echoes.
// Signed out, on the real library. See docs/collateral/04-60s-operational-demo-script-and-outreach-kit.md.

const mod = process.platform === 'darwin' ? 'Meta' : 'Control';
const beat = (page: import('@playwright/test').Page, ms: number) => page.waitForTimeout(ms);

test('demo: read, compare, trace', async ({ page, browser, baseURL }) => {
	// Warm every page first, in a window that is not recorded, so nothing in the video waits on
	// the dev server.
	const warm = await browser.newContext({ baseURL });
	const warmPage = await warm.newPage();
	for (const path of [
		'/app/genesis/1',
		'/app/isaiah/40?v=3',
		'/app/echoes?b=is&c=40&v=3&view=tree',
		'/app/echoes?b=is&c=40&v=3'
	]) {
		await warmPage.goto(path);
		await warmPage.waitForLoadState('networkidle');
	}
	await warm.close();

	// 0:00–0:12 Read, then study.
	await page.goto('/app/genesis/1');
	await expect(page.locator('.ws.ready')).toBeVisible();
	await beat(page, 2500);
	await page.getByRole('button', { name: 'Study' }).click();
	await expect(page.locator('.verse.he').first()).toBeVisible();
	await beat(page, 2500);
	await page.mouse.wheel(0, 500);
	await beat(page, 2000);
	await page.mouse.wheel(0, -500);
	await beat(page, 1500);

	// 0:12–0:24 Jump and compare.
	await page.keyboard.press(`${mod}+k`);
	await expect(page.getByRole('dialog')).toBeVisible();
	await page.keyboard.type('isa 40:3', { delay: 110 });
	await beat(page, 900);
	await page.keyboard.press('Enter');
	await page.waitForURL(/\/app\/isaiah\/40\?v=3/);
	await expect(page.locator('aside.drawer')).toHaveClass(/open/);
	await beat(page, 3500);

	// 0:24–0:38 Scripture Echoes.
	await page.keyboard.press('e');
	await beat(page, 2000);
	await page.goto('/app/echoes?b=is&c=40&v=3');
	const matthew = page.getByRole('button', { name: /Matthew 3:3 — Direct quotation/ });
	await expect(matthew).toBeVisible();
	await beat(page, 1500);
	await matthew.hover();
	await beat(page, 2500);
	await page.getByRole('button', { name: 'Chronological' }).click();
	await beat(page, 2500);
	await page.getByRole('button', { name: 'Family tree' }).click();
	await expect(page.locator('[data-card="mt.3.3"]')).toBeVisible();
	await beat(page, 3000);
	await page.getByRole('button', { name: 'Re-root the tree on Matthew 3:3' }).click();
	await expect(page.locator('[data-card="mt.3.3"].root')).toBeVisible();
	await beat(page, 3500);
});
