import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import { expectAttributeAbsent, moveOutside, readStored, seed } from './helpers/state';
import { hoverWithSettledActions } from './helpers/motion';

async function tabTo(page: Page, target: Locator, limit = 80) {
	for (let attempt = 0; attempt < limit; attempt += 1) {
		await page.keyboard.press('Tab');
		if (await target.evaluate((element) => element === document.activeElement)) return;
	}
	throw new Error('Keyboard focus did not reach target via Tab');
}

test('full mouse flow for lock, shades, picker, remove, add, reorder and copy', async ({
	page,
	context
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await seed(page);
	await page.goto('/');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);

	// Hover shows Controls with Shades (no copy button in the stack).
	const first = swatches.nth(0);
	await first.hover();
	const controls = first.locator('.material-swatch-controls');
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect(first.locator('button[aria-label="Shades"]')).toBeVisible();
	await expect(first.locator('button[aria-label="Copy"]')).toHaveCount(0);
	await first.locator('button[aria-label="Shades"]').click();
	await expect(first).toHaveAttribute('data-view', 'shades');
	await expect(first).toHaveAttribute('data-shades-open', 'true');
	await expect(first.locator('.material-swatch-controls')).toHaveCount(0);
	await expect(first.locator('[data-shades-view]')).toBeVisible();
	const baseRow = first.locator('[data-shade-row][data-selected="true"]');
	await expect(baseRow).toBeFocused();
	await baseRow.click();
	await expectAttributeAbsent(first, 'data-shades-open');
	await expect(first).toHaveAttribute('data-view', 'default');
	await expect(first.locator('[data-shades-view]')).toHaveCount(0);
	await expect(first.locator('.material-swatch-controls')).toHaveCount(1);
	await first.hover();
	await expect(controls).toHaveAttribute('data-controls-state', 'open');

	// Lock while active keeps the full stack open with the closed-lock glyph.
	await first.locator('button[aria-label="Lock"]').click();
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(true);
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect(first.locator('button[aria-label="Unlock"]')).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	// Leaving shows the resting locked circle; re-hover shows the full stack.
	await page.locator('body').click({ position: { x: 2, y: 2 } });
	await moveOutside(page);
	await expect(controls).toHaveAttribute('data-controls-state', 'locked-rest');
	await first.hover();
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect(first.locator('button[aria-label="Unlock"]')).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	// Unlock while active keeps the full stack open.
	await first.locator('button[aria-label="Unlock"]').click();
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(false);
	await expect(controls).toHaveAttribute('data-controls-state', 'open');

	// Picker opens from Edit; hover Controls and the add bubble hide while it is open.
	await first.locator('button[aria-label="Edit"]').click();
	await expect(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
	await expect(first.locator('[data-picker-frame]')).toBeVisible();
	await expect(first.locator('.material-swatch-controls')).toHaveCount(0);
	await expect(
		first.locator('button[aria-label="Add colour between these two colours"]')
	).toHaveCount(0);
	await page.keyboard.press('Escape');
	await expect(page.getByRole('dialog', { name: 'Colour picker' })).toHaveCount(0);
	await expect(first.locator('[data-picker-frame]')).toHaveCount(0);
	await first.hover();
	await expect(first.locator('button[aria-label="Edit"]')).toHaveAttribute(
		'aria-expanded',
		'false'
	);
	await expect(
		first.locator('button[aria-label="Add colour between these two colours"]')
	).toHaveCount(1);

	// Copy hex chip copies uppercase with #.
	await first.locator('button[aria-label^="Copy #"]').click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('#1D2B2A');

	// Add midpoint after the first swatch.
	await first.hover();
	await page.getByRole('button', { name: 'Add colour between these two colours' }).first().click();
	await expect(swatches).toHaveCount(6);

	// Remove a swatch.
	await swatches.nth(1).hover();
	await swatches.nth(1).locator('button[aria-label="Remove"]').click();
	await expect(swatches).toHaveCount(5);

	// Lock the first swatch, drag it after the second, and confirm the lock moves with it.
	await swatches.nth(0).hover();
	await swatches.nth(0).locator('button[aria-label="Lock"]').click();
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(true);
	await moveOutside(page);
	const before = await readStored(page);
	const firstColour = before.colours?.[0];
	await hoverWithSettledActions(swatches.nth(0));
	const grip = swatches.nth(0).locator('[aria-label="Drag"]');
	const target = swatches.nth(1);
	const box = await target.boundingBox();
	if (!box) throw new Error('missing target box');
	await grip.dragTo(target, { targetPosition: { x: box.width * 0.8, y: box.height / 2 } });
	await expect.poll(async () => (await readStored(page)).colours?.[1]).toBe(firstColour);
	const after = await readStored(page);
	expect(after.locked?.[1]).toBe(true);
	expect(after.locked?.[0]).toBe(false);
});

test('keyboard-only flow reaches controls and actions, activates them and restores focus', async ({
	page
}) => {
	await seed(page, { colours: ['1d2b2a', '2f6f6a', '8fd0c0'], locked: [true, false, false] });
	await page.goto('/');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(3);
	const firstCard = swatches.nth(0);
	expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);

	// Tab from page focus to the locked card's Unlock control; focus opens the Controls stack.
	const unlock = firstCard.getByRole('button', { name: 'Unlock' });
	await tabTo(page, unlock);
	await expect(unlock).toBeFocused();
	const controls = firstCard.locator('.material-swatch-controls');
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(false);

	// Open Shades with Enter, Escape closes and focus returns to the Shades toggle.
	const shadesToggle = firstCard.getByRole('button', { name: 'Shades' });
	await tabTo(page, shadesToggle);
	await expect(shadesToggle).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(firstCard).toHaveAttribute('data-view', 'shades');
	const baseRow = firstCard.locator('[data-shade-row][data-selected="true"]');
	await expect(baseRow).toBeFocused();
	await page.keyboard.press('Escape');
	await expect(firstCard).toHaveAttribute('data-view', 'default');
	await expect(shadesToggle).toBeFocused();

	// Reopen Shades, Tab to a non-base row, Space commits it once and focus returns.
	await page.keyboard.press('Enter');
	await expect(baseRow).toBeFocused();
	await page.keyboard.press('Tab');
	const focusedRow = firstCard.locator('[data-shade-row]:focus');
	await expect(focusedRow).toBeVisible();
	const focusedLabel = (await focusedRow.getAttribute('aria-label')) ?? '';
	const focusedHex = /Use ([0-9A-F]{6})/.exec(focusedLabel)?.[1]?.toLowerCase();
	expect(focusedHex).toBeTruthy();
	await page.keyboard.press('Space');
	await expect(firstCard).toHaveAttribute('data-view', 'default');
	await expect.poll(async () => (await readStored(page)).colours[0]).toBe(focusedHex);
	await expect(shadesToggle).toBeFocused();
	let stored = await readStored(page);
	expect(stored.shadeAnchors[0]).toBe('1d2b2a');
	expect(stored.history).toEqual([['1d2b2a', '2f6f6a', '8fd0c0']]);

	// Lock with Enter on the focused Lock button, then reorder with ArrowRight on the Actions grip.
	const lock = firstCard.getByRole('button', { name: 'Lock' });
	await tabTo(page, lock);
	await expect(lock).toBeFocused();
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(true);

	const grip = firstCard.getByRole('button', { name: 'Drag' });
	await tabTo(page, grip);
	await expect(grip).toBeFocused();
	await expect(grip).toHaveAttribute('role', 'button');
	await expect(grip).toHaveAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight');
	await page.keyboard.press('ArrowRight');
	await expect.poll(async () => (await readStored(page)).colours[1]).toBe(focusedHex);
	stored = await readStored(page);
	expect(stored.locked?.[1]).toBe(true);
	expect(stored.locked?.[0]).toBe(false);

	// Open the picker with Enter; Escape closes it and focus returns to Edit.
	const edit = firstCard.getByRole('button', { name: 'Edit' });
	await tabTo(page, edit);
	await expect(edit).toBeFocused();
	await page.keyboard.press('Enter');
	const dialog = page.getByRole('dialog', { name: 'Colour picker' });
	await expect(dialog).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
	await expect(edit).toBeFocused();
	await expect(firstCard.locator('[data-picker-frame]')).toHaveCount(0);

	// Tab reaches the Actions contrast button as well.
	const contrastAction = firstCard.getByRole('button', { name: 'Check contrast' });
	await tabTo(page, contrastAction);
	await expect(contrastAction).toBeFocused();
});

test('hovered notch action shadow paints above the header without covering it', async ({
	page
}) => {
	await seed(page);
	await page.goto('/');
	const card = page.locator('#palette [role="listitem"]').first();
	await card.hover();
	const contrast = card.getByRole('button', { name: 'Check contrast' });
	await expect(contrast).toBeVisible();
	await contrast.hover();
	await expect
		.poll(() => contrast.evaluate((element) => getComputedStyle(element).boxShadow))
		.not.toBe('none');

	const stacking = await card.evaluate((element) => {
		const header = document.querySelector('header')!;
		const actions = element.querySelector<HTMLElement>('.material-swatch-actions')!;
		const button = element.querySelector<HTMLElement>('.material-swatch-actions-contrast')!;
		const headerBox = header.getBoundingClientRect();
		const actionsBox = actions.getBoundingClientRect();
		return {
			headerZ: Number(getComputedStyle(header).zIndex),
			actionsZ: Number(getComputedStyle(actions).zIndex),
			headerBottom: headerBox.bottom,
			actionsTop: actionsBox.top,
			shadow: getComputedStyle(button).boxShadow
		};
	});

	expect(stacking.actionsZ).toBeGreaterThan(stacking.headerZ);
	expect(stacking.actionsTop).toBeGreaterThanOrEqual(stacking.headerBottom - 0.5);
	expect(stacking.shadow).not.toBe('none');
});
