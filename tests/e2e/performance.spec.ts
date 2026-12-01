import { expect, test } from '@playwright/test';
import { ready } from './helpers';

// The speed budgets of Subphase 6.1, measured on this machine: a chapter answers in under 50 ms,
// and a typed reference is recognised in under 30 ms. They are budgets for the production build,
// so this file runs only with E2E_PROD=1 (`npm run test:e2e:prod`).

test.skip(process.env.E2E_PROD !== '1', 'speed is measured against the production build');

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

test('a chapter answers within 50 ms', async ({ request }) => {
	// Once to warm the connection pool, then the median of ten different chapters.
	await request.get('/app/genesis/1');
	const times: number[] = [];
	for (let chapter = 2; chapter <= 11; chapter++) {
		const started = performance.now();
		const res = await request.get(`/app/genesis/${chapter}`);
		times.push(performance.now() - started);
		expect(res.status()).toBe(200);
	}
	console.log(
		`chapter page: median ${median(times).toFixed(1)} ms, slowest ${Math.max(...times).toFixed(1)} ms`
	);
	expect(median(times)).toBeLessThan(50);
});

test('turning the page in the reader takes well under a blink', async ({ page }) => {
	await page.goto('/app/john/1');
	await ready(page);
	const times: number[] = [];
	for (let chapter = 2; chapter <= 8; chapter++) {
		const started = Date.now();
		await page.keyboard.press('ArrowRight');
		await expect(page.getByRole('heading', { name: new RegExp(`John\\s*${chapter}`) }).first()).toBeVisible();
		times.push(Date.now() - started);
	}
	console.log(
		`chapter turn, key press to new heading: median ${median(times)} ms, slowest ${Math.max(...times)} ms`
	);
	expect(median(times)).toBeLessThan(250);
});

test('a typed reference is recognised within 30 ms', async ({ page }) => {
	await page.goto('/app/genesis/1');
	await ready(page);
	await page.keyboard.press('/');
	const field = page.getByRole('dialog').getByRole('combobox');
	await expect(field).toBeFocused();
	// Time from the last key to the "Go to" option appearing, in the page's own clock.
	const elapsed = await page.evaluate(async () => {
		const input = document.querySelector<HTMLInputElement>('dialog[open] input')!;
		const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
		const started = performance.now();
		set.call(input, 'rom 8:28');
		input.dispatchEvent(new Event('input', { bubbles: true }));
		while (!document.querySelector('dialog[open]')?.textContent?.includes('Go to Romans 8:28')) {
			if (performance.now() - started > 2000) return -1;
			await new Promise((r) => requestAnimationFrame(r));
		}
		return performance.now() - started;
	});
	console.log(`reference recognised in ${elapsed.toFixed(1)} ms`);
	expect(elapsed).toBeGreaterThanOrEqual(0);
	expect(elapsed).toBeLessThan(30);
	await page.keyboard.press('Enter');
	await page.waitForURL(/\/app\/romans\/8\?v=28/);
});
