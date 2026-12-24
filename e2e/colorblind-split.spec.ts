import { expect, test, type Locator, type Page } from '@playwright/test';

const STORAGE_KEY = 'autocolor.state.v2';
const COLOURS = ['2274a5', 'ff0000', '00ff00', '0000ff'];
const LOCKED = [true, false, true, false];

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
};

const DETERMINISTIC_STATE = {
	version: 2,
	colours: COLOURS,
	locked: LOCKED,
	method: 'AUTO',
	theme: 'light',
	activeView: 'default',
	colorblindType: 'protanopia',
	colorFormat: 'hex',
	tweakActive: false,
	contrastPair: [0, 1] as [number, number],
	tweakDraft: { hue: 0, saturation: 0, brightness: 0, temperature: 0 }
};

const EXPECTED = {
	protanopia: ['5D6FA8', '271D00', 'FFC900', '0019FF'],
	deuteranopia: ['4B5FA4', '5E4700', 'DBAB0B', '000CF7'],
	tritanopia: ['048283', 'FF0001', '00EDB0', '00264D'],
	achromatopsia: ['666666', '363636', 'B6B6B6', '121212']
} as const;

const ROUND_NOTCH_RADIUS = 39;
const ROUND_NOTCH_DEPTH = ROUND_NOTCH_RADIUS - 8 / 2;
const ROUND_NOTCH_CLEARANCE = ROUND_NOTCH_RADIUS - 46 / 2;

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
	const colours = (overrides.colours as string[] | undefined) ?? COLOURS;
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(colours.length);
}

function rgbCss(hex: string): string {
	const value = Number.parseInt(hex, 16);
	return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
}

async function splitLabels(card: Locator): Promise<[string, string]> {
	const texts = await card.locator('[data-split-part] .material-color-code').allTextContents();
	return [texts[0]?.trim() ?? '', texts[1]?.trim() ?? ''];
}

async function expectSplitFaces(
	cards: Locator,
	colours: readonly string[],
	simulated: readonly string[]
) {
	for (let index = 0; index < colours.length; index += 1) {
		const card = cards.nth(index);
		await expect(card).toHaveAttribute('data-view', 'split');
		await expect(card).toHaveCSS('background-color', rgbCss(colours[index]));
		expect(await splitLabels(card)).toEqual([colours[index].toUpperCase(), simulated[index]]);
	}
}

async function selectFilter(page: Page, current: string, next: string) {
	await page.getByRole('button', { name: `Color blindness type ${current}` }).click();
	const menu = page.getByRole('menu');
	await expect(menu).toBeVisible();
	await menu.getByRole('menuitemradio', { name: next }).click();
	await expect(menu).not.toBeVisible();
	await expect(page.getByRole('button', { name: `Color blindness type ${next}` })).toBeVisible();
}

async function moveOutside(page: Page) {
	await page.mouse.move(5, 5);
}

test('colorblind split view updates with filter and palette, keeps display-only invariants, and copies both codes', async ({
	page,
	context
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await seedAndReload(page);
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');
	await expect(page.locator('[title]')).toHaveCount(0);

	await header.getByRole('button', { name: 'Color blindness' }).click();
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await expectSplitFaces(cards, COLOURS, EXPECTED.protanopia);
	let stored = await readStored(page);
	expect(stored.colours).toEqual(COLOURS);
	expect(stored.locked).toEqual(LOCKED);
	expect(stored.activeView).toBe('split');
	expect(stored.colorblindType).toBe('protanopia');

	await selectFilter(page, 'Protanopia', 'Deuteranopia');
	await expectSplitFaces(cards, COLOURS, EXPECTED.deuteranopia);
	stored = await readStored(page);
	expect(stored.colours).toEqual(COLOURS);
	expect(stored.locked).toEqual(LOCKED);
	expect(stored.colorblindType).toBe('deuteranopia');

	const trigger = page.getByRole('button', { name: 'Color blindness type Deuteranopia' });
	await trigger.focus();
	await page.keyboard.press('Enter');
	await expect(page.getByRole('menu')).toBeVisible();
	await page.keyboard.press('End');
	await page.keyboard.press('ArrowUp');
	await page.keyboard.press('Enter');
	await expect(page.getByRole('menu')).not.toBeVisible();
	await expect(page.getByRole('button', { name: 'Color blindness type Tritanopia' })).toBeVisible();
	await expectSplitFaces(cards, COLOURS, EXPECTED.tritanopia);
	stored = await readStored(page);
	expect(stored.colours).toEqual(COLOURS);
	expect(stored.locked).toEqual(LOCKED);
	expect(stored.colorblindType).toBe('tritanopia');

	await selectFilter(page, 'Tritanopia', 'Achromatopsia');
	await expectSplitFaces(cards, COLOURS, EXPECTED.achromatopsia);
	stored = await readStored(page);
	expect(stored.colours).toEqual(COLOURS);
	expect(stored.locked).toEqual(LOCKED);
	expect(stored.colorblindType).toBe('achromatopsia');

	await page.reload();
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await expect(
		page.getByRole('button', { name: 'Color blindness type Achromatopsia' })
	).toBeVisible();
	await expectSplitFaces(cards, COLOURS, EXPECTED.achromatopsia);
	stored = await readStored(page);
	expect(stored.colours).toEqual(COLOURS);
	expect(stored.locked).toEqual(LOCKED);
	expect(stored.activeView).toBe('split');
	expect(stored.colorblindType).toBe('achromatopsia');

	await selectFilter(page, 'Achromatopsia', 'Protanopia');
	await expectSplitFaces(cards, COLOURS, EXPECTED.protanopia);

	// Copy both codes; the simulated copy is clipboard-only and never mutates storage.
	await moveOutside(page);
	const beforeCopy = await readStored(page);
	const topOriginal = cards.nth(0).locator('[data-split-part="original"] button');
	await expect(topOriginal).toBeVisible();
	await topOriginal.evaluate((element) => (element as HTMLButtonElement).click());
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('#2274A5');
	await cards.nth(0).locator('[data-split-part="simulated"] button').click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('#5D6FA8');
	const afterCopy = await readStored(page);
	expect(afterCopy).toEqual(beforeCopy);
	await expect(page.locator('[title]')).toHaveCount(0);
	await moveOutside(page);

	// Split disables Contrast Check entry by button and keyboard.
	const cardZero = cards.nth(0);
	await cardZero.hover();
	const contrastButton = cardZero.getByRole('button', { name: 'Check contrast' });
	await expect(contrastButton).toBeDisabled();
	await expect(contrastButton).toHaveAttribute('aria-disabled', 'true');
	await expect(contrastButton).not.toHaveAttribute('aria-keyshortcuts', /.*/);
	await expect(contrastButton).not.toHaveAttribute('draggable', 'true');
	await page.locator('h1').click();
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('9');
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await expect(page.locator('.material-contrast-pill')).toHaveCount(0);
	await expectSplitFaces(cards, COLOURS, EXPECTED.protanopia);
	stored = await readStored(page);
	expect(stored.activeView).toBe('split');
	expect(stored.locked).toEqual(LOCKED);

	// Lock toggle then edit hex in split view.
	await page.locator('h1').click();
	await page.keyboard.press('4');
	await expect.poll(async () => (await readStored(page)).locked[3]).toBe(true);
	await expect(cards.nth(3)).toHaveAttribute('data-locked', 'true');
	await page.keyboard.press('4');
	await expect.poll(async () => (await readStored(page)).locked[3]).toBe(false);
	await cards.nth(1).hover();
	await cards.nth(1).getByRole('button', { name: 'Edit' }).click();
	await expect(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
	await page.getByLabel('Hex value').fill('123456');
	await expect.poll(async () => (await readStored(page)).colours[1]).toBe('123456');
	await cards.nth(1).getByRole('button', { name: 'Close colour picker' }).click();
	await expect.poll(() => cards.nth(1).locator('[data-picker-frame]').count()).toBe(0);
	expect(await splitLabels(cards.nth(1))).toEqual(['123456', '283358']);
	stored = await readStored(page);
	expect(stored.colours).toEqual(['2274a5', '123456', '00ff00', '0000ff']);
	expect(stored.locked).toEqual(LOCKED);

	// Generate with locks: locked slots and their split faces stay, free slots update.
	await moveOutside(page);
	await page.locator('h1').click();
	await page.keyboard.press('Space');
	await expect.poll(async () => (await readStored(page)).colours[0]).toBe('2274a5');
	stored = await readStored(page);
	expect(stored.colours[0]).toBe('2274a5');
	expect(stored.colours[2]).toBe('00ff00');
	expect(stored.locked).toEqual(LOCKED);
	expect(await splitLabels(cards.nth(0))).toEqual(['2274A5', '5D6FA8']);
	expect(await splitLabels(cards.nth(2))).toEqual(['00FF00', 'FFC900']);
	for (const index of [1, 3]) {
		const [original, simulated] = await splitLabels(cards.nth(index));
		expect(original).toBe(stored.colours[index].toUpperCase());
		expect(simulated).toMatch(/^[0-9A-F]{6}$/);
	}

	// Back exits to default with the filter retained, and Contrast Check works again.
	await header.getByRole('button', { name: 'Back' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	for (let index = 0; index < 4; index += 1) {
		await expect(cards.nth(index)).toHaveAttribute('data-view', 'default');
	}
	stored = await readStored(page);
	expect(stored.activeView).toBe('default');
	expect(stored.colorblindType).toBe('protanopia');
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await page.keyboard.press('2');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast');
	await expect(cards.nth(1)).toHaveAttribute('data-view', 'contrast');

	await header.getByRole('button', { name: 'Back' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	await header.getByRole('button', { name: 'Color blindness' }).click();
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await expect(page.getByRole('button', { name: 'Color blindness type Protanopia' })).toBeVisible();
	await expect(cards.nth(0)).toHaveAttribute('data-view', 'split');
	expect(await splitLabels(cards.nth(0))).toEqual(['2274A5', '5D6FA8']);
	expect(await splitLabels(cards.nth(2))).toEqual(['00FF00', 'FFC900']);
	await expect(page.locator('[title]')).toHaveCount(0);
});

test('split controls stay in the top half, hide/restore the original label and handle the picker edge', async ({
	page,
	context
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await seedAndReload(page, {
		colours: ['e7eb90', '632b30', '8fd0c0'],
		locked: [true, false, false],
		activeView: 'split',
		colorblindType: 'protanopia'
	});
	const cards = page.locator('#palette [role="listitem"]');
	const header = page.getByRole('banner');
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	for (let index = 0; index < 3; index += 1) {
		await expect(cards.nth(index)).toHaveAttribute('data-view', 'split');
	}
	const lockedCard = cards.nth(0);
	let cardBox = (await lockedCard.boundingBox())!;
	expect(cardBox.height).toBeCloseTo(946, 0);
	const halfHeight = (cardBox.height - 8) / 2;
	const circle = lockedCard.locator('.material-swatch-controls');
	await expect(circle).toHaveAttribute('data-controls-state', 'locked-rest');
	await expect.poll(async () => Math.round((await circle.boundingBox())!.height)).toBe(44);
	const circleBox = (await circle.boundingBox())!;
	expect(circleBox.width).toBeCloseTo(44, 0);
	expect(circleBox.height).toBeCloseTo(44, 0);
	expect(circleBox.y - cardBox.y).toBeCloseTo(0.5 * cardBox.height - 112, 0);
	expect(cardBox.y + halfHeight - (circleBox.y + circleBox.height)).toBeCloseTo(64, 0);
	expect(circleBox.y + circleBox.height).toBeLessThan(cardBox.y + halfHeight - 39);
	const lockedOriginal = lockedCard.locator('[data-split-part="original"]');
	const lockedSimulated = lockedCard.locator('[data-split-part="simulated"]');
	await expect(lockedOriginal).toHaveCSS('visibility', 'visible');
	await expect(lockedSimulated).toBeVisible();
	const labelBox = (await lockedOriginal.boundingBox())!;
	expect(circleBox.y).toBeGreaterThan(labelBox.y + labelBox.height);
	await expect(lockedCard).not.toHaveAttribute('data-split-controls-open', /.*/);

	await lockedCard.hover();
	await expect(lockedCard).toHaveAttribute('data-split-controls-open', 'true');
	await expect(circle).toHaveAttribute('data-controls-state', 'open');
	await expect.poll(async () => Math.round((await circle.boundingBox())!.height)).toBe(212);
	cardBox = (await lockedCard.boundingBox())!;
	const openBox = (await circle.boundingBox())!;
	expect(openBox.width).toBeCloseTo(58, 0);
	expect(openBox.height).toBeCloseTo(212, 0);
	expect(openBox.y - cardBox.y).toBeCloseTo(0.25 * cardBox.height - 108, 0);
	expect(openBox.x + openBox.width / 2).toBeCloseTo(cardBox.x + cardBox.width / 2, 0);
	expect(openBox.y - cardBox.y).toBeGreaterThan(43);
	expect(openBox.y + openBox.height).toBeLessThan(cardBox.y + halfHeight);
	await expect(lockedOriginal).toHaveCSS('visibility', 'hidden');
	await expect(lockedOriginal).toBeHidden();
	await expect(lockedSimulated).toBeVisible();
	const topButton = lockedCard.locator('[data-split-part="original"] button');
	expect(
		await topButton.evaluate((element) => {
			(element as HTMLButtonElement).focus();
			return document.activeElement === element;
		})
	).toBe(false);

	await moveOutside(page);
	await expect(circle).toHaveAttribute('data-controls-state', 'locked-rest');
	await expect(lockedCard).not.toHaveAttribute('data-split-controls-open', /.*/);
	await expect(lockedOriginal).toHaveCSS('visibility', 'visible');
	await expect(lockedOriginal).toBeVisible();
	await expect.poll(async () => Math.round((await circle.boundingBox())!.height)).toBe(44);

	const unlockedCard = cards.nth(1);
	const unlockedControls = unlockedCard.locator('.material-swatch-controls');
	const unlockedOriginal = unlockedCard.locator('[data-split-part="original"]');
	const unlockedSimulated = unlockedCard.locator('[data-split-part="simulated"]');
	await expect(unlockedControls).toHaveAttribute('data-controls-state', 'hidden');
	await expect(unlockedOriginal).toHaveCSS('visibility', 'visible');
	await expect(unlockedSimulated).toBeVisible();
	const hiddenTop = await unlockedControls.evaluate((element) =>
		Number.parseFloat(getComputedStyle(element).top)
	);
	expect(hiddenTop).toBeCloseTo(0.25 * 946 - 108, 0);

	await unlockedCard.hover();
	await expect(unlockedControls).toHaveAttribute('data-controls-state', 'open');
	await expect(unlockedCard).toHaveAttribute('data-split-controls-open', 'true');
	await expect(unlockedOriginal).toHaveCSS('visibility', 'hidden');
	await expect(unlockedSimulated).toBeVisible();
	await moveOutside(page);
	await expect(unlockedControls).toHaveAttribute('data-controls-state', 'hidden');
	await expect(unlockedCard).not.toHaveAttribute('data-split-controls-open', /.*/);
	await expect(unlockedOriginal).toHaveCSS('visibility', 'visible');

	// Picker-open in split: picker stays in the top original half, the round-notch X
	// closes it, and the bottom simulated label stays visible and copyable.
	await unlockedCard.hover();
	await unlockedCard.getByRole('button', { name: 'Edit' }).click();
	await expect(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
	await expect(unlockedCard).toHaveAttribute('data-picker-open', 'true');
	await expect(unlockedCard).toHaveAttribute('data-view', 'split');
	await expect(unlockedCard).not.toHaveAttribute('data-split-controls-open', /.*/);
	await expect(unlockedCard.locator('.material-swatch-controls')).toHaveCount(0);
	await expect(unlockedCard.locator('svg[viewBox="0 0 16 36"]')).toHaveCount(0);
	await expect(unlockedCard.locator('[data-split-part]')).toHaveCount(2);
	const originalPart = unlockedCard.locator('[data-split-part="original"]');
	const simulatedPart = unlockedCard.locator('[data-split-part="simulated"]');
	await expect(originalPart).toHaveCSS('visibility', 'hidden');
	await expect(simulatedPart).toBeVisible();
	await expect(
		unlockedCard.locator('[data-picker-frame] button[aria-label="Close colour picker"]')
	).toHaveCount(0);
	const pickerBox = (await unlockedCard.locator('.material-picker-card').boundingBox())!;
	cardBox = (await unlockedCard.boundingBox())!;
	const pickerHalfHeight = (cardBox.height - 8) / 2;
	expect(pickerBox.x + pickerBox.width / 2).toBeCloseTo(cardBox.x + cardBox.width / 2, 0);
	expect(pickerBox.y + pickerBox.height / 2).toBeCloseTo(cardBox.y + pickerHalfHeight / 2, 0);
	expect(pickerBox.y).toBeGreaterThanOrEqual(cardBox.y);
	expect(pickerBox.y + pickerBox.height).toBeLessThanOrEqual(
		cardBox.y + pickerHalfHeight - ROUND_NOTCH_DEPTH
	);
	const middleClose = unlockedCard.getByRole('button', { name: 'Close colour picker' });
	await expect(middleClose).toBeVisible();
	const middleBox = (await middleClose.boundingBox())!;
	expect(middleBox.width).toBeCloseTo(46, 0);
	expect(middleBox.height).toBeCloseTo(46, 0);
	expect(ROUND_NOTCH_CLEARANCE).toBe(16);
	expect(middleBox.x + middleBox.width / 2).toBeCloseTo(cardBox.x + cardBox.width / 2, 0);
	expect(middleBox.y + middleBox.height / 2).toBeCloseTo(cardBox.y + cardBox.height / 2, 0);
	expect(middleBox.y).toBeGreaterThan(pickerBox.y + pickerBox.height);

	const surfacePaths = unlockedCard.locator('.motion-swatch-surface path');
	await expect(surfacePaths).toHaveCount(2);
	const topRoundPath = (await surfacePaths.nth(0).getAttribute('d'))!;
	const bottomRoundPath = (await surfacePaths.nth(1).getAttribute('d'))!;
	expect(topRoundPath).toContain(` ${pickerHalfHeight - ROUND_NOTCH_DEPTH} C `);
	expect(topRoundPath).not.toContain(`V ${pickerHalfHeight - 14.5}`);
	expect(bottomRoundPath).toContain(` ${ROUND_NOTCH_DEPTH} C `);
	expect(bottomRoundPath).not.toContain('V 14.5');

	await expect(simulatedPart.locator('.material-color-code')).toHaveText('333230');
	await simulatedPart.locator('button').click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('#333230');
	expect(
		await originalPart.locator('button').evaluate((element) => {
			(element as HTMLButtonElement).focus();
			return document.activeElement === element;
		})
	).toBe(false);

	await middleClose.click();
	await expect.poll(() => unlockedCard.locator('[data-picker-frame]').count()).toBe(0);
	await expect(unlockedCard).not.toHaveAttribute('data-picker-open', /.*/);
	await expect(unlockedCard.getByRole('button', { name: 'Edit' })).toBeFocused();
	await expect(unlockedCard.locator('[data-split-part]')).toHaveCount(2);
	await expect(unlockedCard.locator('svg[viewBox="0 0 16 36"]')).toHaveCount(1);
	const restoredTopPath = (await surfacePaths.nth(0).getAttribute('d'))!;
	const restoredBottomPath = (await surfacePaths.nth(1).getAttribute('d'))!;
	expect(restoredTopPath).toContain(`V ${pickerHalfHeight - 14.5}`);
	expect(restoredTopPath).not.toContain(` ${pickerHalfHeight - ROUND_NOTCH_DEPTH} C `);
	expect(restoredBottomPath).toContain('V 14.5');
	expect(restoredBottomPath).not.toContain(` ${ROUND_NOTCH_DEPTH} C `);
	await moveOutside(page);
	await expect(unlockedCard.locator('[data-split-part="original"]')).toHaveCSS(
		'visibility',
		'visible'
	);
	await expect(page.locator('[title]')).toHaveCount(0);
});

test('split controls stay inside the top half at a ~700px desktop viewport', async ({ page }) => {
	await page.setViewportSize({ width: 1448, height: 700 });
	await seedAndReload(page, {
		colours: ['e7eb90', '632b30', '8fd0c0'],
		locked: [true, false, false],
		activeView: 'split',
		colorblindType: 'protanopia'
	});
	const card = page.locator('#palette [role="listitem"]').first();
	const cardBox = (await card.boundingBox())!;
	expect(cardBox.height).toBeCloseTo(622, 0);
	const halfHeight = (cardBox.height - 8) / 2;
	const controls = card.locator('.material-swatch-controls');
	await expect(controls).toHaveAttribute('data-controls-state', 'locked-rest');
	await expect.poll(async () => Math.round((await controls.boundingBox())!.height)).toBe(44);
	await expect
		.poll(async () => Math.round((await controls.boundingBox())!.y - cardBox.y))
		.toBe(199);
	const circleBox = (await controls.boundingBox())!;
	expect(circleBox.y - cardBox.y).toBeCloseTo(0.5 * cardBox.height - 112, 0);
	expect(cardBox.y + halfHeight - (circleBox.y + circleBox.height)).toBeCloseTo(64, 0);
	expect(circleBox.y + circleBox.height).toBeLessThan(cardBox.y + halfHeight - 39);
	await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');

	await card.hover();
	await expect(card).toHaveAttribute('data-split-controls-open', 'true');
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect.poll(async () => Math.round((await controls.boundingBox())!.height)).toBe(212);
	const openBox = (await controls.boundingBox())!;
	expect(openBox.y - cardBox.y).toBeCloseTo(0.25 * cardBox.height - 108, 0);
	expect(openBox.y - cardBox.y).toBeGreaterThan(43);
	expect(openBox.y - cardBox.y).toBeGreaterThan(36);
	expect(openBox.y + openBox.height).toBeLessThan(cardBox.y + halfHeight);
	await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'hidden');
	await expect(card.locator('[data-split-part="simulated"]')).toBeVisible();

	await moveOutside(page);
	await expect(controls).toHaveAttribute('data-controls-state', 'locked-rest');
	await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');
	await expect(card.locator('[data-split-part="simulated"]')).toBeVisible();

	// Picker-open stays inside the top half at the shorter desktop height too.
	await card.hover();
	await card.getByRole('button', { name: 'Edit' }).click();
	await expect(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
	await expect(card).toHaveAttribute('data-picker-open', 'true');
	await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'hidden');
	await expect(card.locator('[data-split-part="simulated"]')).toBeVisible();
	const pickerBox = (await card.locator('.material-picker-card').boundingBox())!;
	const shortCardBox = (await card.boundingBox())!;
	expect(pickerBox.x + pickerBox.width / 2).toBeCloseTo(shortCardBox.x + shortCardBox.width / 2, 0);
	expect(pickerBox.y + pickerBox.height / 2).toBeCloseTo(shortCardBox.y + halfHeight / 2, 0);
	expect(pickerBox.y).toBeGreaterThanOrEqual(shortCardBox.y);
	expect(pickerBox.y + pickerBox.height).toBeLessThanOrEqual(
		shortCardBox.y + halfHeight - ROUND_NOTCH_DEPTH
	);
	const middleClose = card.getByRole('button', { name: 'Close colour picker' });
	await expect(middleClose).toBeVisible();
	const middleBox = (await middleClose.boundingBox())!;
	expect(middleBox.x + middleBox.width / 2).toBeCloseTo(shortCardBox.x + shortCardBox.width / 2, 0);
	expect(middleBox.y + middleBox.height / 2).toBeCloseTo(
		shortCardBox.y + shortCardBox.height / 2,
		0
	);
	expect(middleBox.y).toBeGreaterThan(pickerBox.y + pickerBox.height);
	const shortPaths = card.locator('.motion-swatch-surface path');
	await expect(shortPaths).toHaveCount(2);
	const shortTop = (await shortPaths.nth(0).getAttribute('d'))!;
	const shortBottom = (await shortPaths.nth(1).getAttribute('d'))!;
	expect(shortTop).toContain(` ${halfHeight - ROUND_NOTCH_DEPTH} C `);
	expect(shortTop).not.toContain(`V ${halfHeight - 14.5}`);
	expect(shortBottom).toContain(` ${ROUND_NOTCH_DEPTH} C `);
	expect(shortBottom).not.toContain('V 14.5');

	await middleClose.click();
	await expect.poll(() => card.locator('[data-picker-frame]').count()).toBe(0);
	await expect(card).not.toHaveAttribute('data-picker-open', /.*/);
	await moveOutside(page);
	await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');
	await expect(card.locator('[data-split-part="simulated"]')).toBeVisible();
	expect(await card.locator('.motion-swatch-surface path').nth(0).getAttribute('d')).toContain(
		`V ${halfHeight - 14.5}`
	);
});

test('split controls snap immediately under reduced motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedAndReload(page, {
		colours: ['e7eb90', '632b30', '8fd0c0'],
		locked: [false, false, false],
		activeView: 'split',
		colorblindType: 'protanopia'
	});
	const card = page.locator('#palette [role="listitem"]').first();
	const controls = card.locator('.material-swatch-controls');
	const original = card.locator('[data-split-part="original"]');
	await card.hover();
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect(card).toHaveAttribute('data-split-controls-open', 'true');
	await expect(original).toHaveCSS('visibility', 'hidden');
	expect(
		await controls.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	await moveOutside(page);
	await expect(controls).toHaveAttribute('data-controls-state', 'hidden');
	await expect(card).not.toHaveAttribute('data-split-controls-open', /.*/);
	await expect(original).toHaveCSS('visibility', 'visible');

	await page.evaluate(() => {
		document.documentElement.dataset.reduceMotion = 'true';
	});
	await card.hover();
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect(original).toHaveCSS('visibility', 'hidden');
	expect(
		await controls.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	await moveOutside(page);
	await expect(controls).toHaveAttribute('data-controls-state', 'hidden');
	await expect(original).toHaveCSS('visibility', 'visible');
});
