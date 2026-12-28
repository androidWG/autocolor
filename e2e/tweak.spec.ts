import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import {
	clickAway,
	moveOutside,
	readStored,
	seedAndReload,
	splitLabels,
	type StateOverrides
} from './helpers/state';

const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
const BASE_LOCKED = [true, false, false, false, false];
const TWEAK = { hue: 30, saturation: -20, brightness: 10, temperature: 40 };
const EXPECTED_LOCKED0 = ['e7eb90', '82613b', 'dae2d3', 'e0c665', 'a4e800'];
const EMPTY_TWEAK = { hue: 0, saturation: 0, brightness: 0, temperature: 0 };

async function seedTweak(page: Page, overrides: StateOverrides = {}) {
	await seedAndReload(page, { colours: BASE_COLOURS, locked: BASE_LOCKED, ...overrides });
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

test('Tweak enters with split preview, keeps committed palette separate and restores the active draft on reload', async ({
	page
}) => {
	await seedTweak(page);
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');

	await header.getByRole('button', { name: 'Tweak palette' }).click();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	const adjustment = page.getByRole('group', { name: 'Palette adjustment' });
	await expect(adjustment).toBeVisible();
	expect((await adjustment.boundingBox())?.height).toBe(46);
	const adjustmentSliders = adjustment.locator('[data-size="md"]');
	await expect(adjustmentSliders).toHaveCount(4);
	for (let index = 0; index < 4; index += 1) {
		expect((await adjustmentSliders.nth(index).boundingBox())?.height).toBe(31);
	}
	await expect(page.getByText('Tweak Palette')).toBeVisible();
	for (const name of ['Cancel', 'Confirm', 'Undo', 'Redo', 'Settings']) {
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
	await clickAway(page);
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
});

test('Tweak signed sliders show centre markers and reset only the middle-clicked channel to zero', async ({
	page
}) => {
	await seedTweak(page, { tweakActive: true, tweakDraft: TWEAK });
	const adjustment = page.getByRole('group', { name: 'Palette adjustment' });
	const markers = adjustment.locator('[data-center-marker]');
	await expect(markers).toHaveCount(4);
	for (let index = 0; index < 4; index += 1) {
		await expect(markers.nth(index)).toBeVisible();
	}

	const temperature = page.getByRole('slider', { name: 'Temperature' });
	await expect(temperature).toHaveAttribute('aria-valuenow', '40');
	const box = await temperature.boundingBox();
	if (!box) throw new Error('missing temperature slider box');
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'middle' });
	await expect(temperature).toHaveAttribute('aria-valuenow', '0');
	await expect(page.getByRole('textbox', { name: 'Edit Temperature' })).toHaveValue('0');
	await expect
		.poll(async () => (await readStored(page)).tweakDraft)
		.toEqual({
			hue: 30,
			saturation: -20,
			brightness: 10,
			temperature: 0
		});
	await expect(page.getByRole('textbox', { name: 'Edit Hue' })).toHaveValue('+30');
});

test('Tweak picker edits committed hex in the shared Q6 layout and Confirm commits unlocked slots only', async ({
	page
}) => {
	await seedTweak(page, { tweakActive: true, tweakDraft: TWEAK });
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');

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
	await expect(cards.nth(2).locator('[data-split-part="preview"]')).toHaveCSS(
		'visibility',
		'visible'
	);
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
	await clickAway(page);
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

test('Tweak Cancel, discard dialog Cancel/Escape/Discard and clean Cancel follow the session contract', async ({
	page
}) => {
	await seedTweak(page, { tweakActive: true, tweakDraft: TWEAK });
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);

	// Cancel with a non-neutral draft opens the discard dialog and keeps editing alive.
	await header.getByRole('button', { name: 'Cancel' }).click();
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
	await expect(header.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);
	expect((await readStored(page)).tweakDraft).toEqual(TWEAK);

	// Dialog Escape dismisses only the dialog once focus is inside it.
	await header.getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(dialog).not.toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(header.getByRole('button', { name: 'Cancel' })).toBeFocused();
	expect((await readStored(page)).tweakDraft).toEqual(TWEAK);

	// Discard resets the draft and exits without touching committed palette/locks.
	await header.getByRole('button', { name: 'Cancel' }).click();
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

	// Fresh session: a neutral Cancel and Escape exit immediately without a dialog.
	await header.getByRole('button', { name: 'Tweak palette' }).click();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(page.getByRole('textbox', { name: 'Edit Hue' })).toHaveValue('0');
	await header.getByRole('button', { name: 'Cancel' }).click();
	await expect(page.getByRole('dialog', { name: 'Confirm' })).toHaveCount(0);
	await expect(header).toHaveAttribute('data-mode', 'default');
	await expect(header.getByRole('button', { name: 'Tweak palette' })).toBeFocused();

	await header.getByRole('button', { name: 'Tweak palette' }).click();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await clickAway(page);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: 'Confirm' })).toHaveCount(0);
	await expect(header).toHaveAttribute('data-mode', 'default');
	await expect(header.getByRole('button', { name: 'Tweak palette' })).toBeFocused();
});

test('Tweak Discard preserves explicit committed edits and locks while discarding only the draft', async ({
	page
}) => {
	await seedTweak(page, { tweakActive: true, tweakDraft: TWEAK });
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

	await clickAway(page);
	await page.keyboard.press('2');
	await expect.poll(async () => (await readStored(page)).locked[1]).toBe(true);
	await expect(cards.nth(1)).toHaveAttribute('data-locked', 'true');

	await header.getByRole('button', { name: 'Cancel' }).click();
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
	await seedTweak(page, { tweakActive: true, tweakDraft: TWEAK });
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
	await clickAway(page);
	await page.keyboard.press('Escape');
	const dialog = page.getByRole('dialog', { name: 'Confirm' });
	await expect(dialog).toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);
	await page.keyboard.press('Escape');
	await expect(dialog).not.toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(header.getByRole('button', { name: 'Cancel' })).toBeFocused();
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);
	expect((await readStored(page)).tweakDraft).toEqual(TWEAK);
});

test('Tweak palette shortcuts stay live on committed state while typing and contrast entry stay suppressed', async ({
	page
}) => {
	await seedTweak(page, { tweakActive: true, tweakDraft: TWEAK });
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');

	// Space regenerates unlocked slots while locked slots and the draft stay intact.
	await clickAway(page);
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

	// Shift+C and the omitted split contrast action cannot enter Contrast Check in Tweak.
	await clickAway(page);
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
	await expect(cards.nth(1).getByRole('button', { name: 'Check contrast' })).toHaveCount(0);
	await expect(cards.nth(1).locator('.material-swatch-actions-contrast')).toHaveCount(0);
});

test('Tweak restore clears impossible activeView combinations and stale inactive drafts', async ({
	page
}) => {
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');

	// activeView contrast + tweakActive true clears Tweak and the stale draft.
	await seedTweak(page, {
		activeView: 'contrast',
		contrastPair: [0, 1],
		tweakActive: true,
		tweakDraft: TWEAK
	});
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(cards.nth(0).getByRole('group', { name: 'Contrast check results' })).toBeVisible();
	let stored = await readStored(page);
	expect(stored.tweakActive).toBe(false);
	expect(stored.tweakDraft).toEqual(EMPTY_TWEAK);

	// activeView split + tweakActive true clears Tweak and the stale draft.
	await seedTweak(page, {
		activeView: 'split',
		tweakActive: true,
		tweakDraft: TWEAK
	});
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await expect(page.getByRole('button', { name: 'Color blindness type Protanopia' })).toBeVisible();
	expect(await cards.nth(0).locator('[data-split-part="simulated"]').count()).toBe(1);
	expect(await cards.nth(0).locator('[data-split-part="preview"]').count()).toBe(0);
	stored = await readStored(page);
	expect(stored.tweakActive).toBe(false);
	expect(stored.tweakDraft).toEqual(EMPTY_TWEAK);

	// activeView shades + tweakActive true also clears Tweak and the stale draft.
	await seedTweak(page, {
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
	await seedTweak(page, {
		activeView: 'default',
		tweakActive: false,
		tweakDraft: TWEAK
	});
	await expect(header).toHaveAttribute('data-mode', 'default');
	stored = await readStored(page);
	expect(stored.tweakActive).toBe(false);
	expect(stored.tweakDraft).toEqual(EMPTY_TWEAK);
});
