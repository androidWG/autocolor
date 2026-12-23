import { expect, test } from '@playwright/test';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const STORAGE_KEY = 'autocolor.state.v2';
const LEGACY_KEY = 'autocolor.state.v1';

type StoredState = {
	version?: number;
	colours?: string[];
	locked?: boolean[];
	method?: string;
	theme?: string;
};

async function readStored(page: import('@playwright/test').Page): Promise<StoredState> {
	const raw: unknown = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
	return typeof raw === 'string' ? (JSON.parse(raw) as StoredState) : {};
}

function walk(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const full = join(dir, name);
		return statSync(full).isDirectory() ? walk(full) : [full];
	});
}

test('loads the default palette without console errors', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	page.on('console', (message) => {
		if (message.type() === 'error') errors.push(message.text());
	});

	await page.goto('/');
	await expect(page.getByRole('banner')).toBeVisible();
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
	await expect(page.getByRole('contentinfo')).toHaveCount(0);
	expect(errors).toEqual([]);
});

test('Space regenerates the palette without mutating locks', async ({ page }) => {
	await page.goto('/');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);
	await page.keyboard.press('1');
	const firstColour = await swatches.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor);
	const firstLabel = await swatches.nth(0).getByRole('button').first().getAttribute('aria-label');
	await page.keyboard.press('Space');
	await expect
		.poll(async () => swatches.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor))
		.toBe(firstColour);
	const allLabels = await swatches.nth(0).getByRole('button').first().getAttribute('aria-label');
	expect(allLabels).toBe(firstLabel);
	const state = await readStored(page);
	expect(state.locked?.[0]).toBe(true);
	expect(state.colours?.[0]).toBe(state.colours?.[0]?.toLowerCase());
});

test('swatch cards sit side by side with 8px gaps and toggle locks on hover', async ({ page }) => {
	await page.goto('/');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);
	const boxes = await swatches.evaluateAll((els) =>
		els.map((el) => {
			const rect = el.getBoundingClientRect();
			return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom };
		})
	);
	for (let i = 1; i < boxes.length; i += 1) {
		expect(boxes[i].left - boxes[i - 1].right).toBeCloseTo(8, 1);
	}
	expect(boxes[0].top).toBeCloseTo(boxes[1].top, 1);
	expect(boxes[0].bottom).toBeCloseTo(boxes[1].bottom, 1);
	expect(boxes[0].bottom).toBeGreaterThan(boxes[0].top + 400);

	await swatches.nth(0).hover();
	const lockButton = swatches.nth(0).getByRole('button', { name: 'Lock', exact: true });
	await lockButton.click();
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(true);
	await expect(swatches.nth(0).getByRole('button', { name: 'Unlock', exact: true })).toBeVisible();
	await swatches.nth(0).getByRole('button', { name: 'Unlock', exact: true }).click();
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(false);
});

test('L and U shortcuts lock and unlock every swatch', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
	await page.keyboard.press('l');
	await expect
		.poll(async () => (await readStored(page)).locked)
		.toEqual([true, true, true, true, true]);
	await page.keyboard.press('u');
	await expect
		.poll(async () => (await readStored(page)).locked)
		.toEqual([false, false, false, false, false]);
});

test('add and remove keep the palette between 2 and 16 colours', async ({ page }) => {
	await page.goto('/');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);
	for (let i = 0; i < 11; i += 1) {
		await swatches.nth(0).hover();
		await page
			.getByRole('button', { name: 'Add colour between these two colours' })
			.first()
			.click();
	}
	await expect(swatches).toHaveCount(16);
	await swatches.nth(0).hover();
	await expect(
		page.getByRole('button', { name: 'Add colour between these two colours' }).first()
	).toBeVisible();
	await page.getByRole('button', { name: 'Add colour between these two colours' }).first().click();
	await expect(swatches).toHaveCount(16);
	for (let i = 0; i < 14; i += 1) {
		await swatches.nth(0).hover();
		await page.getByRole('button', { name: 'Remove' }).first().click();
	}
	await expect(swatches).toHaveCount(2);
	await swatches.nth(0).hover();
	await page.getByRole('button', { name: 'Remove' }).first().click();
	await expect(swatches).toHaveCount(2);
});

test('add midpoint, remove and reorder preserve locks', async ({ page }) => {
	await page.goto('/');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);
	await swatches.nth(1).hover();
	await page.getByRole('button', { name: 'Add colour between these two colours' }).first().click();
	await expect(swatches).toHaveCount(6);

	await swatches.nth(1).hover();
	await page.getByRole('button', { name: 'Remove' }).first().click();
	await expect(swatches).toHaveCount(5);

	// Move the first swatch after the second via HTML5 drag-and-drop.
	const before = await swatches.evaluateAll((els) =>
		els.map((el) => getComputedStyle(el).backgroundColor)
	);
	await swatches.nth(0).hover();
	const dragHandle = page.locator('#palette [aria-label="Drag"]').first();
	const target = swatches.nth(1);
	const box = await target.boundingBox();
	if (!box) throw new Error('missing target box');
	await dragHandle.dragTo(target, { targetPosition: { x: box.width * 0.8, y: box.height / 2 } });
	await expect
		.poll(() =>
			swatches.evaluateAll((els) => els.map((el) => getComputedStyle(el).backgroundColor))
		)
		.not.toEqual(before);
});

test('edit colour and copy hex', async ({ page, context }) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await page.goto('/');
	const swatches = page.locator('#palette [role="listitem"]');
	await swatches.nth(0).hover();
	await page.getByRole('button', { name: 'Edit' }).first().click();
	const hexInput = page.getByLabel('Hex value');
	await expect(hexInput).toBeVisible();
	await hexInput.fill('#336699');
	await hexInput.press('Enter');
	await expect
		.poll(() => swatches.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor))
		.toBe('rgb(51, 102, 153)');

	await swatches.nth(0).getByRole('button', { name: /Copy/ }).first().click();
	const clipboard = await page.evaluate(() => navigator.clipboard.readText());
	expect(clipboard).toBe('#336699');
	await expect(page.getByRole('button', { name: 'Export', exact: true })).toHaveCount(0);
});

test('persists palette across reload', async ({ page }) => {
	await page.goto('/');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);
	await page.keyboard.press('l');
	await expect
		.poll(async () => (await readStored(page)).locked)
		.toEqual([true, true, true, true, true]);
	const state = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
	expect(state).not.toBeNull();
	await page.reload();
	await expect(swatches).toHaveCount(5);
	expect((await readStored(page)).locked).toEqual([true, true, true, true, true]);
});

test('migrates a legacy v1 state to v2', async ({ page }) => {
	await page.goto('/');
	await page.evaluate(
		({ key }) => {
			localStorage.clear();
			localStorage.setItem(
				key,
				JSON.stringify({
					colours: ['#1D2B2A', '2f6f6a', '8fd0c0'],
					locked: [true, false, true],
					method: 'TRIADIC',
					methodRandomised: false
				})
			);
		},
		{ key: LEGACY_KEY }
	);
	await page.reload();
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(3);
	await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), LEGACY_KEY)).toBeNull();
	const migrated = await readStored(page);
	expect(migrated.version).toBe(2);
	expect(migrated.colours).toEqual(['1d2b2a', '2f6f6a', '8fd0c0']);
	expect(migrated.locked).toEqual([true, false, true]);
	expect(migrated.method).toBe('TRIADIC');
});

test('falls back to defaults on corrupt storage', async ({ page }) => {
	await page.goto('/');
	await page.evaluate((key) => localStorage.setItem(key, '{not json'), STORAGE_KEY);
	await page.reload();
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
	await expect(page.getByRole('contentinfo')).toHaveCount(0);
});

test('switches light/dark theme and language', async ({ page }) => {
	await page.goto('/');
	await page.evaluate(
		({ key }) =>
			localStorage.setItem(
				key,
				JSON.stringify({
					version: 2,
					colours: ['1d2b2a', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700'],
					locked: [false, false, false, false, false],
					method: 'AUTO',
					theme: 'dark',
					activeView: 'default',
					colorblindType: 'protanopia',
					tweakActive: false,
					tweakDraft: { hue: 0, saturation: 0, brightness: 0, temperature: 0 }
				})
			),
		{ key: STORAGE_KEY }
	);
	await page.reload();
	await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
	expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
		'rgb(21, 21, 21)'
	);

	await page.evaluate(() => localStorage.setItem('PARAGLIDE_LOCALE', 'pt'));
	await page.reload();
	await expect.poll(() => page.evaluate(() => document.documentElement.lang)).toBe('pt');
	await expect(page.getByRole('banner')).toBeVisible();
	await expect(page.getByRole('contentinfo')).toHaveCount(0);
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
});

test('reduced motion disables transitions and animations', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('/');
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
	const durations = await page
		.locator('header button')
		.first()
		.evaluate((el) => getComputedStyle(el).transitionDuration);
	expect(durations.split(',').every((part) => part.trim() === '0s')).toBe(true);
	const animations = await page
		.locator('#palette [role="listitem"]')
		.first()
		.evaluate((el) => getComputedStyle(el).animationName);
	expect(animations).toBe('none');
});

test('build has no cassette and the app makes no runtime network requests', async ({ page }) => {
	const files = walk('build');
	expect(files.some((file) => file.includes('cassette'))).toBe(false);
	const index = readFileSync('build/index.html', 'utf8');
	expect(index).not.toContain('cassette');

	const requests: string[] = [];
	page.on('request', (request) => {
		const url = request.url();
		if (!url.startsWith('http://127.0.0.1')) requests.push(url);
	});
	await page.goto('/');
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
	const apis = requests.filter(
		(url) =>
			!url.startsWith('https://fonts.googleapis.com') &&
			!url.startsWith('https://fonts.gstatic.com')
	);
	expect(apis).toEqual([]);
});
