import { expect, test, type Locator, type Page } from '@playwright/test';

const STORAGE_KEY = 'autocolor.state.v2';
const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
const BASE_LOCKED = [true, false, false, false, false];
const TWEAK = { hue: 30, saturation: -20, brightness: 10, temperature: 40 };
const EXPECTED_LOCKED0 = ['e7eb90', '82613b', 'dae2d3', 'e0c665', 'a4e800'];
const EMPTY_TWEAK = { hue: 0, saturation: 0, brightness: 0, temperature: 0 };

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
	tweakDraft: { hue: number; saturation: number; brightness: number; temperature: number };
};

const DETERMINISTIC_STATE = {
	version: 2,
	colours: BASE_COLOURS,
	locked: BASE_LOCKED,
	method: 'AUTO',
	theme: 'light',
	activeView: 'default',
	colorblindType: 'protanopia',
	colorFormat: 'hex',
	tweakActive: false,
	contrastPair: [0, 1] as [number, number],
	tweakDraft: EMPTY_TWEAK
};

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

async function splitLabels(card: Locator): Promise<[string, string]> {
	const texts = await card.locator('[data-split-part] .material-color-code').allTextContents();
	return [texts[0]?.trim() ?? '', texts[1]?.trim() ?? ''];
}

async function expectPreviewFaces(
	cards: Locator,
	originals: readonly string[],
	previews: readonly string[]
) {
	for (let index = 0; index < originals.length; index += 1) {
		const card = cards.nth(index);
		await expect(card).toHaveAttribute('data-view', 'split');
		expect(await splitLabels(card)).toEqual([
			originals[index].toUpperCase(),
			previews[index].toUpperCase()
		]);
	}
}

async function setTweakField(page: Page, label: string, value: string) {
	const field = page.getByRole('textbox', { name: `Edit ${label}` });
	await field.click();
	await field.fill(value);
	await page.keyboard.press('Enter');
}

async function moveOutside(page: Page) {
	await page.mouse.move(3, 3);
}

test('Tweak enters with split preview, keeps committed palette separate and restores the active draft on reload', async ({
	page
}) => {
	await seedAndReload(page);
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');
	await expect(page.locator('[title]')).toHaveCount(0);

	await header.getByRole('button', { name: 'Tweak palette' }).click();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(page.getByRole('group', { name: 'Palette adjustment' })).toBeVisible();
	await expect(page.getByText('Tweak Palette')).toBeVisible();
	for (const name of ['Confirm', 'Back', 'Settings']) {
		await expect(header.getByRole('button', { name })).toBeVisible();
	}
	await expect(header.getByRole('button', { name: 'Reset' })).toHaveCount(0);

	for (const [label, min, max] of [
		['Hue', '-180', '180'],
		['Saturation', '-100', '100'],
		['Brightness', '-100', '100'],
		['Temperature', '-100', '100']
	] as const) {
		const slider = page.getByRole('slider', { name: label });
		await expect(slider).toHaveAttribute('aria-valuemin', min);
		await expect(slider).toHaveAttribute('aria-valuemax', max);
		await expect(slider).toHaveAttribute('aria-valuenow', '0');
	}

	await expectPreviewFaces(cards, BASE_COLOURS, BASE_COLOURS);
	for (let index = 0; index < BASE_COLOURS.length; index += 1) {
		await expect(cards.nth(index)).toHaveAttribute('data-view', 'split');
		await expect(cards.nth(index).locator('[data-split-part="original"]')).toBeVisible();
		await expect(cards.nth(index).locator('[data-split-part="preview"]')).toBeVisible();
	}
	await expect(cards.nth(0)).toHaveAttribute('data-locked', 'true');
	await expect(cards.nth(0).locator('[data-split-part="original"] .sr-only')).toHaveText(
		'Original'
	);
	await expect(cards.nth(0).locator('[data-split-part="preview"] .sr-only')).toHaveText(
		'Preview (locked)'
	);
	await expect(cards.nth(1).locator('[data-split-part="preview"] .sr-only')).toHaveText('Preview');
	expect(await cards.nth(0).textContent()).not.toContain('Sassy Lime');
	await expect(page.locator('[title]')).toHaveCount(0);

	// Editable slider fields clamp, revert invalid input and update only the draft.
	const hue = page.getByRole('textbox', { name: 'Edit Hue' });
	await hue.click();
	await hue.fill('-200');
	await page.keyboard.press('Enter');
	await expect(hue).toHaveValue('-180');
	await expect.poll(async () => (await readStored(page)).tweakDraft.hue).toBe(-180);
	let stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.locked).toEqual(BASE_LOCKED);
	expect(await splitLabels(cards.nth(0))).toEqual(['E7EB90', 'E7EB90']);
	expect((await splitLabels(cards.nth(1)))[1]).not.toBe('632B30');

	await hue.fill('12.5');
	await expect(hue).toHaveValue('');
	await expect(hue).toHaveAttribute('aria-invalid', 'true');
	await hue.blur();
	await expect(hue).toHaveValue('-180');
	await expect.poll(async () => (await readStored(page)).tweakDraft.hue).toBe(-180);

	await setTweakField(page, 'Hue', '30');
	await setTweakField(page, 'Saturation', '-20');
	await setTweakField(page, 'Brightness', '10');
	await setTweakField(page, 'Temperature', '40');
	await page.locator('h1').click();
	await expect(page.getByRole('textbox', { name: 'Edit Hue' })).toHaveValue('+30');
	await expect(page.getByRole('textbox', { name: 'Edit Saturation' })).toHaveValue('-20');
	await expect(page.getByRole('textbox', { name: 'Edit Brightness' })).toHaveValue('+10');
	await expect(page.getByRole('textbox', { name: 'Edit Temperature' })).toHaveValue('+40');
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.locked).toEqual(BASE_LOCKED);
	expect(stored.tweakDraft).toEqual(TWEAK);
	expect(stored.tweakActive).toBe(true);
	expect(stored.activeView).toBe('default');

	// Reload while active restores the live preview without committing.
	await page.reload();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(page.getByRole('group', { name: 'Palette adjustment' })).toBeVisible();
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);
	await expect(page.getByRole('textbox', { name: 'Edit Hue' })).toHaveValue('+30');
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.locked).toEqual(BASE_LOCKED);
	expect(stored.tweakActive).toBe(true);
	expect(stored.tweakDraft).toEqual(TWEAK);
	await expect(page.locator('[title]')).toHaveCount(0);
});

test('Tweak reuses colorblind split interactions and keeps the draft preview live', async ({
	page,
	context
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await seedAndReload(page, { tweakActive: true, tweakDraft: TWEAK });
	const cards = page.locator('#palette [role="listitem"]');
	await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'tweak');
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);

	// Copy both split halves; clipboard-only. The original button is hidden while
	// hover controls are open, so trigger it without hovering the split card.
	await moveOutside(page);
	await cards
		.nth(1)
		.locator('[data-split-part="original"] button')
		.evaluate((element) => (element as HTMLButtonElement).click());
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('#632B30');
	await cards.nth(1).locator('[data-split-part="preview"] button').click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('#82613B');
	let stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.locked).toEqual(BASE_LOCKED);

	// Add midpoint, remove it again.
	await moveOutside(page);
	await cards.nth(0).hover();
	await cards.nth(0).getByRole('button', { name: 'Add colour between these two colours' }).click();
	await expect(cards).toHaveCount(6);
	for (let index = 0; index < 6; index += 1) {
		await expect(cards.nth(index)).toHaveAttribute('data-view', 'split');
	}
	stored = await readStored(page);
	expect(stored.colours).toHaveLength(6);
	expect(stored.locked[1]).toBe(false);
	await moveOutside(page);
	await cards.nth(1).hover();
	await cards.nth(1).getByRole('button', { name: 'Remove' }).click();
	await expect(cards).toHaveCount(5);
	expect((await readStored(page)).colours).toEqual(BASE_COLOURS);

	// Shades overrides the split chrome; base-row exit returns to split.
	await moveOutside(page);
	const shadesCard = cards.nth(2);
	await shadesCard.hover();
	await shadesCard.getByRole('button', { name: 'Shades' }).click();
	await expect(shadesCard).toHaveAttribute('data-shades-open', 'true');
	await expect(shadesCard).toHaveAttribute('data-view', 'shades');
	await expect(shadesCard.locator('[data-shades-view]')).toBeVisible();
	await expect(shadesCard.locator('.material-swatch-controls')).toHaveCount(0);
	await expect(shadesCard.locator('[data-split-part]')).toHaveCount(0);
	await expect(shadesCard.locator('.material-swatch-actions')).toHaveAttribute('inert', '');
	const baseRow = shadesCard.locator('[data-shade-row][data-selected="true"]');
	await expect(baseRow).toBeFocused();
	await baseRow.click();
	await expect(shadesCard).not.toHaveAttribute('data-shades-open', /.*/);
	await expect(shadesCard).toHaveAttribute('data-view', 'split');
	await expect(shadesCard.locator('[data-shades-view]')).toHaveCount(0);
	await expect(shadesCard.locator('.material-swatch-controls')).toHaveCount(1);

	// Keyboard and drag reorder move colour and lock together while preview recomputes.
	await moveOutside(page);
	await cards.nth(0).hover();
	const grip = cards.nth(0).getByRole('button', { name: 'Drag' });
	await grip.focus();
	await page.keyboard.press('ArrowRight');
	await expect.poll(async () => (await readStored(page)).colours[1]).toBe('e7eb90');
	stored = await readStored(page);
	expect(stored.locked).toEqual([false, true, false, false, false]);
	await expect(cards.nth(1)).toHaveAttribute('data-locked', 'true');
	expect(await splitLabels(cards.nth(1))).toEqual(['E7EB90', 'E7EB90']);
	expect(await splitLabels(cards.nth(0))).toEqual(['632B30', '82613B']);

	await moveOutside(page);
	await cards.nth(1).hover();
	await cards.nth(1).getByRole('button', { name: 'Drag' }).focus();
	await page.keyboard.press('ArrowLeft');
	await expect.poll(async () => (await readStored(page)).colours[0]).toBe('e7eb90');

	await moveOutside(page);
	await cards.nth(0).hover();
	const dragGrip = cards.nth(0).getByRole('button', { name: 'Drag' });
	const target = cards.nth(1);
	const box = await target.boundingBox();
	if (!box) throw new Error('missing target box');
	await dragGrip.dragTo(target, { targetPosition: { x: box.width * 0.8, y: box.height / 2 } });
	await expect.poll(async () => (await readStored(page)).colours[1]).toBe('e7eb90');
	stored = await readStored(page);
	expect(stored.locked[1]).toBe(true);
	expect(stored.locked[0]).toBe(false);

	// Contrast action is disabled in Tweak split.
	await moveOutside(page);
	await cards.nth(1).hover();
	const contrast = cards.nth(1).getByRole('button', { name: 'Check contrast' });
	await expect(contrast).toBeDisabled();
	await expect(contrast).toHaveAttribute('aria-disabled', 'true');
	await expect(contrast).not.toHaveAttribute('aria-keyshortcuts', /.*/);
	await expect(page.locator('[title]')).toHaveCount(0);
});

test('Tweak picker edits committed hex in the shared Q6 layout and Confirm commits unlocked slots only', async ({
	page
}) => {
	await seedAndReload(page, { tweakActive: true, tweakDraft: TWEAK });
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');
	const firstCard = cards.nth(0);
	await firstCard.evaluate((element) => element.setAttribute('data-stability-marker', 'keep'));

	// Edit committed hex via split picker; preview recomputes live.
	await moveOutside(page);
	await cards.nth(2).hover();
	await cards.nth(2).getByRole('button', { name: 'Edit' }).click();
	const picker = page.getByRole('dialog', { name: 'Colour picker' });
	await expect(picker).toBeVisible();
	await expect(cards.nth(2)).toHaveAttribute('data-picker-open', 'true');
	await expect(cards.nth(2).locator('[data-split-part="original"]')).toHaveCSS(
		'visibility',
		'hidden'
	);
	await expect(cards.nth(2).locator('[data-split-part="preview"]')).toBeVisible();
	await page.getByLabel('Hex value').fill('123456');
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).colours[2]).toBe('123456');
	await expect
		.poll(() =>
			cards.nth(2).locator('[data-split-part="preview"] .material-color-code').textContent()
		)
		.toBe('402C5E');
	await cards.nth(2).getByRole('button', { name: 'Close colour picker' }).click();
	await expect(cards.nth(2).locator('[data-picker-frame]')).toHaveCount(0);
	await expect(cards.nth(2).getByRole('button', { name: 'Edit' })).toBeFocused();

	// Lock the edited slot and unlock the original locked slot via digit shortcuts.
	await page.locator('h1').click();
	await page.keyboard.press('3');
	await expect.poll(async () => (await readStored(page)).locked[2]).toBe(true);
	await expect(cards.nth(2)).toHaveAttribute('data-locked', 'true');
	await expect.poll(async () => splitLabels(cards.nth(2))).toEqual(['123456', '123456']);
	await expect(cards.nth(2).locator('[data-split-part="preview"] .sr-only')).toHaveText(
		'Preview (locked)'
	);
	await page.keyboard.press('1');
	await expect.poll(async () => (await readStored(page)).locked[0]).toBe(false);
	await expect.poll(async () => splitLabels(cards.nth(0))).toEqual(['E7EB90', 'EEFEB7']);

	await header.getByRole('button', { name: 'Confirm' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	for (let index = 0; index < 5; index += 1) {
		await expect(cards.nth(index)).toHaveAttribute('data-view', 'default');
	}
	await expect(header.getByRole('button', { name: 'Tweak palette' })).toBeFocused();
	const stored = await readStored(page);
	expect(stored.colours).toEqual(['eefeb7', '82613b', '123456', 'e0c665', 'a4e800']);
	expect(stored.locked).toEqual([false, false, true, false, false]);
	expect(stored.tweakDraft).toEqual(EMPTY_TWEAK);
	expect(stored.tweakActive).toBe(false);
	expect(stored.activeView).toBe('default');
	await expect(cards.nth(0)).toHaveAttribute('data-stability-marker', 'keep');
	await expect(page.locator('[title]')).toHaveCount(0);

	// Reload after confirm stays default/neutral with the committed palette intact.
	await page.reload();
	await expect(header).toHaveAttribute('data-mode', 'default');
	await expect(cards.nth(0)).toHaveAttribute('data-view', 'default');
	const reloaded = await readStored(page);
	expect(reloaded.colours).toEqual(stored.colours);
	expect(reloaded.locked).toEqual(stored.locked);
	expect(reloaded.tweakDraft).toEqual(EMPTY_TWEAK);
	expect(reloaded.tweakActive).toBe(false);
});

test('Tweak Back, discard dialog Cancel/Escape/Discard and clean Back follow the session contract', async ({
	page
}) => {
	await seedAndReload(page, { tweakActive: true, tweakDraft: TWEAK });
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);

	// Back with a non-neutral draft opens the discard dialog and keeps editing alive.
	await header.getByRole('button', { name: 'Back' }).click();
	const dialog = page.getByRole('dialog', { name: 'Confirm' });
	await expect(dialog).toBeVisible();
	await expect(dialog).toContainText('Are you sure you want to discard all tweaks to the palette?');
	await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Discard' })).toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);

	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog).not.toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(header.getByRole('button', { name: 'Back' })).toBeFocused();
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);
	expect((await readStored(page)).tweakDraft).toEqual(TWEAK);

	// Dialog Escape dismisses only the dialog.
	await header.getByRole('button', { name: 'Back' }).click();
	await expect(dialog).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(dialog).not.toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(header.getByRole('button', { name: 'Back' })).toBeFocused();
	expect((await readStored(page)).tweakDraft).toEqual(TWEAK);

	// Discard resets the draft and exits without touching committed palette/locks.
	await header.getByRole('button', { name: 'Back' }).click();
	await expect(dialog).toBeVisible();
	await dialog.getByRole('button', { name: 'Discard' }).click();
	await expect(dialog).not.toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'default');
	await expect(header.getByRole('button', { name: 'Tweak palette' })).toBeFocused();
	for (let index = 0; index < 5; index += 1) {
		await expect(cards.nth(index)).toHaveAttribute('data-view', 'default');
	}
	let stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.locked).toEqual(BASE_LOCKED);
	expect(stored.tweakDraft).toEqual(EMPTY_TWEAK);
	expect(stored.tweakActive).toBe(false);
	expect(stored.activeView).toBe('default');

	// Reload after discard is default/neutral.
	await page.reload();
	await expect(header).toHaveAttribute('data-mode', 'default');
	stored = await readStored(page);
	expect(stored.tweakDraft).toEqual(EMPTY_TWEAK);
	expect(stored.tweakActive).toBe(false);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.locked).toEqual(BASE_LOCKED);

	// Fresh session: a neutral Back and Escape exit immediately without a dialog.
	await header.getByRole('button', { name: 'Tweak palette' }).click();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(page.getByRole('textbox', { name: 'Edit Hue' })).toHaveValue('0');
	await header.getByRole('button', { name: 'Back' }).click();
	await expect(page.getByRole('dialog', { name: 'Confirm' })).toHaveCount(0);
	await expect(header).toHaveAttribute('data-mode', 'default');
	await expect(header.getByRole('button', { name: 'Tweak palette' })).toBeFocused();

	await header.getByRole('button', { name: 'Tweak palette' }).click();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await page.locator('h1').click();
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: 'Confirm' })).toHaveCount(0);
	await expect(header).toHaveAttribute('data-mode', 'default');
	await expect(header.getByRole('button', { name: 'Tweak palette' })).toBeFocused();
});

test('Tweak Discard preserves explicit committed edits and locks while discarding only the draft', async ({
	page
}) => {
	await seedAndReload(page, { tweakActive: true, tweakDraft: TWEAK });
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');

	await moveOutside(page);
	await cards.nth(3).hover();
	await cards.nth(3).getByRole('button', { name: 'Edit' }).click();
	await expect(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
	await page.getByLabel('Hex value').fill('123456');
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).colours[3]).toBe('123456');
	await cards.nth(3).getByRole('button', { name: 'Close colour picker' }).click();
	await expect(cards.nth(3).locator('[data-picker-frame]')).toHaveCount(0);
	await expect(header).toHaveAttribute('data-mode', 'tweak');

	await page.locator('h1').click();
	await page.keyboard.press('2');
	await expect.poll(async () => (await readStored(page)).locked[1]).toBe(true);
	await expect(cards.nth(1)).toHaveAttribute('data-locked', 'true');

	await header.getByRole('button', { name: 'Back' }).click();
	const dialog = page.getByRole('dialog', { name: 'Confirm' });
	await expect(dialog).toBeVisible();
	await dialog.getByRole('button', { name: 'Discard' }).click();
	await expect(dialog).not.toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'default');

	const stored = await readStored(page);
	expect(stored.colours).toEqual(['e7eb90', '632b30', '8fd0c0', '123456', 'ceb700']);
	expect(stored.locked).toEqual([true, true, false, false, false]);
	expect(stored.tweakDraft).toEqual(EMPTY_TWEAK);
	expect(stored.tweakActive).toBe(false);
	expect(stored.activeView).toBe('default');
	await expect(header.getByRole('button', { name: 'Tweak palette' })).toBeFocused();
});

test('Tweak Escape priority keeps field, picker and dialog dismissal ahead of cancel', async ({
	page
}) => {
	await seedAndReload(page, { tweakActive: true, tweakDraft: TWEAK });
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');

	// Field Escape reverts the pending value and blurs without opening the dialog.
	const hue = page.getByRole('textbox', { name: 'Edit Hue' });
	await hue.click();
	await hue.fill('99');
	await page.keyboard.press('Escape');
	await expect(hue).toHaveValue('+30');
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(page.getByRole('dialog', { name: 'Confirm' })).toHaveCount(0);
	expect((await readStored(page)).tweakDraft).toEqual(TWEAK);

	// Picker Escape closes only the picker.
	await moveOutside(page);
	await cards.nth(1).hover();
	await cards.nth(1).getByRole('button', { name: 'Edit' }).click();
	await expect(cards.nth(1).locator('[data-picker-frame]')).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(cards.nth(1).locator('[data-picker-frame]')).toHaveCount(0);
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(page.getByRole('dialog', { name: 'Confirm' })).toHaveCount(0);
	expect((await readStored(page)).tweakDraft).toEqual(TWEAK);

	// Escape outside overlays opens the discard dialog; dialog Escape closes only it.
	await page.locator('h1').click();
	await page.keyboard.press('Escape');
	const dialog = page.getByRole('dialog', { name: 'Confirm' });
	await expect(dialog).toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);
	await page.keyboard.press('Escape');
	await expect(dialog).not.toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(header.getByRole('button', { name: 'Back' })).toBeFocused();
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);
	expect((await readStored(page)).tweakDraft).toEqual(TWEAK);
});

test('Tweak palette shortcuts stay live on committed state while typing and contrast entry stay suppressed', async ({
	page
}) => {
	await seedAndReload(page, { tweakActive: true, tweakDraft: TWEAK });
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');

	// Space regenerates unlocked slots while locked slots and the draft stay intact.
	await page.locator('h1').click();
	await page.keyboard.press('Space');
	await expect
		.poll(async () => {
			const state = await readStored(page);
			return state.colours[0] === 'e7eb90' && state.colours[1] !== '632b30';
		})
		.toBe(true);
	const stored = await readStored(page);
	expect(stored.locked).toEqual(BASE_LOCKED);
	expect(stored.tweakDraft).toEqual(TWEAK);
	expect(stored.tweakActive).toBe(true);
	for (let index = 0; index < 5; index += 1) {
		await expect(cards.nth(index)).toHaveAttribute('data-view', 'split');
	}
	expect(await splitLabels(cards.nth(0))).toEqual(['E7EB90', 'E7EB90']);
	const unlockedLabel = (await splitLabels(cards.nth(1)))[1];
	expect(unlockedLabel).toMatch(/^[0-9A-F]{6}$/);

	// Digits, L and U work on committed locks.
	await page.keyboard.press('1');
	await expect.poll(async () => (await readStored(page)).locked[0]).toBe(false);
	await page.keyboard.press('l');
	await expect
		.poll(async () => (await readStored(page)).locked)
		.toEqual([true, true, true, true, true]);
	await page.keyboard.press('u');
	await expect
		.poll(async () => (await readStored(page)).locked)
		.toEqual([false, false, false, false, false]);

	// Typing in a Tweak value field suppresses shortcuts; Escape reverts the field.
	const hue = page.getByRole('textbox', { name: 'Edit Hue' });
	await hue.click();
	await hue.fill('');
	await page.keyboard.press('l');
	await page.keyboard.press('1');
	await expect
		.poll(async () => (await readStored(page)).locked)
		.toEqual([false, false, false, false, false]);
	expect((await readStored(page)).tweakDraft).toEqual(TWEAK);
	await page.keyboard.press('Escape');
	await expect(hue).toHaveValue('+30');

	// Shift+C and the disabled contrast action cannot enter Contrast Check in Tweak.
	await page.locator('h1').click();
	await page.keyboard.press('Shift+C');
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(page.locator('.material-contrast-pill')).toHaveCount(0);
	await page.keyboard.press('1');
	await page.keyboard.press('2');
	await expect
		.poll(async () => (await readStored(page)).locked)
		.toEqual([true, true, false, false, false]);
	for (let index = 0; index < 5; index += 1) {
		await expect(cards.nth(index)).toHaveAttribute('data-view', 'split');
	}
	await moveOutside(page);
	await cards.nth(1).hover();
	const contrast = cards.nth(1).getByRole('button', { name: 'Check contrast' });
	await expect(contrast).toBeDisabled();
	await expect(contrast).toHaveAttribute('aria-disabled', 'true');
	await expect(page.locator('[title]')).toHaveCount(0);
});

test('Tweak discard dialog follows the dark app theme', async ({ page }) => {
	await seedAndReload(page, {
		theme: 'dark',
		tweakActive: true,
		tweakDraft: TWEAK
	});
	const header = page.getByRole('banner');
	await header.getByRole('button', { name: 'Back' }).click();
	const dialog = page.getByRole('dialog', { name: 'Confirm' });
	await expect(dialog).toBeVisible();
	expect(await dialog.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
		'rgba(0, 0, 0, 0.25)'
	);
	await expect(dialog.getByRole('heading', { name: 'Confirm' })).toHaveCSS(
		'color',
		'rgb(245, 245, 245)'
	);
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog).not.toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
});

test('Tweak restore clears impossible activeView combinations and stale inactive drafts', async ({
	page
}) => {
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');

	// activeView split + tweakActive true clears Tweak and the stale draft.
	await seedAndReload(page, {
		activeView: 'split',
		tweakActive: true,
		tweakDraft: TWEAK
	});
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await expect(page.getByRole('button', { name: 'Color blindness type Protanopia' })).toBeVisible();
	expect(await cards.nth(0).locator('[data-split-part="simulated"]').count()).toBe(1);
	expect(await cards.nth(0).locator('[data-split-part="preview"]').count()).toBe(0);
	let stored = await readStored(page);
	expect(stored.tweakActive).toBe(false);
	expect(stored.tweakDraft).toEqual(EMPTY_TWEAK);

	// activeView shades + tweakActive true also clears Tweak and the stale draft.
	await seedAndReload(page, {
		activeView: 'shades',
		tweakActive: true,
		tweakDraft: TWEAK
	});
	await expect(header).toHaveAttribute('data-mode', 'default');
	for (let index = 0; index < 5; index += 1) {
		await expect(cards.nth(index)).toHaveAttribute('data-view', 'default');
	}
	stored = await readStored(page);
	expect(stored.tweakActive).toBe(false);
	expect(stored.tweakDraft).toEqual(EMPTY_TWEAK);

	// Inactive Tweak with a stale draft resets the draft to neutral.
	await seedAndReload(page, {
		activeView: 'default',
		tweakActive: false,
		tweakDraft: TWEAK
	});
	await expect(header).toHaveAttribute('data-mode', 'default');
	stored = await readStored(page);
	expect(stored.tweakActive).toBe(false);
	expect(stored.tweakDraft).toEqual(EMPTY_TWEAK);
});
