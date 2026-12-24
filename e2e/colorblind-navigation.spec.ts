import { expect, test, type Page } from '@playwright/test';

const key = 'autocolor.state.v2';
const initial = {
	version: 2,
	colours: ['e7eb90', '632b30', '8fd0c0'],
	locked: [true, false, true],
	method: 'AUTO',
	theme: 'light',
	activeView: 'default',
	colorblindType: 'protanopia',
	colorFormat: 'hex',
	tweakActive: false,
	contrastPair: [0, 1],
	tweakDraft: { hue: 0, saturation: 0, brightness: 0, temperature: 0 }
};

async function stored(page: Page) {
	const raw = await page.evaluate((storageKey) => localStorage.getItem(storageKey), key);
	return JSON.parse(raw ?? '{}') as {
		colours: string[];
		locked: boolean[];
		colorblindType: string;
	};
}

test('colorblind selection supports mouse, keyboard, dismissal and persistence without changing the palette', async ({
	page
}) => {
	await page.goto('./');
	await page.evaluate(
		({ storageKey, state }) => {
			localStorage.setItem(storageKey, JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', 'en');
		},
		{ storageKey: key, state: initial }
	);
	await page.reload();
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
	await expect.poll(async () => (await stored(page)).colorblindType).toBe('deuteranopia');
	let snapshot = await stored(page);
	expect(snapshot.colours).toEqual(initial.colours);
	expect(snapshot.locked).toEqual(initial.locked);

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

	await selected.focus();
	await page.keyboard.press('Enter');
	await expect(menu).toBeVisible();
	await page.keyboard.press('End');
	await page.keyboard.press('ArrowUp');
	await expect(options.nth(2)).toBeFocused();
	await page.keyboard.press('Enter');
	await expect(menu).not.toBeVisible();
	await expect(
		header.getByRole('button', { name: 'Color blindness type Tritanopia' })
	).toBeVisible();
	await expect.poll(async () => (await stored(page)).colorblindType).toBe('tritanopia');
	await page.reload();
	await expect(header).toHaveAttribute('data-mode', 'colorblind');
	await expect(
		header.getByRole('button', { name: 'Color blindness type Tritanopia' })
	).toBeVisible();
	await header.getByRole('button', { name: 'Back' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	await header.getByRole('button', { name: 'Color blindness' }).click();
	await expect(
		header.getByRole('button', { name: 'Color blindness type Tritanopia' })
	).toBeVisible();
	snapshot = await stored(page);
	expect(snapshot.colours).toEqual(initial.colours);
	expect(snapshot.locked).toEqual(initial.locked);
});

test('colorblind dropdown follows the audited placement in both themes', async ({ page }) => {
	for (const theme of ['light', 'dark']) {
		await page.goto('./');
		await page.evaluate(
			({ storageKey, state }) => {
				localStorage.setItem(storageKey, JSON.stringify(state));
				localStorage.setItem('PARAGLIDE_LOCALE', 'en');
			},
			{ storageKey: key, state: { ...initial, activeView: 'split', theme } }
		);
		await page.reload();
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
	await page.goto('./');
	await page.evaluate(
		({ storageKey, state }) => {
			localStorage.setItem(storageKey, JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', 'en');
		},
		{ storageKey: key, state: { ...initial, activeView: 'split' } }
	);
	await page.reload();
	const trigger = page.getByRole('button', { name: 'Color blindness type Protanopia' });
	await trigger.focus();
	await page.keyboard.press('Space');
	await expect(page.getByRole('menu')).toBeVisible();
	expect((await stored(page)).colours).toEqual(initial.colours);
	expect((await stored(page)).locked).toEqual(initial.locked);
});

test('normal palette interactions remain available in colorblind mode', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.goto('./');
	await page.evaluate(
		({ storageKey, state }) => {
			localStorage.setItem(storageKey, JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', 'en');
		},
		{ storageKey: key, state: { ...initial, activeView: 'split' } }
	);
	await page.reload();
	const header = page.getByRole('banner');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches.nth(1)).toHaveAttribute('data-view', 'split');
	await page.keyboard.press('2');
	await expect.poll(async () => (await stored(page)).locked[1]).toBe(true);
	await swatches.nth(1).hover();
	await swatches.nth(1).getByRole('button', { name: 'Edit' }).click();
	const hex = page.getByLabel('Hex value');
	await hex.fill('123456');
	await expect.poll(async () => (await stored(page)).colours[1]).toBe('123456');
	await page.keyboard.press('Escape');
	await page.locator('h1').click();
	await page.keyboard.press('Space');
	await expect.poll(async () => (await stored(page)).colours[1]).toBe('123456');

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
	expect((await stored(page)).locked).toEqual([true, true, true]);
	await header.getByRole('button', { name: 'Back' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	await expect(swatches.nth(0)).toHaveAttribute('data-view', 'default');
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await page.keyboard.press('2');
	await expect(header).toHaveAttribute('data-mode', 'contrast');
});
