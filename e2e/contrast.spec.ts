import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import { readStored, seedAndReload, type StateOverrides, type StoredState } from './helpers/state';
import { settleAnimations } from './helpers/motion';

const BASE_STATE = {
	colours: ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'],
	locked: [true, false, true, false, false]
};

async function seedContrast(page: Page, overrides: StateOverrides = {}) {
	await seedAndReload(page, { ...BASE_STATE, ...overrides });
}

function snapshotOf(state: StoredState) {
	return {
		colours: state.colours,
		locked: state.locked,
		contrastPair: state.contrastPair,
		activeView: state.activeView,
		colorFormat: state.colorFormat,
		shadeAnchors: state.shadeAnchors,
		history: state.history,
		tweakActive: state.tweakActive
	};
}

async function beginContrastDrag(page: Page, source: Locator) {
	await source.hover();
	const trigger = source.getByRole('button', { name: 'Check contrast' });
	await expect(trigger).toBeVisible();
	const actions = source.locator('.material-swatch-actions');
	await expect(actions).toHaveAttribute('data-actions-state', 'open');
	await settleAnimations(actions);
	const box = await trigger.boundingBox();
	if (!box) throw new Error('missing drag box');
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 10, {
		steps: 5
	});
	await expect(source).toHaveAttribute('data-view', 'contrast-drag-out');
	return box;
}

test('keyboard contrast selection picks a pair, persists across reload, cancels with Escape, and leaves palette state untouched', async ({
	page,
	context
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await seedContrast(page);
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);
	const before = await readStored(page);
	expect(before.colours).toEqual(BASE_STATE.colours);
	expect(before.locked).toEqual(BASE_STATE.locked);

	// Shift+C waits for a digit; invalid digits and B do nothing while no source is picked.
	await page.keyboard.press('Shift+C');
	await expect(swatches.locator('[data-contrast-hint]')).toHaveText(['1', '2', '3', '4', '5']);
	await page.keyboard.press('9');
	await page.keyboard.press('0');
	await page.keyboard.press('b');
	await expect(swatches).toHaveCount(5);
	for (let index = 0; index < 5; index += 1) {
		await expect(swatches.nth(index)).toHaveAttribute('data-view', 'default');
	}
	expect(snapshotOf(await readStored(page))).toEqual(snapshotOf(before));

	// First pick enters Contrast Drag Out without toggling the locked swatch or leaving the view.
	await page.keyboard.press('1');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');
	await expect(swatches.nth(0).locator('[data-contrast-hint]')).toHaveCount(0);
	await expect(swatches.locator('[data-contrast-hint]')).toHaveText(['2', '3', '4', '5']);
	await expect(swatches.nth(0).getByRole('group', { name: 'Basic contrast check' })).toBeVisible();
	await expect(
		swatches.nth(0).getByRole('button', { name: 'Compare with pure black, Pass' })
	).toBeVisible();
	await expect(
		swatches.nth(0).getByRole('button', { name: 'Compare with pure white, Fail' })
	).toBeVisible();
	await expect(swatches.nth(0)).toHaveAttribute('data-locked', 'true');
	expect((await readStored(page)).activeView).toBe('default');

	// Same swatch twice is ignored and waits for a valid target.
	await page.keyboard.press('1');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');

	// Escape cancels mid-selection without changing palette state.
	await page.keyboard.press('Escape');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'default');
	await expect(swatches.nth(0).locator('.material-contrast-pill')).toHaveCount(0);
	await expect(swatches.locator('[data-contrast-hint]')).toHaveCount(0);
	await expect.poll(async () => (await readStored(page)).activeView).toBe('default');
	let stored = await readStored(page);
	expect(stored.contrastPair).toEqual([0, 1]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);

	// Complete a pair with swatches 1 and 3 (slots 0 and 2).
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');
	await page.keyboard.press('3');

	const header = page.getByRole('banner');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(header).toContainText('Contrast Check');
	await expect(swatches.locator('[data-contrast-hint]')).toHaveCount(0);
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(2)).toHaveAttribute('data-view', 'contrast');
	for (const index of [1, 3, 4]) {
		await expect(swatches.nth(index)).toHaveAttribute('data-view', 'disabled');
		await expect(swatches.nth(index)).toHaveAttribute('aria-disabled', 'true');
		await expect(swatches.nth(index).locator('button')).toHaveCount(0);
		await expect(swatches.nth(index)).not.toHaveAttribute('tabindex', /.*/);
	}

	await expect(
		swatches.nth(0).locator('[role="group"][aria-label="Contrast check results"]')
	).toBeVisible();
	await expect(
		swatches.nth(2).locator('[role="group"][aria-label="Contrast check results"]')
	).toBeVisible();
	await expect(swatches.nth(0)).toHaveAttribute('data-locked', 'true');
	await expect(swatches.nth(2)).toHaveAttribute('data-locked', 'true');

	await expect.poll(async () => (await readStored(page)).activeView).toBe('contrast');
	stored = await readStored(page);
	expect(stored.contrastPair).toEqual([0, 2]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);

	// Compared swatches keep copy-hex and have no hover chrome or swap control.
	await swatches.nth(0).hover();
	await expect(swatches.nth(0).locator('.material-swatch-controls')).toHaveCount(0);
	await expect(swatches.nth(0).locator('button')).toHaveCount(1);
	await expect(swatches.nth(0).locator('button[aria-label="Copy #e7eb90"]')).toBeVisible();
	await swatches.nth(0).locator('button[aria-label="Copy #e7eb90"]').click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('#E7EB90');

	await page.reload();
	await expect(swatches).toHaveCount(5);
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(2)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'disabled');
	stored = await readStored(page);
	expect(stored.activeView).toBe('contrast');
	expect(stored.contrastPair).toEqual([0, 2]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);

	await header.getByRole('button', { name: 'Cancel' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	for (let index = 0; index < 5; index += 1) {
		const card = swatches.nth(index);
		await expect(card).toHaveAttribute('data-view', 'default');
		await expect(card).not.toHaveAttribute('aria-disabled', 'true');
	}
	await expect.poll(async () => (await readStored(page)).activeView).toBe('default');
	stored = await readStored(page);
	expect(stored.contrastPair).toEqual([0, 2]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);
});

test('pill targets show a copy cursor and pure-colour tooltips without native titles', async ({
	page
}) => {
	await seedContrast(page, {
		colours: ['e7eb90', '632b30', '8fd0c0'],
		locked: [false, false, false]
	});
	const swatches = page.locator('#palette [role="listitem"]');
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');
	const black = swatches.nth(0).getByRole('button', { name: 'Compare with pure black, Pass' });
	const white = swatches.nth(0).getByRole('button', { name: 'Compare with pure white, Fail' });
	await expect(black).toBeVisible();
	await expect(white).toBeVisible();
	expect(await black.evaluate((element) => getComputedStyle(element).cursor)).toBe('copy');
	expect(await white.evaluate((element) => getComputedStyle(element).cursor)).toBe('copy');
	await black.hover();
	const tooltip = page.getByRole('tooltip');
	await expect(tooltip).toHaveText('Compare with pure black');
	expect((await tooltip.boundingBox())?.height).toBe(23);
	expect((await tooltip.boundingBox())?.width).toBeGreaterThan(63);
	expect(
		await tooltip.evaluate((element) => {
			const style = getComputedStyle(element);
			return {
				minWidth: style.minWidth,
				padding: [style.paddingTop, style.paddingBottom, style.paddingLeft, style.paddingRight]
			};
		})
	).toEqual({
		minWidth: '0px',
		padding: ['6px', '6px', '10px', '10px']
	});
	await white.hover();
	await expect(tooltip).toHaveText('Compare with pure white');
	await expect(black).toHaveAttribute('aria-keyshortcuts', 'B');
	await expect(white).toHaveAttribute('aria-keyshortcuts', 'W');
});

test('pointer drag from the contrast button onto another swatch enters Contrast Check without mutating palette state', async ({
	page
}) => {
	await seedContrast(page);
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);
	const before = await readStored(page);

	const source = swatches.nth(1);
	const target = swatches.nth(3);
	await beginContrastDrag(page, source);
	const targetBox = await target.boundingBox();
	if (!targetBox) throw new Error('missing target box');
	await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
		steps: 15
	});
	await expect(target).toHaveAttribute('data-view', 'contrast-drag-in');
	await expect(source).toHaveAttribute('data-view', 'contrast-drag-out');
	await page.mouse.up();

	const header = page.getByRole('banner');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(3)).toHaveAttribute('data-view', 'contrast');
	for (const index of [0, 2, 4]) {
		await expect(swatches.nth(index)).toHaveAttribute('data-view', 'disabled');
	}
	await expect.poll(async () => (await readStored(page)).activeView).toBe('contrast');
	let stored = await readStored(page);
	expect(stored.contrastPair).toEqual([1, 3]);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);

	await header.getByRole('button', { name: 'Cancel' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	stored = await readStored(page);
	expect(stored.colours).toEqual(before.colours);
	expect(stored.locked).toEqual(before.locked);
});

for (const target of [
	{ key: 'b', name: 'black', hex: '000000', rgb: 'rgb(0, 0, 0)' },
	{ key: 'w', name: 'white', hex: 'ffffff', rgb: 'rgb(255, 255, 255)' }
] as const) {
	test(`keyboard ${target.key.toUpperCase()} adds a pure ${target.name} contrast target beside the source while preserving existing colours and locks`, async ({
		page
	}) => {
		await seedContrast(page, {
			colours: ['e7eb90', '632b30', '8fd0c0'],
			locked: [true, false, true]
		});
		const swatches = page.locator('#palette [role="listitem"]');
		await expect(swatches).toHaveCount(3);

		await page.keyboard.press('Shift+C');
		await page.keyboard.press('2');
		await expect(swatches.nth(1)).toHaveAttribute('data-view', 'contrast-drag-out');
		await page.keyboard.press(target.key);

		await expect(swatches).toHaveCount(4);
		await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'contrast');
		await expect(swatches.nth(1)).toHaveAttribute('data-view', 'contrast');
		await expect(swatches.nth(2)).toHaveAttribute('data-view', 'contrast');
		await expect(swatches.nth(2)).toHaveCSS('background-color', target.rgb);
		await expect(swatches.nth(0)).toHaveAttribute('data-view', 'disabled');
		await expect(swatches.nth(3)).toHaveAttribute('data-view', 'disabled');

		await expect.poll(async () => (await readStored(page)).activeView).toBe('contrast');
		const stored = await readStored(page);
		expect(stored.colours).toEqual(['e7eb90', '632b30', target.hex, '8fd0c0']);
		expect(stored.locked).toEqual([true, false, false, true]);
		expect(stored.contrastPair).toEqual([1, 2]);
	});
}

for (const target of [
	{ name: 'black', hex: '000000', rgb: 'rgb(0, 0, 0)', label: /Compare with pure black/ },
	{ name: 'white', hex: 'ffffff', rgb: 'rgb(255, 255, 255)', label: /Compare with pure white/ }
] as const) {
	test(`pointer drag onto the pill ${target.name} target inserts that target beside the source`, async ({
		page
	}) => {
		await seedContrast(page, {
			colours: ['e7eb90', '632b30', '8fd0c0'],
			locked: [false, false, false]
		});
		const swatches = page.locator('#palette [role="listitem"]');
		await expect(swatches).toHaveCount(3);
		const source = swatches.nth(0);

		await beginContrastDrag(page, source);
		const pillTarget = source.getByRole('button', { name: target.label });
		await expect(pillTarget).toBeVisible();
		const box = await pillTarget.boundingBox();
		if (!box) throw new Error('missing pill target box');
		await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 15 });
		await page.mouse.up();

		const header = page.getByRole('banner');
		await expect(header).toHaveAttribute('data-mode', 'contrast');
		await expect(swatches).toHaveCount(4);
		await expect(swatches.nth(0)).toHaveAttribute('data-view', 'contrast');
		await expect(swatches.nth(1)).toHaveAttribute('data-view', 'contrast');
		await expect(swatches.nth(1)).toHaveCSS('background-color', target.rgb);
		await expect.poll(async () => (await readStored(page)).activeView).toBe('contrast');
		const stored = await readStored(page);
		expect(stored.colours).toEqual(['e7eb90', target.hex, '632b30', '8fd0c0']);
		expect(stored.locked).toEqual([false, false, false, false]);
		expect(stored.contrastPair).toEqual([0, 1]);
	});
}

test('restores a persisted contrast pair and keeps the pair on exit', async ({ page }) => {
	const colours = ['1d2b2a', '2f6f6a', 'e7eb90', '632b30'];
	const locked = [true, false, false, true];
	await seedContrast(page, {
		colours,
		locked,
		activeView: 'contrast',
		contrastPair: [2, 3]
	});
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(4);
	const header = page.getByRole('banner');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'disabled');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'disabled');
	await expect(swatches.nth(2)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(3)).toHaveAttribute('data-view', 'contrast');

	const firstResults = swatches.nth(2).getByRole('group', { name: 'Contrast check results' });
	const secondResults = swatches.nth(3).getByRole('group', { name: 'Contrast check results' });
	await expect(firstResults).toBeVisible();
	await expect(secondResults).toBeVisible();
	for (const label of ['Contrast ratio', 'ΔH', 'ΔL', 'LC']) {
		await expect(firstResults.getByText(label, { exact: true })).toBeVisible();
		await expect(secondResults.getByText(label, { exact: true })).toBeVisible();
	}

	let stored = await readStored(page);
	expect(stored.activeView).toBe('contrast');
	expect(stored.contrastPair).toEqual([2, 3]);
	expect(stored.colours).toEqual(colours);
	expect(stored.locked).toEqual(locked);

	await page.reload();
	await expect(header).toHaveAttribute('data-mode', 'contrast');
	await expect(swatches.nth(2)).toHaveAttribute('data-view', 'contrast');
	await expect(swatches.nth(3)).toHaveAttribute('data-view', 'contrast');
	stored = await readStored(page);
	expect(stored.contrastPair).toEqual([2, 3]);
	expect(stored.colours).toEqual(colours);
	expect(stored.locked).toEqual(locked);

	await header.getByRole('button', { name: 'Cancel' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	for (let index = 0; index < 4; index += 1) {
		await expect(swatches.nth(index)).toHaveAttribute('data-view', 'default');
	}
	await expect.poll(async () => (await readStored(page)).activeView).toBe('default');
	stored = await readStored(page);
	expect(stored.contrastPair).toEqual([2, 3]);
	expect(stored.colours).toEqual(colours);
	expect(stored.locked).toEqual(locked);
});
