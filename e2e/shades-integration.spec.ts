import { expect, test } from './helpers/fixtures';
import type { Page } from '@playwright/test';
import {
	expectAttributeAbsent,
	moveOutside,
	readStored,
	seedAndReload,
	type StateOverrides
} from './helpers/state';
import { cardAt, openShades } from './helpers/shades';

const BASE_COLOURS = ['2274a5', 'e7eb90', '1d2b2a', '8fd0c0'];
const BASE_LOCKS = [true, false, false, false];

async function seedShades(page: Page, overrides: StateOverrides = {}) {
	await seedAndReload(page, { colours: BASE_COLOURS, locked: BASE_LOCKS, ...overrides });
}

test('split and Tweak precedence return to split after Shades exits', async ({ page }) => {
	await seedShades(page);
	const header = page.getByRole('banner');
	const card = cardAt(page, 0);

	// Entering split closes a pre-existing local Shades state.
	await openShades(page, 0);
	await header.getByRole('button', { name: 'Color blindness' }).click();
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await expect(card).toHaveAttribute('data-view', 'split');
	await expectAttributeAbsent(card, 'data-shades-open');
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
	await expectAttributeAbsent(card, 'data-shades-open');
	await expect(card).toHaveAttribute('data-split-controls-open', 'true');
	await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');
	await expect(card.locator('[data-split-part="simulated"]')).toHaveCSS('visibility', 'visible');
	await expect(card.locator('svg[viewBox="0 0 16 36"]')).toHaveCount(1);
	await expect(card.getByRole('button', { name: 'Shades' })).toBeFocused();
	await page.locator('h1').click();
	await moveOutside(page);
	await expectAttributeAbsent(card, 'data-split-controls-open');
	await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');
	await expect(card.locator('[data-split-part="simulated"]')).toBeVisible();

	// Entering Tweak from default with Shades open closes local Shades.
	await header.getByRole('button', { name: 'Back' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	await openShades(page, 0);
	await header.getByRole('button', { name: 'Tweak palette' }).click();
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	await expect(card).toHaveAttribute('data-view', 'split');
	await expectAttributeAbsent(card, 'data-shades-open');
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
	await expectAttributeAbsent(card, 'data-shades-open');
	await expect(card.locator('[data-split-part="preview"]')).toBeVisible();
	await expect(card.getByRole('button', { name: 'Shades' })).not.toBeFocused();
	await expect(page.getByRole('tooltip').filter({ hasText: 'Shades' })).toHaveCount(0);
});

test('global keyboard shortcuts keep working around shade rows', async ({ page }) => {
	await seedShades(page, {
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
	await page.keyboard.press('Escape');
	await expect(card).toHaveAttribute('data-view', 'default');

	// L/U lock-all and unlock-all still work outside rows.
	await page.locator('h1').click();
	await page.keyboard.press('l');
	await expect.poll(async () => (await readStored(page)).locked).toEqual([true, true, true]);
	await page.keyboard.press('u');
	await expect.poll(async () => (await readStored(page)).locked).toEqual([false, false, false]);
	expect((await readStored(page)).history).toHaveLength(1);
});

test('2 and 16 swatch palettes open Shades without page overflow', async ({ page }) => {
	const sixteen = Array.from({ length: 16 }, (_, index) => {
		const channel = Math.round((index / 15) * 255)
			.toString(16)
			.padStart(2, '0');
		return `${channel}3366`;
	});
	await seedShades(page, {
		colours: sixteen,
		locked: sixteen.map(() => false),
		shadeAnchors: sixteen.map(() => null)
	});
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(16);
	await openShades(page, 0);
	const wideCard = cardAt(page, 0);
	await expect(wideCard.locator('[data-shade-row]')).toHaveCount(25);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	await wideCard.locator('[data-shade-row][data-selected="true"]').click();
	await expect(wideCard).toHaveAttribute('data-view', 'default');

	await seedShades(page, {
		colours: ['2274a5', 'e7eb90'],
		locked: [false, false],
		shadeAnchors: [null, null]
	});
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(2);
	await openShades(page, 0);
	const narrowCard = cardAt(page, 0);
	await expect(narrowCard.locator('[data-shade-row]')).toHaveCount(25);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
});
