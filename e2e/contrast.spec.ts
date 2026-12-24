import { expect, test, type Page } from '@playwright/test';

const STORAGE_KEY = 'autocolor.state.v2';

type StoredState = {
	version?: number;
	colours?: string[];
	locked?: boolean[];
	method?: string;
	theme?: string;
	activeView?: string;
	colorblindType?: string;
	colorFormat?: string;
	tweakActive?: boolean;
	contrastPair?: [number, number];
	tweakDraft?: { hue: number; saturation: number; brightness: number; temperature: number };
};

const DETERMINISTIC_STATE = {
	version: 2,
	colours: ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'],
	locked: [true, false, true, false, false],
	method: 'AUTO',
	theme: 'light',
	activeView: 'default',
	colorblindType: 'protanopia',
	colorFormat: 'hex',
	tweakActive: false,
	contrastPair: [0, 1] as [number, number],
	tweakDraft: { hue: 0, saturation: 0, brightness: 0, temperature: 0 }
};

async function seedAndReload(page: Page, overrides: Partial<StoredState> = {}) {
	await page.goto('./');
	await page.evaluate(
		({ key, state }) => {
			localStorage.setItem(key, JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', 'en');
		},
		{ key: STORAGE_KEY, state: { ...DETERMINISTIC_STATE, ...overrides } }
	);
	await page.reload();
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(
		(overrides.colours ?? DETERMINISTIC_STATE.colours).length
	);
}

async function readStored(page: Page): Promise<StoredState> {
	const raw: unknown = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
	return typeof raw === 'string' ? (JSON.parse(raw) as StoredState) : {};
}

test('Contrast entry compares the first two swatches, persists across reload, and back exits without mutating palette state', async ({
	page,
	context
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await seedAndReload(page);
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);
	const before = await readStored(page);
	expect(before.colours).toEqual(DETERMINISTIC_STATE.colours);
	expect(before.locked).toEqual(DETERMINISTIC_STATE.locked);

	// The Step 2.2 entry rule compares the first two slots regardless of the clicked swatch.
	const third = swatches.nth(2);
	await third.hover();
	await third.getByRole('button', { name: 'Check contrast' }).click();

	const header = page.getByRole('banner');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(header).toContainText('Contrast Check');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'contrast');
	for (let index = 2; index < 5; index += 1) {
		await expect(swatches.nth(index)).toHaveAttribute('data-view', 'disabled');
		await expect(swatches.nth(index)).toHaveAttribute('aria-disabled', 'true');
		await expect(swatches.nth(index).locator('button')).toHaveCount(0);
		await expect(swatches.nth(index)).not.toHaveAttribute('tabindex', /.*/);
	}

	await expect(
		swatches.nth(0).locator('[role="group"][aria-label="Contrast check results"]')
	).toBeVisible();
	await expect(
		swatches
			.nth(0)
			.locator(
				'[role="group"][aria-label="Large text preview: AA Pass, AAA Pass. Contrast ratio 8.69:1."]'
			)
	).toBeVisible();
	await expect(
		swatches.nth(1).locator('[role="group"][aria-label="Contrast check results"]')
	).toBeVisible();

	const firstStats = swatches.nth(0).locator('.sr-only').locator('..').locator('..');
	const secondStats = swatches.nth(1).locator('.sr-only').locator('..').locator('..');
	await expect(firstStats.locator(':scope > div').nth(3)).toContainText('LC');
	await expect(firstStats.locator(':scope > div').nth(3)).toContainText('+');
	await expect(firstStats.locator(':scope > div').nth(3)).toContainText('79.7');
	await expect(secondStats.locator(':scope > div').nth(3)).toContainText('LC');
	await expect(secondStats.locator(':scope > div').nth(3)).toContainText('-');
	await expect(secondStats.locator(':scope > div').nth(3)).toContainText('82.1');

	await expect.poll(async () => (await readStored(page)).activeView).toBe('contrast');
	let stored = await readStored(page);
	expect(stored.contrastPair).toEqual([0, 1]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);

	// Compared swatches keep copy-hex and have no hover chrome or swap control.
	await swatches.nth(0).hover();
	await expect(swatches.nth(0).locator('.material-swatch-controls')).toHaveCount(0);
	await expect(swatches.nth(0).locator('button')).toHaveCount(1);
	await expect(swatches.nth(0).locator('button[aria-label="Copy #e7eb90"]')).toBeVisible();
	await swatches.nth(0).locator('button[aria-label="Copy #e7eb90"]').click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('#E7EB90');
	await expect(page.locator('[title]')).toHaveCount(0);

	await page.reload();
	await expect(swatches).toHaveCount(5);
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(2)).toHaveAttribute('data-view', 'disabled');
	stored = await readStored(page);
	expect(stored.activeView).toBe('contrast');
	expect(stored.contrastPair).toEqual([0, 1]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);

	await header.getByRole('button', { name: 'Back' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	for (let index = 0; index < 5; index += 1) {
		const card = swatches.nth(index);
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect(card).not.toHaveAttribute('aria-disabled', 'true');
	}
	await expect(page.locator('[title]')).toHaveCount(0);
	await expect.poll(async () => (await readStored(page)).activeView).toBe('default');
	stored = await readStored(page);
	expect(stored.contrastPair).toEqual([0, 1]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);
});

test('restores a persisted contrast pair, clears an impossible tweak combination, and keeps the pair on exit', async ({
	page
}) => {
	const colours = ['1d2b2a', '2f6f6a', 'e7eb90', '632b30'];
	const locked = [true, false, false, true];
	await seedAndReload(page, {
		colours,
		locked,
		activeView: 'contrast',
		contrastPair: [2, 3],
		tweakActive: true
	});
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(4);
	const header = page.getByRole('banner');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'disabled');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'disabled');
	await expect(swatches.nth(2)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(3)).toHaveAttribute('data-view', 'contrast');

	const firstStats = swatches.nth(2).locator('.sr-only').locator('..').locator('..');
	const secondStats = swatches.nth(3).locator('.sr-only').locator('..').locator('..');
	await expect(firstStats.locator(':scope > div').nth(3)).toContainText('+');
	await expect(firstStats.locator(':scope > div').nth(3)).toContainText('79.7');
	await expect(secondStats.locator(':scope > div').nth(3)).toContainText('-');
	await expect(secondStats.locator(':scope > div').nth(3)).toContainText('82.1');

	await expect.poll(async () => (await readStored(page)).tweakActive).toBe(false);
	let stored = await readStored(page);
	expect(stored.activeView).toBe('contrast');
	expect(stored.contrastPair).toEqual([2, 3]);
	expect(stored.colours).toEqual(colours);
	expect(stored.locked).toEqual(locked);

	await page.reload();
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(swatches.nth(2)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(3)).toHaveAttribute('data-view', 'contrast');
	stored = await readStored(page);
	expect(stored.contrastPair).toEqual([2, 3]);
	expect(stored.colours).toEqual(colours);
	expect(stored.locked).toEqual(locked);

	await header.getByRole('button', { name: 'Back' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	for (let index = 0; index < 4; index += 1) {
		await expect(swatches.nth(index)).toHaveAttribute('data-view', 'default');
	}
	await expect.poll(async () => (await readStored(page)).activeView).toBe('default');
	stored = await readStored(page);
	expect(stored.contrastPair).toEqual([2, 3]);
	expect(stored.colours).toEqual(colours);
	expect(stored.locked).toEqual(locked);
});
