import { expect, test } from './helpers/fixtures';
import type { Page } from '@playwright/test';
import {
	clickAway,
	moveOutside,
	readStored,
	seedAndReload,
	type StateOverrides
} from './helpers/state';
import { cardAt, hexFromRowLabel, openShades, rowBackgrounds, rowByHex } from './helpers/shades';

const BASE_COLOURS = ['2274a5', 'e7eb90', '1d2b2a', '8fd0c0'];
const BASE_LOCKS = [true, false, false, false];

async function seedShades(page: Page, overrides: StateOverrides = {}) {
	await seedAndReload(page, { colours: BASE_COLOURS, locked: BASE_LOCKS, ...overrides });
}

async function editHex(page: Page, cardIndex: number, hex: string) {
	const cards = page.locator('#palette [role="listitem"]');
	await moveOutside(page);
	await cards.nth(cardIndex).hover();
	await cards.nth(cardIndex).getByRole('button', { name: 'Edit' }).click();
	await page.getByLabel('Hex value').fill(hex);
	await page.keyboard.press('Enter');
	await expect
		.poll(async () => (await readStored(page)).colours[cardIndex])
		.toBe(hex.toLowerCase());
	await cards.nth(cardIndex).getByRole('button', { name: 'Close colour picker' }).click();
	await expect(cards.nth(cardIndex).locator('[data-picker-frame]')).toHaveCount(0);
}

test('manual edits and generation clear anchors while method changes preserve them', async ({
	page
}) => {
	await seedShades(page, {
		colours: ['2274a5', '2684ba', '1f6c98', 'e7eb90'],
		locked: [true, false, false, false],
		shadeAnchors: ['2274a5', '2274a5', '2274a5', 'e7eb90']
	});
	expect((await readStored(page)).shadeAnchors).toEqual(['2274a5', '2274a5', '2274a5', 'e7eb90']);

	await openShades(page, 1);
	const originalRamp = await rowBackgrounds(cardAt(page, 1));
	await page.keyboard.press('Escape');
	await expect(cardAt(page, 1)).toHaveAttribute('data-view', 'default');

	// Exact no-op manual edit keeps the anchor.
	await editHex(page, 1, '2684BA');
	expect((await readStored(page)).shadeAnchors).toEqual(['2274a5', '2274a5', '2274a5', 'e7eb90']);

	// A changed manual edit clears that slot's anchor and starts a fresh ladder.
	await editHex(page, 1, '2684bb');
	let stored = await readStored(page);
	expect(stored.shadeAnchors).toEqual(['2274a5', null, '2274a5', 'e7eb90']);
	expect(stored.locked).toEqual([true, false, false, false]);
	expect(stored.history).toHaveLength(1);
	await openShades(page, 1);
	await expect(cardAt(page, 1).locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
		'aria-label',
		'Close shades — base 2684BB'
	);
	expect(await rowBackgrounds(cardAt(page, 1))).not.toEqual(originalRamp);
	await page.keyboard.press('Escape');

	// Space generation preserves locked anchors and clears unlocked anchors.
	await clickAway(page);
	await page.keyboard.press('Space');
	await expect.poll(async () => (await readStored(page)).history.length).toBe(2);
	stored = await readStored(page);
	expect(stored.colours[0]).toBe('2274a5');
	expect(stored.shadeAnchors).toEqual(['2274a5', null, null, null]);
	expect(stored.locked).toEqual([true, false, false, false]);

	// Changing the method only persists the selection; colours, history and anchors stay put.
	const methodColours = ['2274a5', '2684ba', '1f6c98', 'e7eb90'];
	const methodAnchors = ['2274a5', '2274a5', '2274a5', 'e7eb90'];
	await seedShades(page, {
		colours: methodColours,
		locked: [true, false, false, false],
		shadeAnchors: methodAnchors
	});
	const hexLabels = () =>
		page.locator('#palette [role="listitem"] .material-color-code').allTextContents();
	const beforeMethod = await hexLabels();
	await page.getByRole('button', { name: 'Generate method Automatic' }).click();
	await page.getByRole('menuitemradio', { name: 'Monochromatic' }).click();
	await expect.poll(async () => (await readStored(page)).method).toBe('MONO');
	expect(await hexLabels()).toEqual(beforeMethod);
	stored = await readStored(page);
	expect(stored.colours).toEqual(methodColours);
	expect(stored.history).toHaveLength(0);
	expect(stored.shadeAnchors).toEqual(methodAnchors);
	expect(stored.locked).toEqual([true, false, false, false]);

	// Generating with the chosen method then clears unlocked anchors as before.
	await clickAway(page);
	await page.keyboard.press('Space');
	await expect.poll(async () => (await readStored(page)).history.length).toBe(1);
	stored = await readStored(page);
	expect(stored.method).toBe('MONO');
	expect(stored.colours[0]).toBe('2274a5');
	expect(stored.shadeAnchors).toEqual(['2274a5', null, null, null]);
	expect(stored.locked).toEqual([true, false, false, false]);
});

test('Tweak Confirm clears changed unlocked anchors and keeps locked and unchanged anchors', async ({
	page
}) => {
	await seedShades(page, {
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

test('add, remove, reorder and contrast target insert align and move anchors', async ({ page }) => {
	await seedShades(page, {
		colours: ['2684ba', 'e7eb90', '808080'],
		locked: [true, false, false],
		shadeAnchors: ['2274a5', 'e7eb90', '808080']
	});
	const cards = page.locator('#palette [role="listitem"]');
	await expect(cards).toHaveCount(3);

	// Add midpoint after slot 0: new slot anchor null, existing anchors shift.
	await moveOutside(page);
	await cards.nth(0).hover();
	await cards.nth(0).getByRole('button', { name: 'Add colour between these two colours' }).click();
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
	await page.getByRole('banner').getByRole('button', { name: 'Cancel' }).click();
	await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'default');
});

test('undo preserves valid shade anchors and aligns length-changing anchor arrays', async ({
	page
}) => {
	await seedShades(page, {
		colours: ['2274a5', '2684ba', 'e7eb90'],
		locked: [true, false, false],
		shadeAnchors: ['2274a5', '2274a5', 'e7eb90']
	});
	const card = cardAt(page, 0);

	// Two shade selections record two history entries while keeping the anchor.
	await openShades(page, 0);
	const anchoredRamp = await rowBackgrounds(card);
	const targetHex = hexFromRowLabel(
		await card.locator('[data-shade-row]').nth(14).getAttribute('aria-label')
	);
	await card.locator('[data-shade-row]').nth(14).click();
	await expect.poll(async () => (await readStored(page)).colours[0]).toBe(targetHex);
	await openShades(page, 0);
	await rowByHex(card, '2274a5').click();
	await expect.poll(async () => (await readStored(page)).colours[0]).toBe('2274a5');
	let stored = await readStored(page);
	expect(stored.shadeAnchors[0]).toBe('2274a5');
	expect(stored.history).toHaveLength(2);

	// Undo restores the prior shade and keeps its valid anchored ladder.
	await clickAway(page);
	await page.keyboard.press('Control+z');
	await expect.poll(async () => (await readStored(page)).colours[0]).toBe(targetHex);
	stored = await readStored(page);
	expect(stored.shadeAnchors[0]).toBe('2274a5');
	expect(stored.locked).toEqual([true, false, false]);
	expect(stored.history).toHaveLength(1);
	await openShades(page, 0);
	expect(await rowBackgrounds(card)).toEqual(anchoredRamp);
	await expect(card.locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
		'aria-label',
		`Close shades — base ${targetHex.toUpperCase()}`
	);
	await page.keyboard.press('Escape');

	// Another undo restores the original base with the anchor still valid.
	await clickAway(page);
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
	await seedShades(page, {
		colours: ['2274a5', '2684ba', 'e7eb90'],
		locked: [false, false, false],
		shadeAnchors: ['2274a5', '2274a5', 'e7eb90']
	});
	const cards = page.locator('#palette [role="listitem"]');
	await moveOutside(page);
	await cards.nth(0).hover();
	await cards.nth(0).getByRole('button', { name: 'Add colour between these two colours' }).click();
	await expect(cards).toHaveCount(4);
	await clickAway(page);
	await page.keyboard.press('Control+z');
	await expect(cards).toHaveCount(3);
	stored = await readStored(page);
	expect(stored.colours).toEqual(['2274a5', '2684ba', 'e7eb90']);
	expect(stored.shadeAnchors).toEqual(['2274a5', null, null]);
	expect(stored.locked).toEqual([false, false, false]);

	// Length-changing remove undo pads missing anchors with null and validates.
	await seedShades(page, {
		colours: ['2274a5', '2684ba', 'e7eb90'],
		locked: [false, false, false],
		shadeAnchors: ['2274a5', '2274a5', 'e7eb90']
	});
	await moveOutside(page);
	await cards.nth(1).hover();
	await cards.nth(1).getByRole('button', { name: 'Remove' }).click();
	await expect(cards).toHaveCount(2);
	await clickAway(page);
	await page.keyboard.press('Control+z');
	await expect(cards).toHaveCount(3);
	stored = await readStored(page);
	expect(stored.colours).toEqual(['2274a5', '2684ba', 'e7eb90']);
	expect(stored.shadeAnchors).toEqual(['2274a5', null, null]);
});

test('recovers from missing and corrupt shadeAnchors seeds', async ({ page }) => {
	await seedShades(page, { shadeAnchors: undefined });
	await expect
		.poll(async () => (await readStored(page)).shadeAnchors)
		.toEqual([null, null, null, null]);
	await openShades(page, 0);
	await expect(cardAt(page, 0).locator('[data-shade-row]')).toHaveCount(25);
	await expect(cardAt(page, 0).locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
		'aria-label',
		'Close shades — base 2274A5'
	);
	await page.keyboard.press('Escape');

	await seedShades(page, {
		shadeAnchors: ['2274a5', 'not-a-colour', 42, '8fd0c0', 'extra']
	});
	await expect
		.poll(async () => (await readStored(page)).shadeAnchors)
		.toEqual(['2274a5', null, null, '8fd0c0']);
	await openShades(page, 1);
	await expect(cardAt(page, 1).locator('[data-shade-row]')).toHaveCount(25);
	await expect(cardAt(page, 1).locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
		'aria-label',
		'Close shades — base E7EB90'
	);
	await page.keyboard.press('Escape');
	await openShades(page, 3);
	await expect(cardAt(page, 3).locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
		'aria-label',
		'Close shades — base 8FD0C0'
	);
	await page.keyboard.press('Escape');

	await seedShades(page, { shadeAnchors: 'corrupt' });
	await expect
		.poll(async () => (await readStored(page)).shadeAnchors)
		.toEqual([null, null, null, null]);
	await openShades(page, 0);
	await expect(cardAt(page, 0).locator('[data-shade-row][data-selected="true"]')).toHaveAttribute(
		'aria-label',
		'Close shades — base 2274A5'
	);
});
