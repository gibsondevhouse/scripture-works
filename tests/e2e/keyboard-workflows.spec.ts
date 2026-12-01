import { expect, test } from '@playwright/test';
import { ready, watchErrors } from './helpers';

// A study session with no mouse (Subphase 6.1): every shortcut answers, and focus is always visible.

const mod = process.platform === 'darwin' ? 'Meta' : 'Control';

test('the reader is driven from the keyboard alone', async ({ page }) => {
	const errors = watchErrors(page);
	await page.goto('/app/genesis/1');
	await expect(page.getByRole('heading', { name: /Genesis/ }).first()).toBeVisible();
	await ready(page);

	// ⌘K: jump to a verse by typing its reference.
	await page.keyboard.press(`${mod}+k`);
	const palette = page.getByRole('dialog');
	await expect(palette).toBeVisible();
	await page.keyboard.type('jn 3:16');
	await expect(palette.getByText('Go to John 3:16')).toBeVisible();
	await page.keyboard.press('Enter');
	await page.waitForURL(/\/app\/john\/3\?v=16/);
	await expect(palette).toBeHidden();

	// ⌘K again: Escape closes it and nothing moves.
	await page.keyboard.press(`${mod}+k`);
	await expect(palette).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(palette).toBeHidden();
	expect(page.url()).toContain('/app/john/3');

	// j and k step through verses; the chosen verse is in the address.
	await page.keyboard.press('j');
	await expect(page).toHaveURL(/v=17/);
	await page.keyboard.press('k');
	await expect(page).toHaveURL(/v=16/);

	// D: Compare. E: Echoes. Both open the side panel on the chosen verse.
	await page.keyboard.press('d');
	const panel = page.locator('aside.drawer');
	await expect(panel).toHaveClass(/open/);
	await expect(panel.getByText('John 3:16').first()).toBeVisible();
	await page.keyboard.press('e');
	await expect(panel.getByRole('heading', { name: /Echoes/ })).toBeVisible();

	// S, P and N belong to signed-in study; signed out, each says so where the tool would be.
	await page.keyboard.press('s');
	await expect(page.getByText(/Sign in to track passage status and priority/)).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(page.locator('dialog[open]')).toHaveCount(0);
	await page.keyboard.press('n');
	await expect(panel.getByText('Sign in to save private encrypted notes.')).toBeVisible();

	// C before the end of the chapter explains itself instead of marking it read.
	await page.keyboard.press('c');
	await expect(page.getByText(/Read to the end of John 3 to mark it read/)).toBeVisible();

	// + and −: text size, remembered.
	const size = () => page.locator('.flow').evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
	const before = await size();
	await page.keyboard.press('+');
	await expect.poll(size).toBeGreaterThan(before);
	await page.keyboard.press('-');
	await expect.poll(size).toBe(before);

	// Escape lets the verse go; focus stays on something visible.
	await page.keyboard.press('Escape');
	await expect(page).not.toHaveURL(/v=16/);

	// [ folds and opens the sidebar. F is Focus mode and back.
	const rail = page.locator('.ws');
	const folded = async () => (await rail.getAttribute('class'))!.includes('rail-collapsed');
	const start = await folded();
	await page.keyboard.press('[');
	await expect.poll(folded).toBe(!start);
	await page.keyboard.press('[');
	await expect.poll(folded).toBe(start);
	await page.keyboard.press('f');
	await expect.poll(folded).toBe(true);
	await page.keyboard.press('f');
	await expect.poll(folded).toBe(start);

	// ⌘, opens Settings with focus in the key field; Escape closes it and gives focus back.
	await page.keyboard.press(`${mod}+,`);
	await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
	await expect(page.locator('#gemini-key')).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: 'Settings' })).toBeHidden();

	// Arrow keys turn the chapter.
	await page.keyboard.press('ArrowRight');
	await page.waitForURL(/\/app\/john\/4/);
	await expect(page.getByRole('heading', { name: /John\s*4/ }).first()).toBeVisible();
	await page.keyboard.press('ArrowLeft');
	await page.waitForURL(/\/app\/john\/3/);

	expect(errors).toEqual([]);
});

test('Tab always lands on something with a visible focus ring', async ({ page }) => {
	await page.goto('/app/john/3');
	await expect(page.getByRole('heading', { name: /John/ }).first()).toBeVisible();
	await ready(page);
	const seen = new Set<string>();
	for (let i = 0; i < 25; i++) {
		await page.keyboard.press('Tab');
		const info = await page.evaluate(() => {
			const el = document.activeElement as HTMLElement | null;
			if (!el || el === document.body) return null;
			const style = getComputedStyle(el);
			const ring = style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
			const shadow = style.boxShadow !== 'none';
			const name =
				el.getAttribute('aria-label') ||
				el.textContent?.trim() ||
				el.getAttribute('title') ||
				el.getAttribute('placeholder') ||
				'';
			return { tag: el.tagName, name: name.slice(0, 40), visible: ring || shadow };
		});
		expect(info, `Tab stop ${i + 1} lost focus`).not.toBeNull();
		expect(info!.name, `Tab stop ${i + 1} (${info!.tag}) has no name`).not.toBe('');
		expect(info!.visible, `Tab stop ${i + 1} (${info!.name}) shows no focus ring`).toBe(true);
		seen.add(`${info!.tag}:${info!.name}`);
	}
	expect(seen.size).toBeGreaterThan(10);
});

test('the Echoes timeline and tree are explored from the keyboard', async ({ page }) => {
	const errors = watchErrors(page);
	await page.goto('/app/echoes?b=is&c=40&v=3');
	await ready(page);
	const first = page.locator('button[data-mark][tabindex="0"]');
	await expect(first).toHaveCount(1);
	await first.focus();
	const started = await first.getAttribute('data-mark');
	await page.keyboard.press('ArrowRight');
	const moved = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.mark);
	expect(moved).toBeTruthy();
	expect(moved).not.toBe(started);
	// The mark in focus shows its verse.
	await expect(page.locator('.preview')).toBeVisible();
	await page.keyboard.press('Enter');
	await expect(page.locator(`button[data-mark="${moved}"]`)).toHaveAttribute('aria-pressed', 'true');
	await page.keyboard.press('ArrowDown');
	const lower = await page.evaluate(() => (document.activeElement as HTMLElement).dataset.mark);
	expect(lower).not.toBe(moved);

	// The other order of books, and one relationship switched off.
	await page.getByRole('button', { name: 'Chronological' }).press('Enter');
	await expect(page.getByText('Divided kingdom')).toBeVisible();
	const quotes = page.getByRole('button', { name: /^Direct quotation/ });
	await quotes.press('Enter');
	await expect(quotes).toHaveAttribute('aria-pressed', 'false');
	await expect(page.locator('button[data-mark].quote')).toHaveCount(0);
	await quotes.press('Enter');

	// The tree: re-root from a card, with the keyboard.
	await page.getByRole('button', { name: 'Family tree' }).press('Enter');
	await page.waitForURL(/view=tree/);
	const canvas = page.getByRole('group', { name: /^Family tree of Isaiah 40:3/ });
	await canvas.focus();
	const layer = page.locator('.layer');
	const transform = () => layer.evaluate((el) => (el as HTMLElement).style.transform);
	const at = await transform();
	await page.keyboard.press('ArrowRight');
	await expect.poll(transform).not.toBe(at);
	await page.keyboard.press('+');
	await page.keyboard.press('0');
	await page.getByRole('button', { name: 'Re-root the tree on Matthew 3:3' }).press('Enter');
	await page.waitForURL(/b=mt&c=3&v=3/);
	await expect(page.locator('[data-card="mt.3.3"].root')).toBeVisible();
	await page.getByRole('button', { name: 'Left to right' }).press('Enter');
	await expect(page.getByRole('button', { name: 'Left to right' })).toHaveAttribute('aria-pressed', 'true');

	expect(errors).toEqual([]);
});

for (const size of [
	{ width: 1920, height: 1080 },
	{ width: 768, height: 1024 }
]) {
	test(`the main shortcuts work at ${size.width}×${size.height}`, async ({ page }) => {
		const errors = watchErrors(page);
		await page.setViewportSize(size);
		await page.goto('/app/genesis/1');
		await ready(page);
		await page.keyboard.press(`${mod}+k`);
		await page.keyboard.type('isa 40:3');
		await page.keyboard.press('Enter');
		await page.waitForURL(/\/app\/isaiah\/40\?v=3/);
		await page.keyboard.press('d');
		await expect(page.getByText('Isaiah 40:3').first()).toBeVisible();
		await page.keyboard.press('Escape');
		await page.goto('/app/echoes?b=is&c=40&v=3&view=tree');
		await expect(page.locator('[data-card="is.40.3"].root')).toBeVisible();
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
		expect(overflow).toBeLessThanOrEqual(1);
		expect(errors).toEqual([]);
	});
}
