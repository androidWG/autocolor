import { expect, test, type Locator, type Page } from '@playwright/test';

const STORAGE_KEY = 'autocolor.state.v2';
const BASE_COLOURS = ['2274a5', 'e7eb90', '1d2b2a', '8fd0c0'];
const BASE_LOCKS = [true, false, false, false];
const EMPTY_TWEAK = { hue: 0, saturation: 0, brightness: 0, temperature: 0 };

const FIGMA_RAMP = [
	'ffffff',
	'eef7fc',
	'ddeef8',
	'cce6f5',
	'bbddf1',
	'aad5ee',
	'99cdea',
	'88c4e7',
	'78bce3',
	'67b3e0',
	'56abdc',
	'45a3d9',
	'349ad5',
	'2a90cb',
	'2684ba',
	'2274a5',
	'1f6c98',
	'1c6087',
	'185477',
	'154866',
	'113c55',
	'0e3044',
	'0a2433',
	'071822',
	'030c11'
];

type StoredState = {
	version: number;
	colours: string[];
	locked: boolean[];
	method: string;
	theme: string;
	activeView: string;
	colorblindType: string;
	colorFormat: string;
	contrastPair: [number, number];
	tweakActive: boolean;
	tweakDraft: Record<string, number>;
	history: string[][];
	shadeAnchors: (string | null)[];
};

const DETERMINISTIC_STATE: StoredState = {
	version: 2,
	colours: BASE_COLOURS,
	locked: BASE_LOCKS,
	method: 'AUTO',
	theme: 'light',
	activeView: 'default',
	colorblindType: 'protanopia',
	colorFormat: 'hex',
	contrastPair: [0, 1],
	tweakActive: false,
	tweakDraft: EMPTY_TWEAK,
	history: [],
	shadeAnchors: [null, null, null, null]
};

function rgbCss(hex: string): string {
	const value = Number.parseInt(hex, 16);
	return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
}

function snapshotOf(state: StoredState) {
	return {
		colours: state.colours,
		locked: state.locked,
		shadeAnchors: state.shadeAnchors,
		history: state.history
	};
}

async function readStored(page: Page): Promise<StoredState> {
	const raw: unknown = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
	return JSON.parse(typeof raw === 'string' ? raw : '{}') as StoredState;
}

async function seedAndReload(page: Page, overrides: Record<string, unknown> = {}) {
	await page.goto('./');
	await page.evaluate(
		({ key, state }) => {
			localStorage.setItem(key, JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', 'en');
		},
		{ key: STORAGE_KEY, state: { ...DETERMINISTIC_STATE, ...overrides } }
	);
	await page.reload();
	const colours = (overrides.colours as string[] | undefined) ?? BASE_COLOURS;
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(colours.length);
}

function cardAt(page: Page, index: number): Locator {
	return page.locator('#palette [role="listitem"]').nth(index);
}

async function moveOutside(page: Page) {
	await page.mouse.move(4, 4);
}

async function openShades(page: Page, index: number) {
	const card = cardAt(page, index);
	await moveOutside(page);
	await card.hover();
	await card.getByRole('button', { name: 'Shades' }).click();
	await expect(card).toHaveAttribute('data-view', 'shades');
	await expect(card).toHaveAttribute('data-shades-open', 'true');
	const baseRow = card.locator('[data-shade-row][data-selected="true"]');
	await expect(baseRow).toBeFocused();
	return { card, baseRow };
}

async function openShadesByKeyboard(page: Page, index: number) {
	const card = cardAt(page, index);
	await moveOutside(page);
	await card.hover();
	const toggle = card.getByRole('button', { name: 'Shades' });
	await toggle.focus();
	await page.keyboard.press('Enter');
	await expect(card).toHaveAttribute('data-view', 'shades');
	await expect(card).toHaveAttribute('data-shades-open', 'true');
	const baseRow = card.locator('[data-shade-row][data-selected="true"]');
	await expect(baseRow).toBeFocused();
	return { card, baseRow };
}

function rowWithHex(card: Locator, hex: string): Locator {
	return card.locator('[data-shade-row]').filter({ hasText: hex.toUpperCase() }).first();
}

async function rowBackgrounds(card: Locator): Promise<string[]> {
	return card
		.locator('[data-shade-row]')
		.evaluateAll((rows) => rows.map((row) => getComputedStyle(row).backgroundColor));
}

async function rowLabels(card: Locator): Promise<string[]> {
	return card
		.locator('[data-shade-row]')
		.evaluateAll((rows) => rows.map((row) => row.getAttribute('aria-label') ?? ''));
}

test.describe('Shades view', () => {
	test('opens the exact ladder with pointer and keyboard, shows hover/focus rules, and exits untouched', async ({
		page
	}) => {
		await seedAndReload(page);
		const before = await readStored(page);
		const card = cardAt(page, 0);
		await expect(page.locator('[title]')).toHaveCount(0);

		const { baseRow } = await openShades(page, 0);
		const rows = card.locator('[data-shade-row]');
		await expect(rows).toHaveCount(25);
		expect(await rowBackgrounds(card)).toEqual(FIGMA_RAMP.map(rgbCss));
		const labels = await rowLabels(card);
		expect(labels[15]).toBe('Close shades — base 2274A5');
		expect(labels[14]).toBe('Use 2684BA (ΔL +0.060)');
		expect(labels[16]).toBe('Use 1F6C98 (ΔL -0.032)');
		await expect(baseRow).toHaveAttribute('aria-current', 'true');
		await expect(baseRow.locator('.material-color-shade-label')).toHaveText('2274A5');
		await expect(baseRow.locator('.material-color-shade-delta')).toHaveText('0.000');

		// Base row shows dot + hex at rest, delta only on hover/focus.
		const baseDot = baseRow.locator('.material-color-shade-dot');
		const baseLabel = baseRow.locator('.material-color-shade-label');
		const baseDelta = baseRow.locator('.material-color-shade-delta');
		await expect(baseDot).toHaveCSS('visibility', 'visible');
		await expect(baseDot).toHaveCSS('opacity', '1');
		await expect(baseLabel).toHaveCSS('visibility', 'visible');
		await expect(baseDelta).toHaveCSS('visibility', 'hidden');

		const nonBase = rows.nth(14);
		const nonBaseDot = nonBase.locator('.material-color-shade-dot');
		const nonBaseLabel = nonBase.locator('.material-color-shade-label');
		const nonBaseDelta = nonBase.locator('.material-color-shade-delta');
		await expect(nonBaseDot).toHaveCSS('visibility', 'hidden');
		await expect(nonBaseLabel).toHaveCSS('visibility', 'hidden');
		await expect(nonBaseDelta).toHaveCSS('visibility', 'hidden');

		await nonBase.hover();
		await expect(nonBaseLabel).toHaveCSS('visibility', 'visible');
		await expect(nonBaseDelta).toHaveCSS('visibility', 'visible');
		await expect(nonBaseDelta).toHaveText('+0.060');
		await expect(nonBaseDot).toHaveCSS('visibility', 'hidden');
		await expect(nonBaseDot).toHaveCSS('opacity', '0');
		await expect(baseDelta).toHaveCSS('visibility', 'hidden');

		await baseRow.hover();
		await expect(baseDelta).toHaveCSS('visibility', 'visible');
		await expect(baseDelta).toHaveText('0.000');
		await expect(baseDot).toHaveCSS('visibility', 'visible');
		await expect(baseLabel).toHaveCSS('visibility', 'visible');
		await expect(nonBaseDot).toHaveCSS('visibility', 'hidden');

		await moveOutside(page);
		await baseRow.focus();
		await page.keyboard.press('Tab');
		const nextRow = rows.nth(16);
		await expect(nextRow).toBeFocused();
		await expect(nextRow.locator('.material-color-shade-label')).toHaveCSS('visibility', 'visible');
		await expect(nextRow.locator('.material-color-shade-delta')).toHaveCSS('visibility', 'visible');
		await expect(nextRow.locator('.material-color-shade-dot')).toHaveCSS('visibility', 'hidden');

		// Controls, swatch chrome, split chrome and add bubble are absent in Shades.
		await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
		await expect(card.locator('.motion-swatch-surface')).toHaveCount(0);
		await expect(card.locator('[data-split-part]')).toHaveCount(0);
		await expect(
			card.getByRole('button', { name: 'Add colour between these two colours' })
		).toHaveCount(0);
		const actions = card.locator('.material-swatch-actions');
		await expect(actions).toHaveAttribute('inert', '');
		await expect(actions).toHaveAttribute('data-actions-state', 'closed');
		await expect(actions).toHaveCSS('opacity', '0');
		await expect(page.locator('[title]')).toHaveCount(0);

		// Escape closes while focus is inside the card, refocuses the toggle and changes nothing.
		await page.keyboard.press('Escape');
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
		await expect(card.getByRole('button', { name: 'Shades' })).toBeFocused();
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));

		// Base row pointer click exits without mutation, focus forcing or tooltip.
		const openAgain = await openShades(page, 0);
		await openAgain.baseRow.click();
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
		await expect(card.getByRole('button', { name: 'Shades' })).not.toBeFocused();
		const shadesTooltips = page.getByRole('tooltip').filter({ hasText: 'Shades' });
		await expect(shadesTooltips).toHaveCount(0);
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));

		// Keyboard open, then base row Space and Enter both exit without mutation or regeneration.
		await openShadesByKeyboard(page, 0);
		await page.keyboard.press('Space');
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect(card.getByRole('button', { name: 'Shades' })).toBeFocused();
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));

		await openShadesByKeyboard(page, 0);
		await page.keyboard.press('Enter');
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect(card.getByRole('button', { name: 'Shades' })).toBeFocused();
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));
	});

	test('non-base activation commits once, persists the anchor, closes, and reopens and reloads reversibly', async ({
		page
	}) => {
		await seedAndReload(page);
		const before = await readStored(page);
		const card = cardAt(page, 0);

		const { baseRow } = await openShades(page, 0);
		expect(await baseRow.getAttribute('aria-label')).toBe('Close shades — base 2274A5');
		await rowWithHex(card, '2684ba').click();
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect(card.locator('[data-shades-view]')).toHaveCount(0);
		await expect(card).toHaveCSS('background-color', rgbCss('2684ba'));
		await expect(card.getByRole('button', { name: 'Shades' })).not.toBeFocused();
		const shadesTooltips = page.getByRole('tooltip').filter({ hasText: 'Shades' });
		await expect(shadesTooltips).toHaveCount(0);
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe('2684ba');
		let stored = await readStored(page);
		expect(stored.locked).toEqual(before.locked);
		expect(stored.shadeAnchors).toEqual(['2274a5', null, null, null]);
		expect(stored.history).toEqual([before.colours]);
		expect(stored.history).toHaveLength(1);
		await expect(card).toHaveAttribute('data-locked', 'true');

		// Reopening shows the identical anchored ramp with the chosen shade as base.
		await openShades(page, 0);
		await expect(card.locator('[data-shade-row]')).toHaveCount(25);
		expect(await rowBackgrounds(card)).toEqual(FIGMA_RAMP.map(rgbCss));
		const selected = card.locator('[data-shade-row][data-selected="true"]');
		await expect(selected).toHaveAttribute('aria-label', 'Close shades — base 2684BA');
		await expect(selected).toHaveAttribute('aria-current', 'true');
		await expect(selected.locator('.material-color-shade-dot')).toHaveCSS('visibility', 'visible');
		await expect(rowWithHex(card, '2274a5')).toHaveAttribute(
			'aria-label',
			'Use 2274A5 (ΔL -0.060)'
		);
		await expect(rowWithHex(card, '1f6c98')).toHaveAttribute(
			'aria-label',
			'Use 1F6C98 (ΔL -0.092)'
		);
		await page.keyboard.press('Escape');
		await expect(card).toHaveAttribute('data-view', 'default');

		// Reload keeps the same anchored ramp and selected row.
		await page.reload();
		await expect(page.locator('#palette [role="listitem"]')).toHaveCount(4);
		await expect(cardAt(page, 0)).toHaveCSS('background-color', rgbCss('2684ba'));
		await expect(cardAt(page, 0)).toHaveAttribute('data-locked', 'true');
		await openShades(page, 0);
		expect(await rowBackgrounds(cardAt(page, 0))).toEqual(FIGMA_RAMP.map(rgbCss));
		await expect(cardAt(page, 0).locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
			'aria-label',
			'Close shades — base 2684BA'
		);
		await expect(rowWithHex(cardAt(page, 0), '2274a5')).toHaveAttribute(
			'aria-label',
			'Use 2274A5 (ΔL -0.060)'
		);

		// Repeated selection from the same ladder keeps the original anchor.
		await rowWithHex(cardAt(page, 0), '1f6c98').click();
		await expect(cardAt(page, 0)).toHaveAttribute('data-view', 'default');
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe('1f6c98');
		stored = await readStored(page);
		expect(stored.shadeAnchors[0]).toBe('2274a5');
		expect(stored.locked).toEqual(before.locked);
		expect(stored.history).toHaveLength(2);
		expect(stored.history[1][0]).toBe('2684ba');
		await openShades(page, 0);
		expect(await rowBackgrounds(cardAt(page, 0))).toEqual(FIGMA_RAMP.map(rgbCss));
		await expect(cardAt(page, 0).locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
			'aria-label',
			'Close shades — base 1F6C98'
		);
		await page.keyboard.press('Escape');

		// Keyboard Enter commits a non-base row once and closes.
		const card1 = cardAt(page, 1);
		const beforeKeyboard = await readStored(page);
		await openShadesByKeyboard(page, 1);
		await page.keyboard.press('Tab');
		const focusedNonBase = card1.locator('[data-shade-row]:focus');
		await expect(focusedNonBase).toBeVisible();
		const focusedLabel = (await focusedNonBase.getAttribute('aria-label')) ?? '';
		const focusedHex = /Use ([0-9A-F]{6})/.exec(focusedLabel)?.[1]?.toLowerCase();
		expect(focusedHex).toBeTruthy();
		await page.keyboard.press('Enter');
		await expect(card1).toHaveAttribute('data-view', 'default');
		await expect.poll(async () => (await readStored(page)).colours[1]).toBe(focusedHex);
		const afterEnter = await readStored(page);
		expect(afterEnter.shadeAnchors[1]).toBe('e7eb90');
		expect(afterEnter.locked).toEqual(beforeKeyboard.locked);
		expect(afterEnter.history).toHaveLength(beforeKeyboard.history.length + 1);
		expect(afterEnter.colours.filter((_, index) => index !== 1)).toEqual(
			beforeKeyboard.colours.filter((_, index) => index !== 1)
		);
		await expect(card1.getByRole('button', { name: 'Shades' })).toBeFocused();

		// Keyboard Space commits a non-base row once and closes.
		const card2 = cardAt(page, 2);
		const beforeSpace = await readStored(page);
		await openShadesByKeyboard(page, 2);
		await page.keyboard.press('Tab');
		const spaceRow = card2.locator('[data-shade-row]:focus');
		await expect(spaceRow).toBeVisible();
		const spaceLabel = (await spaceRow.getAttribute('aria-label')) ?? '';
		const spaceHex = /Use ([0-9A-F]{6})/.exec(spaceLabel)?.[1]?.toLowerCase();
		expect(spaceHex).toBeTruthy();
		await page.keyboard.press('Space');
		await expect(card2).toHaveAttribute('data-view', 'default');
		await expect.poll(async () => (await readStored(page)).colours[2]).toBe(spaceHex);
		const afterSpace = await readStored(page);
		expect(afterSpace.shadeAnchors[2]).toBe('1d2b2a');
		expect(afterSpace.history).toHaveLength(beforeSpace.history.length + 1);
		expect(afterSpace.colours.filter((_, index) => index !== 2)).toEqual(
			beforeSpace.colours.filter((_, index) => index !== 2)
		);
	});

	test('manual edits, generation and method changes clear anchors per the lifecycle table', async ({
		page
	}) => {
		await seedAndReload(page, {
			colours: ['2274a5', '2684ba', '1f6c98', 'e7eb90'],
			locked: [true, false, false, false],
			shadeAnchors: ['2274a5', '2274a5', '2274a5', 'e7eb90']
		});
		const cards = page.locator('#palette [role="listitem"]');
		expect((await readStored(page)).shadeAnchors).toEqual(['2274a5', '2274a5', '2274a5', 'e7eb90']);

		// Exact no-op manual edit keeps the anchor.
		await moveOutside(page);
		await cards.nth(1).hover();
		await cards.nth(1).getByRole('button', { name: 'Edit' }).click();
		const hexField = page.getByLabel('Hex value');
		await hexField.fill('2684BA');
		await page.keyboard.press('Enter');
		await cards.nth(1).getByRole('button', { name: 'Close colour picker' }).click();
		await expect(cards.nth(1).locator('[data-picker-frame]')).toHaveCount(0);
		expect(snapshotOf(await readStored(page)).shadeAnchors).toEqual([
			'2274a5',
			'2274a5',
			'2274a5',
			'e7eb90'
		]);

		// A changed manual edit clears that slot's anchor and starts a fresh ladder.
		await moveOutside(page);
		await cards.nth(1).hover();
		await cards.nth(1).getByRole('button', { name: 'Edit' }).click();
		await page.getByLabel('Hex value').fill('2684bb');
		await page.keyboard.press('Enter');
		await cards.nth(1).getByRole('button', { name: 'Close colour picker' }).click();
		await expect.poll(async () => (await readStored(page)).colours[1]).toBe('2684bb');
		let stored = await readStored(page);
		expect(stored.shadeAnchors).toEqual(['2274a5', null, '2274a5', 'e7eb90']);
		expect(stored.locked).toEqual([true, false, false, false]);
		expect(stored.history).toHaveLength(1);
		await openShades(page, 1);
		await expect(cardAt(page, 1).locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
			'aria-label',
			'Close shades — base 2684BB'
		);
		expect(await rowBackgrounds(cardAt(page, 1))).not.toEqual(FIGMA_RAMP.map(rgbCss));
		expect((await rowBackgrounds(cardAt(page, 1)))[15]).toBe(rgbCss('2378a9'));
		await page.keyboard.press('Escape');

		// Space generation preserves locked anchors and clears unlocked anchors.
		await page.locator('h1').click();
		await page.keyboard.press('Space');
		await expect.poll(async () => (await readStored(page)).history.length).toBe(2);
		stored = await readStored(page);
		expect(stored.colours[0]).toBe('2274a5');
		expect(stored.shadeAnchors).toEqual(['2274a5', null, null, null]);
		expect(stored.locked).toEqual([true, false, false, false]);

		// Method generation does the same on its regenerate path.
		await seedAndReload(page, {
			colours: ['2274a5', '2684ba', '1f6c98', 'e7eb90'],
			locked: [true, false, false, false],
			shadeAnchors: ['2274a5', '2274a5', '2274a5', 'e7eb90']
		});
		await page.getByRole('button', { name: 'Generate method Automatic' }).click();
		await page.getByRole('menuitemradio', { name: 'Monochromatic' }).click();
		await expect.poll(async () => (await readStored(page)).method).toBe('MONO');
		await expect.poll(async () => (await readStored(page)).history.length).toBe(1);
		stored = await readStored(page);
		expect(stored.colours[0]).toBe('2274a5');
		expect(stored.shadeAnchors).toEqual(['2274a5', null, null, null]);
		expect(stored.locked).toEqual([true, false, false, false]);
	});

	test('Tweak Confirm clears changed unlocked anchors and keeps locked and unchanged anchors', async ({
		page
	}) => {
		await seedAndReload(page, {
			colours: ['2274a5', '2684ba', '808080'],
			locked: [true, false, false],
			shadeAnchors: ['2274a5', '2274a5', '808080']
		});
		const header = page.getByRole('banner');
		await header.getByRole('button', { name: 'Tweak palette' }).click();
		await expect(header).toHaveAttribute('data-mode', 'tweak');
		const hue = page.getByRole('textbox', { name: 'Edit Hue' });
		await hue.click();
		await hue.fill('30');
		await page.keyboard.press('Enter');
		await expect(hue).toHaveValue('30');
		await header.getByRole('button', { name: 'Confirm' }).click();
		await expect(header).toHaveAttribute('data-mode', 'default');
		await expect.poll(async () => (await readStored(page)).colours[1]).not.toBe('2684ba');
		const stored = await readStored(page);
		expect(stored.colours[0]).toBe('2274a5');
		expect(stored.colours[2]).toBe('808080');
		expect(stored.locked).toEqual([true, false, false]);
		expect(stored.shadeAnchors).toEqual(['2274a5', null, '808080']);
		expect(stored.history).toEqual([['2274a5', '2684ba', '808080']]);
	});

	test('add, remove, reorder and contrast target insert align and move anchors', async ({
		page
	}) => {
		await seedAndReload(page, {
			colours: ['2684ba', 'e7eb90', '808080'],
			locked: [true, false, false],
			shadeAnchors: ['2274a5', 'e7eb90', '808080']
		});
		const cards = page.locator('#palette [role="listitem"]');
		await expect(cards).toHaveCount(3);

		// Add midpoint after slot 0: new slot anchor null, existing anchors shift.
		await moveOutside(page);
		await cards.nth(0).hover();
		await cards
			.nth(0)
			.getByRole('button', { name: 'Add colour between these two colours' })
			.click();
		await expect(cards).toHaveCount(4);
		let stored = await readStored(page);
		expect(stored.colours[0]).toBe('2684ba');
		expect(stored.colours[2]).toBe('e7eb90');
		expect(stored.colours[3]).toBe('808080');
		expect(stored.shadeAnchors).toEqual(['2274a5', null, 'e7eb90', '808080']);
		expect(stored.locked).toEqual([true, false, false, false]);

		// Remove the inserted midpoint: anchors realign with the original slots.
		await moveOutside(page);
		await cards.nth(1).hover();
		await cards.nth(1).getByRole('button', { name: 'Remove' }).click();
		await expect(cards).toHaveCount(3);
		stored = await readStored(page);
		expect(stored.colours).toEqual(['2684ba', 'e7eb90', '808080']);
		expect(stored.shadeAnchors).toEqual(['2274a5', 'e7eb90', '808080']);
		expect(stored.locked).toEqual([true, false, false]);

		// Reorder moves colour, lock and anchor together.
		await moveOutside(page);
		await cards.nth(0).hover();
		const grip = cards.nth(0).getByRole('button', { name: 'Drag' });
		await grip.focus();
		await page.keyboard.press('ArrowRight');
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe('e7eb90');
		stored = await readStored(page);
		expect(stored.colours).toEqual(['e7eb90', '2684ba', '808080']);
		expect(stored.shadeAnchors).toEqual(['e7eb90', '2274a5', '808080']);
		expect(stored.locked).toEqual([false, true, false]);

		// Contrast target insert: new slot anchor null, existing anchors shift.
		await moveOutside(page);
		await page.keyboard.press('Shift+C');
		await page.keyboard.press('1');
		await page.keyboard.press('b');
		await expect(cards).toHaveCount(4);
		await expect.poll(async () => (await readStored(page)).activeView).toBe('contrast');
		stored = await readStored(page);
		expect(stored.colours).toEqual(['e7eb90', '000000', '2684ba', '808080']);
		expect(stored.shadeAnchors).toEqual(['e7eb90', null, '2274a5', '808080']);
		expect(stored.locked).toEqual([false, false, true, false]);
		await page.getByRole('banner').getByRole('button', { name: 'Back' }).click();
		await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'default');
	});

	test('undo preserves valid shade anchors and aligns length-changing anchor arrays', async ({
		page
	}) => {
		await seedAndReload(page, {
			colours: ['2274a5', '2684ba', 'e7eb90'],
			locked: [true, false, false],
			shadeAnchors: ['2274a5', '2274a5', 'e7eb90']
		});
		const card = cardAt(page, 0);

		// Two shade selections record two history entries while keeping the anchor.
		await openShades(page, 0);
		await rowWithHex(card, '2684ba').click();
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe('2684ba');
		await openShades(page, 0);
		await rowWithHex(card, '2274a5').click();
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe('2274a5');
		let stored = await readStored(page);
		expect(stored.shadeAnchors[0]).toBe('2274a5');
		expect(stored.history).toHaveLength(2);

		// Undo restores the prior shade and keeps its valid anchored ladder.
		await page.locator('h1').click();
		await page.keyboard.press('Control+z');
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe('2684ba');
		stored = await readStored(page);
		expect(stored.shadeAnchors[0]).toBe('2274a5');
		expect(stored.locked).toEqual([true, false, false]);
		expect(stored.history).toHaveLength(1);
		await openShades(page, 0);
		expect(await rowBackgrounds(card)).toEqual(FIGMA_RAMP.map(rgbCss));
		await expect(card.locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
			'aria-label',
			'Close shades — base 2684BA'
		);
		await page.keyboard.press('Escape');

		// Another undo restores the original base with the anchor still valid.
		await page.locator('h1').click();
		await page.keyboard.press('Control+z');
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe('2274a5');
		stored = await readStored(page);
		expect(stored.shadeAnchors[0]).toBe('2274a5');
		expect(stored.history).toHaveLength(0);
		await openShades(page, 0);
		await expect(card.locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
			'aria-label',
			'Close shades — base 2274A5'
		);
		await page.keyboard.press('Escape');

		// Length-changing add undo truncates and validates stale positional anchors.
		await seedAndReload(page, {
			colours: ['2274a5', '2684ba', 'e7eb90'],
			locked: [false, false, false],
			shadeAnchors: ['2274a5', '2274a5', 'e7eb90']
		});
		const cards = page.locator('#palette [role="listitem"]');
		await moveOutside(page);
		await cards.nth(0).hover();
		await cards
			.nth(0)
			.getByRole('button', { name: 'Add colour between these two colours' })
			.click();
		await expect(cards).toHaveCount(4);
		await page.locator('h1').click();
		await page.keyboard.press('Control+z');
		await expect(cards).toHaveCount(3);
		stored = await readStored(page);
		expect(stored.colours).toEqual(['2274a5', '2684ba', 'e7eb90']);
		expect(stored.shadeAnchors).toEqual(['2274a5', null, null]);
		expect(stored.locked).toEqual([false, false, false]);

		// Length-changing remove undo pads missing anchors with null and validates.
		await seedAndReload(page, {
			colours: ['2274a5', '2684ba', 'e7eb90'],
			locked: [false, false, false],
			shadeAnchors: ['2274a5', '2274a5', 'e7eb90']
		});
		await moveOutside(page);
		await cards.nth(1).hover();
		await cards.nth(1).getByRole('button', { name: 'Remove' }).click();
		await expect(cards).toHaveCount(2);
		await page.locator('h1').click();
		await page.keyboard.press('Control+z');
		await expect(cards).toHaveCount(3);
		stored = await readStored(page);
		expect(stored.colours).toEqual(['2274a5', '2684ba', 'e7eb90']);
		expect(stored.shadeAnchors).toEqual(['2274a5', null, null]);
	});

	test('keyboard shortcuts keep working around shade rows and body/heading shortcuts behave unchanged', async ({
		page
	}) => {
		await seedAndReload(page, {
			colours: ['2274a5', 'e7eb90', '1d2b2a'],
			locked: [false, false, false],
			shadeAnchors: [null, null, null]
		});
		const card = cardAt(page, 0);

		// Space on the page body still regenerates.
		const beforeGenerate = await readStored(page);
		await page.locator('h1').click();
		await page.keyboard.press('Space');
		await expect.poll(async () => (await readStored(page)).history.length).toBe(1);
		const generated = await readStored(page);
		expect(generated.colours).not.toEqual(beforeGenerate.colours);
		expect(generated.shadeAnchors).toEqual([null, null, null]);

		// Lock digit shortcut still works while a shade row is focused and Shades stays open.
		await openShades(page, 0);
		await page.keyboard.press('2');
		await expect.poll(async () => (await readStored(page)).locked[1]).toBe(true);
		await expect(card).toHaveAttribute('data-view', 'shades');
		await expect(card).toHaveAttribute('data-shades-open', 'true');
		expect((await readStored(page)).history).toHaveLength(1);

		// Space on a focused non-base row activates once and does not regenerate.
		const beforeRowSpace = await readStored(page);
		await page.keyboard.press('Tab');
		const focusedRow = card.locator('[data-shade-row]:focus');
		await expect(focusedRow).toBeVisible();
		const focusedLabel = (await focusedRow.getAttribute('aria-label')) ?? '';
		const focusedHex = /Use ([0-9A-F]{6})/.exec(focusedLabel)?.[1]?.toLowerCase();
		expect(focusedHex).toBeTruthy();
		await page.keyboard.press('Space');
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe(focusedHex);
		const afterRowSpace = await readStored(page);
		expect(afterRowSpace.history).toHaveLength(beforeRowSpace.history.length + 1);
		expect(afterRowSpace.locked).toEqual(beforeRowSpace.locked);
		expect(afterRowSpace.colours.filter((_, index) => index !== 0)).toEqual(
			beforeRowSpace.colours.filter((_, index) => index !== 0)
		);

		// Base row Space only exits Shades without regenerating.
		const beforeBaseSpace = await readStored(page);
		await openShades(page, 0);
		await page.keyboard.press('Space');
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect(card.getByRole('button', { name: 'Shades' })).toBeFocused();
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(beforeBaseSpace));

		// L/U lock-all and unlock-all still work outside rows.
		await page.locator('h1').click();
		await page.keyboard.press('l');
		await expect.poll(async () => (await readStored(page)).locked).toEqual([true, true, true]);
		await page.keyboard.press('u');
		await expect.poll(async () => (await readStored(page)).locked).toEqual([false, false, false]);
		expect((await readStored(page)).history).toEqual(beforeBaseSpace.history);
	});

	test('split and Tweak precedence return to split after Shades exits', async ({ page }) => {
		await seedAndReload(page);
		const header = page.getByRole('banner');
		const card = cardAt(page, 0);

		// Entering split closes a pre-existing local Shades state.
		await openShades(page, 0);
		await header.getByRole('button', { name: 'Color blindness' }).click();
		await expect(header).toHaveAttribute('data-mode', 'colorblind');
		await expect(card).toHaveAttribute('data-view', 'split');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect(card.locator('[data-shades-view]')).toHaveCount(0);
		await expect(card.locator('[data-split-part="original"]')).toBeVisible();

		// Shades opened from split overrides split chrome; Escape returns to split.
		await moveOutside(page);
		await card.hover();
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		await expect(card.locator('[data-split-part]')).toHaveCount(0);
		await expect(card.locator('svg[viewBox="0 0 16 36"]')).toHaveCount(0);
		const baseRow = card.locator('[data-shade-row][data-selected="true"]');
		await expect(baseRow).toBeFocused();
		await page.keyboard.press('Escape');
		await expect(card).toHaveAttribute('data-view', 'split');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect(card).toHaveAttribute('data-split-controls-open', 'true');
		await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'hidden');
		await expect(card.locator('[data-split-part="simulated"]')).toBeVisible();
		await expect(card.locator('svg[viewBox="0 0 16 36"]')).toHaveCount(1);
		await expect(card.getByRole('button', { name: 'Shades' })).toBeFocused();
		await page.locator('h1').click();
		await moveOutside(page);
		await expect(card).not.toHaveAttribute('data-split-controls-open', /.*/);
		await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');
		await expect(card.locator('[data-split-part="simulated"]')).toBeVisible();

		// Entering Tweak from default with Shades open closes local Shades.
		await header.getByRole('button', { name: 'Back' }).click();
		await expect(header).toHaveAttribute('data-mode', 'default');
		await openShades(page, 0);
		await header.getByRole('button', { name: 'Tweak palette' }).click();
		await expect(header).toHaveAttribute('data-mode', 'tweak');
		await expect(card).toHaveAttribute('data-view', 'split');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect(card.locator('[data-shades-view]')).toHaveCount(0);

		// Shades opened from Tweak returns to the split preview on base-row exit.
		await moveOutside(page);
		await card.hover();
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		await expect(card.locator('[data-split-part]')).toHaveCount(0);
		const tweakBase = card.locator('[data-shade-row][data-selected="true"]');
		await expect(tweakBase).toBeFocused();
		await tweakBase.click();
		await expect(card).toHaveAttribute('data-view', 'split');
		await expect(header).toHaveAttribute('data-mode', 'tweak');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect(card.locator('[data-split-part="preview"]')).toBeVisible();
		await expect(card.getByRole('button', { name: 'Shades' })).not.toBeFocused();
		await expect(page.getByRole('tooltip').filter({ hasText: 'Shades' })).toHaveCount(0);
	});

	test('2 and 16 swatch palettes open Shades without page overflow', async ({ page }) => {
		const sixteen = Array.from({ length: 16 }, (_, index) => {
			const channel = Math.round((index / 15) * 255)
				.toString(16)
				.padStart(2, '0');
			return `${channel}3366`;
		});
		await seedAndReload(page, {
			colours: sixteen,
			locked: sixteen.map(() => false),
			shadeAnchors: sixteen.map(() => null)
		});
		await expect(page.locator('#palette [role="listitem"]')).toHaveCount(16);
		await openShades(page, 0);
		const wideCard = cardAt(page, 0);
		await expect(wideCard.locator('[data-shade-row]')).toHaveCount(25);
		const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
		expect(scrollWidth).toBeLessThanOrEqual(1448);
		await expect(wideCard.locator('[data-shade-row]').first()).toHaveCSS('overflow', 'hidden');
		await expect(page.locator('[title]')).toHaveCount(0);
		await wideCard.locator('[data-shade-row][data-selected="true"]').click();
		await expect(wideCard).toHaveAttribute('data-view', 'default');

		await seedAndReload(page, {
			colours: ['2274a5', 'e7eb90'],
			locked: [false, false],
			shadeAnchors: [null, null]
		});
		await expect(page.locator('#palette [role="listitem"]')).toHaveCount(2);
		await openShades(page, 0);
		const narrowCard = cardAt(page, 0);
		await expect(narrowCard.locator('[data-shade-row]')).toHaveCount(25);
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
			1448
		);
		await expect(page.locator('[title]')).toHaveCount(0);
	});
});

test.describe('Shades touch exits', () => {
	test.use({ hasTouch: true });

	test('touch base-row exit leaves no Shades tooltip or forced toggle focus', async ({ page }) => {
		await seedAndReload(page);
		const card = cardAt(page, 0);
		const before = await readStored(page);

		await card.hover();
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		const baseRow = card.locator('[data-shade-row][data-selected="true"]');
		await expect(baseRow).toBeFocused();
		await baseRow.tap();
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect(page.getByRole('tooltip').filter({ hasText: 'Shades' })).toHaveCount(0);
		await expect(card.getByRole('button', { name: 'Shades' })).not.toBeFocused();
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));
	});

	test('touch non-base shade selection leaves no Shades tooltip or forced toggle focus', async ({
		page
	}) => {
		await seedAndReload(page);
		const card = cardAt(page, 0);

		await card.hover();
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		await rowWithHex(card, '2684ba').tap();
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect(card).not.toHaveAttribute('data-shades-open', /.*/);
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe('2684ba');
		await expect(page.getByRole('tooltip').filter({ hasText: 'Shades' })).toHaveCount(0);
		await expect(card.getByRole('button', { name: 'Shades' })).not.toBeFocused();
		await expect(page.locator('[title]')).toHaveCount(0);
	});
});
