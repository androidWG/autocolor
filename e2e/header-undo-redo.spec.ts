import { expect, test } from './helpers/fixtures';
import type { Page } from '@playwright/test';
import {
	clickAway,
	moveOutside,
	readStored,
	seedAndReload,
	type StateOverrides
} from './helpers/state';
import { hoverWithSettledActions } from './helpers/motion';

const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
const BASE_LOCKS = [true, false, false, true, false];
const SNAPSHOT = ['123456', '234567', '345678', '456789', '56789a'];
const OTHER = ['111111', '222222', '333333', '444444', '555555'];

async function seedPage(page: Page, overrides: StateOverrides = {}) {
	await seedAndReload(page, { colours: BASE_COLOURS, locked: BASE_LOCKS, ...overrides });
}

async function editHex(page: Page, index: number, hex: string) {
	const cards = page.locator('#palette [role="listitem"]');
	await moveOutside(page);
	await cards.nth(index).hover();
	await cards.nth(index).getByRole('button', { name: 'Edit' }).click();
	await page.getByLabel('Hex value').fill(hex);
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).colours[index]).toBe(hex.toLowerCase());
	await cards.nth(index).getByRole('button', { name: 'Close colour picker' }).click();
	await expect(cards.nth(index).locator('[data-picker-frame]')).toHaveCount(0);
}

test('header matches the refreshed layout in default, contrast, colorblind and tweak modes', async ({
	page
}) => {
	await seedPage(page);
	const header = page.getByRole('banner');
	await expect(header).toHaveAttribute('data-mode', 'default');
	const headerBox = (await header.boundingBox())!;
	expect(headerBox.height).toBe(62);
	expect(headerBox.width).toBe(1448);
	expect(
		await header.evaluate((element) => {
			const style = getComputedStyle(element);
			return { left: style.paddingLeft, right: style.paddingRight };
		})
	).toEqual({ left: '42px', right: '42px' });
	await expect(header.locator('h1')).toBeVisible();

	const method = header.getByRole('button', { name: 'Generate method Automatic' });
	await expect(method).toBeVisible();
	const methodBox = (await method.boundingBox())!;
	expect(methodBox.width).toBeCloseTo(180, 0);
	expect(methodBox.x + methodBox.width / 2).toBeCloseTo(headerBox.x + headerBox.width / 2, 0);

	const rightLabels = ['Color blindness', 'Tweak palette', 'Undo', 'Redo', 'Settings'];
	const rightBoxes: { x: number; y: number; width: number; height: number }[] = [];
	for (const label of rightLabels) {
		const button = header.getByRole('button', { name: label, exact: true });
		await expect(button).toBeVisible();
		rightBoxes.push((await button.boundingBox())!);
	}
	for (const box of rightBoxes) {
		expect(box.width).toBeCloseTo(46, 0);
		expect(box.height).toBeCloseTo(46, 0);
	}
	expect(rightBoxes[1].x - (rightBoxes[0].x + rightBoxes[0].width)).toBeCloseTo(8, 0);
	expect(rightBoxes[2].x - (rightBoxes[1].x + rightBoxes[1].width)).toBeCloseTo(16, 0);
	expect(rightBoxes[3].x - (rightBoxes[2].x + rightBoxes[2].width)).toBeCloseTo(8, 0);
	expect(rightBoxes[4].x - (rightBoxes[3].x + rightBoxes[3].width)).toBeCloseTo(8, 0);
	expect(rightBoxes[4].x + rightBoxes[4].width).toBeCloseTo(headerBox.x + headerBox.width - 42, 0);

	const separator = header.locator('span[aria-hidden="true"]');
	await expect(separator).toHaveCount(1);
	expect((await separator.boundingBox())!.height).toBe(24);
	const undo = header.getByRole('button', { name: 'Undo', exact: true });
	const redo = header.getByRole('button', { name: 'Redo', exact: true });
	await expect(undo).toBeDisabled();
	await expect(redo).toBeDisabled();
	expect(await undo.evaluate((element) => getComputedStyle(element).opacity)).toBe('0.4');
	expect(await undo.getAttribute('aria-label')).toBe('Undo');
	expect(await undo.getAttribute('title')).toBeNull();

	// Contrast: mode info + Cancel on the left, history/settings on the right, no logo or dropdown.
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await page.keyboard.press('2');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(header.locator('h1')).toHaveCount(0);
	await expect(header.getByText('Contrast Check')).toBeVisible();
	await expect(header.locator('span[aria-hidden="true"]')).toHaveCount(0);
	await expect(header.locator('[aria-haspopup="menu"]')).toHaveCount(0);
	await expect(header.getByRole('button', { name: 'Confirm', exact: true })).toHaveCount(0);
	await expect(header.getByRole('button', { name: 'Back', exact: true })).toHaveCount(0);
	const cancelContrast = header.getByRole('button', { name: 'Cancel', exact: true });
	await expect(cancelContrast).toBeVisible();
	expect((await cancelContrast.boundingBox())!.x).toBeLessThan(headerBox.x + headerBox.width / 2);
	expect((await undo.boundingBox())!.x).toBeGreaterThan(headerBox.x + headerBox.width / 2);
	await cancelContrast.click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	await expect(header.locator('h1')).toBeVisible();

	// Colorblind: mode info + Cancel on the left, centered filter dropdown, right actions.
	await header.getByRole('button', { name: 'Color blindness', exact: true }).click();
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await expect(header.locator('h1')).toHaveCount(0);
	await expect(header.locator('span[aria-hidden="true"]')).toHaveCount(0);
	await expect(header.getByRole('button', { name: 'Confirm', exact: true })).toHaveCount(0);
	const filter = header.getByRole('button', { name: 'Color blindness type Protanopia' });
	await expect(filter).toBeVisible();
	const filterBox = (await filter.boundingBox())!;
	expect(filterBox.x + filterBox.width / 2).toBeCloseTo(headerBox.x + headerBox.width / 2, 0);
	const cancelColorblind = header.getByRole('button', { name: 'Cancel', exact: true });
	await expect(cancelColorblind).toBeVisible();
	expect((await cancelColorblind.boundingBox())!.x).toBeLessThan(headerBox.x + headerBox.width / 2);
	await cancelColorblind.click();
	await expect(header).toHaveAttribute('data-mode', 'default');

	// Tweak: Cancel + Confirm on the left, 900px Palette Adjustment, right actions.
	await header.getByRole('button', { name: 'Tweak palette', exact: true }).click();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(header.locator('h1')).toHaveCount(0);
	const cancelTweak = header.getByRole('button', { name: 'Cancel', exact: true });
	const confirmTweak = header.getByRole('button', { name: 'Confirm', exact: true });
	const cancelTweakBox = (await cancelTweak.boundingBox())!;
	const confirmTweakBox = (await confirmTweak.boundingBox())!;
	expect(confirmTweakBox.x).toBeGreaterThan(cancelTweakBox.x);
	expect(confirmTweakBox.x + confirmTweakBox.width).toBeLessThan(headerBox.x + headerBox.width / 2);
	const adjustment = page.getByRole('group', { name: 'Palette adjustment' });
	await expect(adjustment).toBeVisible();
	const adjustmentBox = (await adjustment.boundingBox())!;
	expect(adjustmentBox.width).toBeCloseTo(900, 0);
	expect(adjustmentBox.x).toBeGreaterThan(confirmTweakBox.x + confirmTweakBox.width);
	for (const label of ['Undo', 'Redo', 'Settings']) {
		await expect(header.getByRole('button', { name: label, exact: true })).toBeVisible();
	}
	await cancelTweak.click();
	await expect(header).toHaveAttribute('data-mode', 'default');
});

test('visible Undo/Redo follows committed history, clears stale redo and keeps redo in memory only', async ({
	page
}) => {
	await seedPage(page, { history: [] });
	const header = page.getByRole('banner');
	const undo = header.getByRole('button', { name: 'Undo', exact: true });
	const redo = header.getByRole('button', { name: 'Redo', exact: true });
	await expect(undo).toBeDisabled();
	await expect(redo).toBeDisabled();

	await editHex(page, 1, '123456');
	await expect(undo).toBeEnabled();
	await expect(redo).toBeDisabled();
	let stored = await readStored(page);
	expect(stored.history).toEqual([BASE_COLOURS]);
	expect(stored.locked).toEqual(BASE_LOCKS);
	expect(Object.prototype.hasOwnProperty.call(stored, 'redo')).toBe(false);

	// Enabled Undo uses the custom tooltip and accessible name, never a native title.
	await undo.hover();
	await expect(page.getByRole('tooltip')).toBeVisible();
	await expect(page.getByRole('tooltip')).toHaveText('Undo');
	await moveOutside(page);

	await undo.click();
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	await expect(undo).toBeDisabled();
	await expect(redo).toBeEnabled();
	stored = await readStored(page);
	expect(stored.history).toEqual([]);
	expect(stored.locked).toEqual(BASE_LOCKS);

	await redo.click();
	await expect.poll(async () => (await readStored(page)).colours[1]).toBe('123456');
	await expect(undo).toBeEnabled();
	await expect(redo).toBeDisabled();
	stored = await readStored(page);
	expect(stored.history).toEqual([BASE_COLOURS]);

	// A new commit after undo clears stale redo entries.
	await undo.click();
	await expect(redo).toBeEnabled();
	await editHex(page, 2, '654321');
	await expect(redo).toBeDisabled();
	stored = await readStored(page);
	expect(stored.colours).toEqual(['e7eb90', '632b30', '654321', 'c16a48', 'ceb700']);
	expect(stored.history).toEqual([BASE_COLOURS]);

	// Redo is memory-only: reload keeps the undo stack but clears redo.
	await seedPage(page, { colours: OTHER, history: [SNAPSHOT, BASE_COLOURS] });
	await expect(undo).toBeEnabled();
	await undo.click();
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	await expect(redo).toBeEnabled();
	expect((await readStored(page)).history).toEqual([SNAPSHOT]);
	await page.reload();
	await expect(header).toHaveAttribute('data-mode', 'default');
	await expect(undo).toBeEnabled();
	await expect(redo).toBeDisabled();
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([SNAPSHOT]);
	await undo.click();
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
});

test('Undo/Redo normalize current locks and shade anchors on length changes', async ({ page }) => {
	await seedPage(page, {
		colours: ['2274a5', '2684ba', 'e7eb90'],
		locked: [true, false, false],
		shadeAnchors: ['2274a5', '2274a5', 'e7eb90'],
		history: []
	});
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');
	await moveOutside(page);
	await cards.nth(0).hover();
	await cards.nth(0).getByRole('button', { name: 'Add colour between these two colours' }).click();
	await expect(cards).toHaveCount(4);
	const added = await readStored(page);
	expect(added.shadeAnchors).toEqual(['2274a5', null, '2274a5', 'e7eb90']);
	expect(added.locked).toEqual([true, false, false, false]);

	await header.getByRole('button', { name: 'Undo', exact: true }).click();
	await expect(cards).toHaveCount(3);
	let stored = await readStored(page);
	expect(stored.colours).toEqual(['2274a5', '2684ba', 'e7eb90']);
	expect(stored.locked).toEqual(added.locked.slice(0, 3));
	expect(stored.shadeAnchors).toEqual(['2274a5', null, null]);
	expect(stored.history).toEqual([]);

	// Current positional locks survive history navigation and are padded on redo.
	await clickAway(page);
	await page.keyboard.press('2');
	await expect.poll(async () => (await readStored(page)).locked[1]).toBe(true);
	const redo = header.getByRole('button', { name: 'Redo', exact: true });
	await expect(redo).toBeEnabled();
	await redo.click();
	await expect(cards).toHaveCount(4);
	stored = await readStored(page);
	expect(stored.colours).toEqual(added.colours);
	expect(stored.locked).toEqual([true, true, false, false]);
	expect(stored.shadeAnchors).toEqual(['2274a5', null, null, null]);
	expect(stored.history).toEqual([['2274a5', '2684ba', 'e7eb90']]);
});

test('Undo/Redo restore dragged reorders and work from mode headers without leaving the mode', async ({
	page
}) => {
	await seedPage(page, { history: [] });
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');
	const before = (await readStored(page)).colours;
	await moveOutside(page);
	await hoverWithSettledActions(cards.nth(0));
	const dragHandle = page.locator('#palette [aria-label="Drag"]').first();
	const target = cards.nth(1);
	const targetBox = await target.boundingBox();
	if (!targetBox) throw new Error('missing target box');
	await dragHandle.dragTo(target, {
		targetPosition: { x: targetBox.width * 0.8, y: targetBox.height / 2 }
	});
	await expect.poll(async () => (await readStored(page)).colours).not.toEqual(before);
	const reordered = (await readStored(page)).colours;
	await header.getByRole('button', { name: 'Undo', exact: true }).click();
	await expect.poll(async () => (await readStored(page)).colours).toEqual(before);
	await header.getByRole('button', { name: 'Redo', exact: true }).click();
	await expect.poll(async () => (await readStored(page)).colours).toEqual(reordered);

	await seedPage(page, {
		activeView: 'split',
		colorblindType: 'deuteranopia',
		history: [SNAPSHOT]
	});
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await header.getByRole('button', { name: 'Undo', exact: true }).click();
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await header.getByRole('button', { name: 'Redo', exact: true }).click();
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	await expect(header).toHaveAttribute('data-mode', 'colorblind');

	await seedPage(page, {
		activeView: 'contrast',
		contrastPair: [0, 1],
		history: [SNAPSHOT]
	});
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await header.getByRole('button', { name: 'Undo', exact: true }).click();
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await header.getByRole('button', { name: 'Redo', exact: true }).click();
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	await expect(header).toHaveAttribute('data-mode', 'contrast');
});

test('undo/redo shortcuts stay suppressed in menus and contrast selection while working elsewhere', async ({
	page
}) => {
	await seedPage(page, { activeView: 'split', history: [SNAPSHOT] });
	const header = page.getByRole('banner');
	await header.getByRole('button', { name: 'Color blindness type Protanopia' }).click();
	const menu = page.getByRole('menu');
	await expect(menu).toBeVisible();
	for (const chord of ['Control+z', 'Control+Shift+z', 'Control+y', 'Meta+Shift+z']) {
		await page.keyboard.press(chord);
	}
	let stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([SNAPSHOT]);
	await page.keyboard.press('Escape');
	await expect(menu).not.toBeVisible();
	await header.getByRole('button', { name: 'Cancel', exact: true }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');

	// Start contrast selection, then verify undo/redo chords are suppressed until cancelled.
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	for (const chord of ['Control+z', 'Control+Shift+z', 'Control+y']) {
		await page.keyboard.press(chord);
	}
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([SNAPSHOT]);
	await page.keyboard.press('Escape');
	await clickAway(page);
	await page.keyboard.press('Control+z');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
});

test('header Undo/Redo support keyboard-only operation and reduced motion with accessible disabled states', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedPage(page, { history: [SNAPSHOT] });
	const header = page.getByRole('banner');
	const undo = header.getByRole('button', { name: 'Undo', exact: true });
	const redo = header.getByRole('button', { name: 'Redo', exact: true });
	await expect(undo).toBeEnabled();
	await expect(redo).toBeDisabled();
	await expect(undo).toHaveAttribute('aria-label', 'Undo');
	await expect(redo).toHaveAttribute('aria-label', 'Redo');
	expect(
		await undo.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	expect(await undo.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	expect(await redo.evaluate((element) => getComputedStyle(element).opacity)).toBe('0.4');
	expect(await redo.getAttribute('title')).toBeNull();

	// Keyboard-only: Tab through the default header to Undo, activate, then Tab to Redo.
	await page.keyboard.press('Tab');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Tab');
	await page.keyboard.press('Tab');
	await expect(undo).toBeFocused();
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
	await expect(redo).toBeEnabled();
	await page.keyboard.press('Tab');
	await expect(redo).toBeFocused();
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	await expect(header.getByRole('button', { name: 'Settings', exact: true })).toBeVisible();
});
