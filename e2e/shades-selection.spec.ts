import { expect, test } from './helpers/fixtures';
import type { Page } from '@playwright/test';
import {
	clickAway,
	expectAttributeAbsent,
	readStored,
	seedAndReload,
	type StateOverrides,
	type StoredState
} from './helpers/state';
import {
	cardAt,
	hexFromRowLabel,
	openShades,
	openShadesByKeyboard,
	rowBackgrounds,
	rowByHex
} from './helpers/shades';

const BASE_COLOURS = ['2274a5', 'e7eb90', '1d2b2a', '8fd0c0'];
const BASE_LOCKS = [true, false, false, false];

async function seedShades(page: Page, overrides: StateOverrides = {}) {
	await seedAndReload(page, { colours: BASE_COLOURS, locked: BASE_LOCKS, ...overrides });
}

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

test.describe('Shades view', () => {
	test('opens the ladder with pointer and keyboard, shows row hover/focus rules, and exits untouched', async ({
		page
	}) => {
		await seedShades(page);
		const before = await readStored(page);
		const card = cardAt(page, 0);

		const { baseRow } = await openShades(page, 0);
		const rows = card.locator('[data-shade-row]');
		await expect(rows).toHaveCount(25);
		await expect(baseRow).toHaveAttribute('aria-label', 'Close shades — base 2274A5');
		await expect(baseRow).toHaveAttribute('aria-current', 'true');
		const baseLabel = baseRow.getByText('2274A5', { exact: true });
		const baseDelta = baseRow.getByText('ΔL 0.000', { exact: true });
		await expect(baseLabel).toBeVisible();
		await expect(baseDelta).toBeHidden();

		const nonBase = rows.nth(14);
		const nonBaseHex = hexFromRowLabel(await nonBase.getAttribute('aria-label')).toUpperCase();
		const nonBaseLabel = nonBase.getByText(nonBaseHex, { exact: true });
		const nonBaseDelta = nonBase.getByText(/^ΔL [+-]\d+\.\d{3}$/);
		await expect(nonBaseLabel).toBeHidden();
		await expect(nonBaseDelta).toBeHidden();

		await nonBase.hover();
		await expect(nonBaseLabel).toBeVisible();
		await expect(nonBaseDelta).toBeVisible();
		await expect(nonBaseDelta).toHaveText(/^ΔL [+-]\d+\.\d{3}$/);
		await expect(baseDelta).toBeHidden();

		await baseRow.hover();
		await expect(baseDelta).toBeVisible();
		await expect(baseDelta).toHaveText('ΔL 0.000');
		await expect(baseLabel).toBeVisible();
		await expect(nonBaseLabel).toBeHidden();

		await page.mouse.move(4, 4);
		await baseRow.focus();
		await page.keyboard.press('Tab');
		const nextRow = rows.nth(16);
		await expect(nextRow).toBeFocused();
		const nextHex = hexFromRowLabel(await nextRow.getAttribute('aria-label')).toUpperCase();
		await expect(nextRow.getByText(nextHex, { exact: true })).toBeVisible();
		await expect(nextRow.getByText(/^ΔL [+-]\d+\.\d{3}$/)).toBeVisible();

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

		// Escape closes while focus is inside the card, refocuses the toggle and changes nothing.
		await page.keyboard.press('Escape');
		await expect(card).toHaveAttribute('data-view', 'default');
		await expectAttributeAbsent(card, 'data-shades-open');
		await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
		await expect(card.getByRole('button', { name: 'Shades' })).toBeFocused();
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));

		// Base row pointer click exits without mutation, focus forcing or tooltip.
		const openAgain = await openShades(page, 0);
		await openAgain.baseRow.click();
		await expect(card).toHaveAttribute('data-view', 'default');
		await expectAttributeAbsent(card, 'data-shades-open');
		await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
		await expect(card.getByRole('button', { name: 'Shades' })).not.toBeFocused();
		await expect(page.getByRole('tooltip').filter({ hasText: 'Shades' })).toHaveCount(0);
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));

		// Keyboard open, then base row Space and Enter both exit without mutation or regeneration.
		await openShadesByKeyboard(page, 0);
		await page.keyboard.press('Space');
		await expect(card).toHaveAttribute('data-view', 'default');
		await expectAttributeAbsent(card, 'data-shades-open');
		await expect(card.getByRole('button', { name: 'Shades' })).toBeFocused();
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));

		await openShadesByKeyboard(page, 0);
		await page.keyboard.press('Enter');
		await expect(card).toHaveAttribute('data-view', 'default');
		await expectAttributeAbsent(card, 'data-shades-open');
		await expect(card.getByRole('button', { name: 'Shades' })).toBeFocused();
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));
	});

	test('non-base activation commits once, keeps the anchor, closes, and reopens and reloads reversibly', async ({
		page
	}) => {
		await seedShades(page);
		const before = await readStored(page);
		const card = cardAt(page, 0);

		const firstOpen = await openShades(page, 0);
		const anchoredRamp = await rowBackgrounds(card);
		await expect(firstOpen.baseRow).toHaveAttribute('aria-label', 'Close shades — base 2274A5');
		const rows = card.locator('[data-shade-row]');
		const targetHex = hexFromRowLabel(await rows.nth(14).getAttribute('aria-label'));
		await rows.nth(14).click();
		await expect(card).toHaveAttribute('data-view', 'default');
		await expectAttributeAbsent(card, 'data-shades-open');
		await expect(card.locator('[data-shades-view]')).toHaveCount(0);
		await expect(card).toHaveCSS('background-color', rgbCss(targetHex));
		await expect(card.getByRole('button', { name: 'Shades' })).not.toBeFocused();
		await expect(page.getByRole('tooltip').filter({ hasText: 'Shades' })).toHaveCount(0);
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe(targetHex);
		let stored = await readStored(page);
		expect(stored.locked).toEqual(before.locked);
		expect(stored.shadeAnchors).toEqual(['2274a5', null, null, null]);
		expect(stored.history).toEqual([before.colours]);
		expect(stored.history).toHaveLength(1);
		await expect(card).toHaveAttribute('data-locked', 'true');

		// Reopening shows the identical anchored ramp with the chosen shade as base.
		await openShades(page, 0);
		await expect(card.locator('[data-shade-row]')).toHaveCount(25);
		expect(await rowBackgrounds(card)).toEqual(anchoredRamp);
		const selected = card.locator('[data-shade-row][data-selected="true"]');
		await expect(selected).toHaveAttribute(
			'aria-label',
			`Close shades — base ${targetHex.toUpperCase()}`
		);
		await expect(selected).toHaveAttribute('aria-current', 'true');
		await expect(rowByHex(card, '2274a5')).toHaveAttribute('aria-label', /^Use 2274A5 \(ΔL /);
		await page.keyboard.press('Escape');
		await expect(card).toHaveAttribute('data-view', 'default');

		// Reload keeps the same anchored ramp and selected row.
		await page.reload();
		await expect(page.locator('#palette [role="listitem"]')).toHaveCount(4);
		await expect(cardAt(page, 0)).toHaveCSS('background-color', rgbCss(targetHex));
		await expect(cardAt(page, 0)).toHaveAttribute('data-locked', 'true');
		await openShades(page, 0);
		expect(await rowBackgrounds(cardAt(page, 0))).toEqual(anchoredRamp);
		await expect(cardAt(page, 0).locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
			'aria-label',
			`Close shades — base ${targetHex.toUpperCase()}`
		);
		await expect(rowByHex(cardAt(page, 0), '2274a5')).toHaveAttribute(
			'aria-label',
			/^Use 2274A5 \(ΔL /
		);

		// Repeated selection from the same ladder keeps the original anchor.
		const secondHex = hexFromRowLabel(
			await cardAt(page, 0).locator('[data-shade-row]').nth(16).getAttribute('aria-label')
		);
		await cardAt(page, 0).locator('[data-shade-row]').nth(16).click();
		await expect(cardAt(page, 0)).toHaveAttribute('data-view', 'default');
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe(secondHex);
		stored = await readStored(page);
		expect(stored.shadeAnchors[0]).toBe('2274a5');
		expect(stored.locked).toEqual(before.locked);
		expect(stored.history).toHaveLength(2);
		expect(stored.history[1][0]).toBe(targetHex);
		await openShades(page, 0);
		expect(await rowBackgrounds(cardAt(page, 0))).toEqual(anchoredRamp);
		await expect(cardAt(page, 0).locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
			'aria-label',
			`Close shades — base ${secondHex.toUpperCase()}`
		);
		await page.keyboard.press('Escape');

		// Keyboard Enter commits a non-base row once and closes.
		const card1 = cardAt(page, 1);
		const beforeKeyboard = await readStored(page);
		await openShadesByKeyboard(page, 1);
		await page.keyboard.press('Tab');
		const focusedNonBase = card1.locator('[data-shade-row]:focus');
		await expect(focusedNonBase).toBeVisible();
		const focusedHex = hexFromRowLabel(await focusedNonBase.getAttribute('aria-label'));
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
		const spaceHex = hexFromRowLabel(await spaceRow.getAttribute('aria-label'));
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

	test('Escape outside the card and outside pointerdown leave Shades open', async ({ page }) => {
		await seedShades(page);
		const card = cardAt(page, 0);
		const before = await readStored(page);
		const { baseRow } = await openShades(page, 0);
		const rows = card.locator('[data-shade-row]');
		await expect(rows).toHaveCount(25);

		await page.getByRole('banner').getByRole('button', { name: 'Color blindness' }).focus();
		await page.keyboard.press('Escape');
		await expect(card).toHaveAttribute('data-view', 'shades');
		await expect(card).toHaveAttribute('data-shades-open', 'true');
		await expect(rows).toHaveCount(25);
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));

		await clickAway(page);
		await expect(card).toHaveAttribute('data-view', 'shades');
		await expect(card).toHaveAttribute('data-shades-open', 'true');
		await expect(rows).toHaveCount(25);
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));

		await baseRow.focus();
		await page.keyboard.press('Escape');
		await expect(card).toHaveAttribute('data-view', 'default');
	});
});

test.describe('Shades touch exits', () => {
	test.use({ hasTouch: true });

	test('touch base-row exit leaves no Shades tooltip or forced toggle focus', async ({ page }) => {
		await seedShades(page);
		const card = cardAt(page, 0);
		const before = await readStored(page);

		await card.hover();
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		const baseRow = card.locator('[data-shade-row][data-selected="true"]');
		await expect(baseRow).toBeFocused();
		await baseRow.tap();
		await expect(card).toHaveAttribute('data-view', 'default');
		await expectAttributeAbsent(card, 'data-shades-open');
		await expect(page.getByRole('tooltip').filter({ hasText: 'Shades' })).toHaveCount(0);
		await expect(card.getByRole('button', { name: 'Shades' })).not.toBeFocused();
		expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));
	});

	test('touch non-base shade selection leaves no Shades tooltip or forced toggle focus', async ({
		page
	}) => {
		await seedShades(page);
		const card = cardAt(page, 0);

		await card.hover();
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		const rows = card.locator('[data-shade-row]');
		const targetHex = hexFromRowLabel(await rows.nth(14).getAttribute('aria-label'));
		await rows.nth(14).tap();
		await expect(card).toHaveAttribute('data-view', 'default');
		await expectAttributeAbsent(card, 'data-shades-open');
		await expect.poll(async () => (await readStored(page)).colours[0]).toBe(targetHex);
		await expect(page.getByRole('tooltip').filter({ hasText: 'Shades' })).toHaveCount(0);
		await expect(card.getByRole('button', { name: 'Shades' })).not.toBeFocused();
	});
});
