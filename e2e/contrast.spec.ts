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

test('keyboard contrast selection picks a pair, persists across reload, cancels with Escape, and leaves palette state untouched', async ({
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

	// Shift+C waits for a digit; invalid digits and B do nothing while no source is picked.
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('9');
	await page.keyboard.press('0');
	await page.keyboard.press('b');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'default');

	// First pick enters Contrast Drag Out without toggling the locked swatch or leaving the view.
	await page.keyboard.press('1');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');
	await expect(swatches.nth(0).getByRole('group', { name: 'Basic contrast check' })).toBeVisible();
	await expect(
		swatches.nth(0).getByRole('button', { name: 'Compare with pure black, Pass' })
	).toBeVisible();
	await expect(
		swatches.nth(0).getByRole('button', { name: 'Compare with pure white, Fail' })
	).toBeVisible();
	await expect(swatches.nth(0)).toHaveAttribute('data-locked', 'true');
	expect((await readStored(page)).activeView).toBe('default');

	// Same swatch twice is ignored and waits for a valid target.
	await page.keyboard.press('1');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');

	// Escape cancels mid-selection without changing palette state.
	await page.keyboard.press('Escape');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'default');
	await expect(swatches.nth(0).locator('.material-contrast-pill')).toHaveCount(0);
	await expect.poll(async () => (await readStored(page)).activeView).toBe('default');
	let stored = await readStored(page);
	expect(stored.contrastPair).toEqual([0, 1]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);

	// Complete a pair with swatches 1 and 3 (slots 0 and 2).
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');
	await page.keyboard.press('3');

	const header = page.getByRole('banner');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(header).toContainText('Contrast Check');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(2)).toHaveAttribute('data-view', 'contrast');
	for (const index of [1, 3, 4]) {
		await expect(swatches.nth(index)).toHaveAttribute('data-view', 'disabled');
		await expect(swatches.nth(index)).toHaveAttribute('aria-disabled', 'true');
		await expect(swatches.nth(index).locator('button')).toHaveCount(0);
		await expect(swatches.nth(index)).not.toHaveAttribute('tabindex', /.*/);
	}

	await expect(
		swatches.nth(0).locator('[role="group"][aria-label="Contrast check results"]')
	).toBeVisible();
	await expect(
		swatches.nth(2).locator('[role="group"][aria-label="Contrast check results"]')
	).toBeVisible();
	await expect(swatches.nth(0)).toHaveAttribute('data-locked', 'true');
	await expect(swatches.nth(2)).toHaveAttribute('data-locked', 'true');

	await expect.poll(async () => (await readStored(page)).activeView).toBe('contrast');
	stored = await readStored(page);
	expect(stored.contrastPair).toEqual([0, 2]);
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
	await expect(swatches.nth(2)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'disabled');
	stored = await readStored(page);
	expect(stored.activeView).toBe('contrast');
	expect(stored.contrastPair).toEqual([0, 2]);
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
	expect(stored.contrastPair).toEqual([0, 2]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);
});

test('pill targets show a copy cursor and pure-colour tooltips without native titles', async ({
	page
}) => {
	await seedAndReload(page, {
		colours: ['e7eb90', '632b30', '8fd0c0'],
		locked: [false, false, false]
	});
	const swatches = page.locator('#palette [role="listitem"]');
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');
	const black = swatches.nth(0).getByRole('button', { name: 'Compare with pure black, Pass' });
	const white = swatches.nth(0).getByRole('button', { name: 'Compare with pure white, Fail' });
	await expect(black).toBeVisible();
	await expect(white).toBeVisible();
	expect(await black.evaluate((element) => getComputedStyle(element).cursor)).toBe('copy');
	expect(await white.evaluate((element) => getComputedStyle(element).cursor)).toBe('copy');
	await black.hover();
	const tooltip = page.getByRole('tooltip');
	await expect(tooltip).toHaveText('Compare with pure black');
	await white.hover();
	await expect(tooltip).toHaveText('Compare with pure white');
	await expect(swatches.nth(0).locator('[title]')).toHaveCount(0);
	await expect(page.locator('[title]')).toHaveCount(0);
	await expect(black).toHaveAttribute('aria-keyshortcuts', 'B');
	await expect(white).toHaveAttribute('aria-keyshortcuts', 'W');
});

test('pointer drag from the contrast button onto another swatch enters Contrast Check without mutating palette state', async ({
	page
}) => {
	await seedAndReload(page);
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);
	const before = await readStored(page);

	const source = swatches.nth(1);
	const target = swatches.nth(3);
	await source.hover();
	const trigger = source.getByRole('button', { name: 'Check contrast' });
	await expect(trigger).toBeVisible();
	const actions = source.locator('.material-swatch-actions');
	await expect(actions).toHaveAttribute('data-actions-state', 'open');
	await actions.evaluate(async (element) => {
		await Promise.all(
			element
				.getAnimations({ subtree: true })
				.map((animation) => animation.finished.catch(() => {}))
		);
	});
	const sourceBox = await trigger.boundingBox();
	const targetBox = await target.boundingBox();
	if (!sourceBox || !targetBox) throw new Error('missing drag boxes');
	await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
	await page.mouse.down();
	await page.mouse.move(
		sourceBox.x + sourceBox.width / 2 + 10,
		sourceBox.y + sourceBox.height / 2 + 10,
		{ steps: 5 }
	);
	await expect(source).toHaveAttribute('data-view', 'contrast-drag-out');
	await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
		steps: 15
	});
	await expect(target).toHaveAttribute('data-view', 'contrast-drag-in');
	await expect(source).toHaveAttribute('data-view', 'contrast-drag-out');
	await page.mouse.up();

	const header = page.getByRole('banner');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(3)).toHaveAttribute('data-view', 'contrast');
	for (const index of [0, 2, 4]) {
		await expect(swatches.nth(index)).toHaveAttribute('data-view', 'disabled');
	}
	await expect.poll(async () => (await readStored(page)).activeView).toBe('contrast');
	let stored = await readStored(page);
	expect(stored.contrastPair).toEqual([1, 3]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);
	await expect(page.locator('[title]')).toHaveCount(0);

	await header.getByRole('button', { name: 'Back' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	stored = await readStored(page);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);
});

test('keyboard B adds a pure black contrast target beside the source while preserving existing colours and locks', async ({
	page
}) => {
	await seedAndReload(page, {
		colours: ['e7eb90', '632b30', '8fd0c0'],
		locked: [true, false, true]
	});
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(3);

	await page.keyboard.press('Shift+C');
	await page.keyboard.press('2');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'contrast-drag-out');
	await page.keyboard.press('b');

	await expect(swatches).toHaveCount(4);
	await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'contrast');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(2)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(2)).toHaveCSS('background-color', 'rgb(0, 0, 0)');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'disabled');
	await expect(swatches.nth(3)).toHaveAttribute('data-view', 'disabled');

	await expect.poll(async () => (await readStored(page)).activeView).toBe('contrast');
	const stored = await readStored(page);
	expect(stored.colours).toEqual(['e7eb90', '632b30', '000000', '8fd0c0']);
	expect(stored.locked).toEqual([true, false, false, true]);
	expect(stored.contrastPair).toEqual([1, 2]);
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
