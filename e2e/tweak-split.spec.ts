import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import {
	expectSplitHoverOuterNotch,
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

test('Tweak reuses colorblind split interactions and keeps the draft preview live', async ({
	page,
	context
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await seedTweak(page, { tweakActive: true, tweakDraft: TWEAK });
	const cards = page.locator('#palette [role="listitem"]');
	await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'tweak');
	await expectPreviewFaces(cards, BASE_COLOURS, EXPECTED_LOCKED0);

	// Copy both split halves; clipboard-only. Both stay visible and clickable outside picker mode.
	await moveOutside(page);
	const splitCard = cards.nth(1);
	await splitCard.hover();
	await expect(splitCard).toHaveAttribute('data-split-controls-open', 'true');
	await splitCard.locator('[data-split-part="original"] button').click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('#632B30');
	await splitCard.locator('[data-split-part="preview"] button').click();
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

	// Contrast action is omitted in Tweak split while the grip action remains.
	await moveOutside(page);
	await cards.nth(1).hover();
	const actions = cards.nth(1).locator('.material-swatch-actions');
	await expect(actions).toHaveAttribute('data-actions-state', 'open');
	await expect(cards.nth(1).getByRole('button', { name: 'Check contrast' })).toHaveCount(0);
	await expect(actions.locator('.material-swatch-actions-contrast')).toHaveCount(0);
	await expect(actions.getByRole('button', { name: 'Drag' })).toBeVisible();
	const actionsBox = (await actions.boundingBox())!;
	expect(actionsBox.width).toBeCloseTo(36, 0);
	expect(actionsBox.height).toBeCloseTo(36, 0);
	const controls = cards.nth(1).locator('.material-swatch-controls');
	const originalPart = cards.nth(1).locator('[data-split-part="original"]');
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect
		.poll(async () => {
			const controlsBox = (await controls.boundingBox())!;
			const originalBox = (await originalPart.boundingBox())!;
			return Math.round(originalBox.y - (controlsBox.y + controlsBox.height));
		})
		.toBe(24);
	await expectSplitHoverOuterNotch(cards.nth(1));
});
