import { expect, test } from './helpers/fixtures';
import type { Page } from '@playwright/test';
import { readStored, seedAndReload, type StateOverrides } from './helpers/state';

const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0'];
const BASE_LOCKS = [true, false, true];

async function seedNav(page: Page, overrides: StateOverrides = {}) {
	await seedAndReload(page, { colours: BASE_COLOURS, locked: BASE_LOCKS, ...overrides });
}

test('colorblind selection supports mouse, keyboard, dismissal and persistence without changing the palette', async ({
	page
}) => {
	await seedNav(page);
	const header = page.getByRole('banner');
	await header.getByRole('button', { name: 'Color blindness' }).click();
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	const trigger = header.getByRole('button', { name: 'Color blindness type Protanopia' });
	await trigger.click();
	const menu = page.getByRole('menu');
	const options = menu.getByRole('menuitemradio');
	await expect(options).toHaveText(['Protanopia', 'Deuteranopia', 'Tritanopia', 'Achromatopsia']);
	await expect(options.nth(0)).toHaveAttribute('aria-checked', 'true');
	await options.nth(1).click();
	await expect(menu).not.toBeVisible();
	await expect(
		header.getByRole('button', { name: 'Color blindness type Deuteranopia' })
	).toBeVisible();
	await expect.poll(async () => (await readStored(page)).colorblindType).toBe('deuteranopia');
	let snapshot = await readStored(page);
	expect(snapshot.colours).toEqual(BASE_COLOURS);
	expect(snapshot.locked).toEqual(BASE_LOCKS);

	const selected = header.getByRole('button', { name: 'Color blindness type Deuteranopia' });
	await selected.focus();
	await page.keyboard.press('Enter');
	await expect(menu).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(menu).not.toBeVisible();
	await expect(selected).toBeFocused();
	await selected.click();
	await page.mouse.click(10, 10);
	await expect(menu).not.toBeVisible();
	await expect(selected).toBeVisible();

	await page.reload();
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await expect(
		header.getByRole('button', { name: 'Color blindness type Deuteranopia' })
	).toBeVisible();
	await header.getByRole('button', { name: 'Back' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	await header.getByRole('button', { name: 'Color blindness' }).click();
	await expect(
		header.getByRole('button', { name: 'Color blindness type Deuteranopia' })
	).toBeVisible();
	snapshot = await readStored(page);
	expect(snapshot.colours).toEqual(BASE_COLOURS);
	expect(snapshot.locked).toEqual(BASE_LOCKS);
});

test('colorblind dropdown follows the audited placement in both themes', async ({ page }) => {
	for (const theme of ['light', 'dark']) {
		await seedNav(page, { activeView: 'split', theme });
		const trigger = page.getByRole('button', { name: 'Color blindness type Protanopia' });
		await trigger.click();
		const menu = page.getByRole('menu');
		await expect(menu).toBeVisible();
		const triggerBox = await trigger.boundingBox();
		const menuBox = await menu.boundingBox();
		expect(triggerBox).not.toBeNull();
		expect(menuBox).not.toBeNull();
		expect(triggerBox!.width).toBeCloseTo(180, 0);
		expect(triggerBox!.height).toBeCloseTo(46, 0);
		expect(menuBox!.x).toBeCloseTo(triggerBox!.x, 0);
		expect(menuBox!.y - (triggerBox!.y + triggerBox!.height)).toBeCloseTo(10, 0);
	}
});

test('Space opens the selector without generating a palette', async ({ page }) => {
	await seedNav(page, { activeView: 'split' });
	const trigger = page.getByRole('button', { name: 'Color blindness type Protanopia' });
	await trigger.focus();
	await page.keyboard.press('Space');
	await expect(page.getByRole('menu')).toBeVisible();
	const stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.locked).toEqual(BASE_LOCKS);
});

test('normal palette interactions remain available in colorblind mode', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedNav(page, { activeView: 'split' });
	const header = page.getByRole('banner');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'split');
	await page.keyboard.press('2');
	await expect.poll(async () => (await readStored(page)).locked[1]).toBe(true);
	await swatches.nth(1).hover();
	await swatches.nth(1).getByRole('button', { name: 'Edit' }).click();
	const hex = page.getByLabel('Hex value');
	await hex.fill('123456');
	await expect.poll(async () => (await readStored(page)).colours[1]).toBe('123456');
	await page.keyboard.press('Escape');
	await page.locator('h1').click();
	await page.keyboard.press('Space');
	await expect.poll(async () => (await readStored(page)).colours[1]).toBe('123456');

	// Split view deliberately disables Contrast Check entry; Shift+C/digits do nothing there.
	await swatches.nth(1).hover();
	const contrastButton = swatches.nth(1).getByRole('button', { name: 'Check contrast' });
	await expect(contrastButton).toBeDisabled();
	await expect(contrastButton).toHaveAttribute('aria-disabled', 'true');
	await page.keyboard.press('Shift+C');
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	for (let index = 0; index < 3; index += 1) {
		await expect(swatches.nth(index)).toHaveAttribute('data-view', 'split');
	}
	expect((await readStored(page)).locked).toEqual([true, true, true]);
	await header.getByRole('button', { name: 'Back' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'default');
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await page.keyboard.press('2');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
});
