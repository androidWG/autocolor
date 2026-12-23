import { expect, test, type Page } from '@playwright/test';

const STORAGE_KEY = 'autocolor.state.v2';

const DETERMINISTIC_STATE = {
	version: 2,
	colours: ['1d2b2a', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700'],
	locked: [false, false, false, false, false],
	method: 'AUTO',
	theme: 'light',
	activeView: 'default',
	colorblindType: 'protanopia',
	colorFormat: 'hex',
	tweakActive: false,
	tweakDraft: { hue: 0, saturation: 0, brightness: 0, temperature: 0 }
};

async function seed(page: Page, overrides: Record<string, unknown> = {}) {
	await page.addInitScript(
		({ state, locale }) => {
			if (!localStorage.getItem('autocolor.state.v2')) {
				localStorage.setItem('autocolor.state.v2', JSON.stringify(state));
			}
			localStorage.setItem('PARAGLIDE_LOCALE', locale);
		},
		{ state: { ...DETERMINISTIC_STATE, ...overrides }, locale: 'en' }
	);
}

async function readStored(page: Page) {
	const raw: unknown = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
	return typeof raw === 'string'
		? (JSON.parse(raw) as {
				colours?: string[];
				locked?: boolean[];
				colorFormat?: string;
				tweakDraft?: Record<string, number>;
			})
		: {};
}

test('picker opens, edits hex, copies the selected format and persists format-driven sliders', async ({
	page,
	context
}) => {
	await context.grantPermissions(['clipboard-read', 'clipboard-write']);
	await seed(page);
	await page.goto('/');
	const card = page.locator('#palette [role="listitem"]').first();
	await expect(card).toBeVisible();

	await card.hover();
	await card.locator('button[aria-label="Edit"]').click();
	await expect(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toBeVisible();
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	await expect(frame.locator('.material-slider-track')).toHaveCount(0);
	await expect(frame.getByRole('button', { name: 'Close colour picker' })).toHaveCSS(
		'width',
		'46px'
	);

	// Hex stays editable while HSB is the selected copy format.
	const hex = page.getByLabel('Hex value');
	await hex.fill('abc');
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('aabbcc');
	await hex.fill('a1');
	await hex.blur();
	await expect(hex).toHaveValue('AABBCC');

	await page.getByRole('button', { name: 'Colour format Hex' }).click();
	await expect(page.getByRole('menuitemradio')).toHaveCount(5);
	await expect(page.getByRole('menuitemradio', { name: 'Hex' })).toHaveCount(0);
	await expect(page.getByRole('menuitemradio', { checked: true })).toHaveCount(0);
	await page.getByRole('menuitemradio', { name: 'HSB' }).click();
	await expect(page.getByRole('button', { name: 'Copy HSB' })).toBeVisible();
	await expect(hex).toHaveValue('AABBCC');
	await page.getByRole('button', { name: 'Copy HSB' }).click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('HSB(');
	await expect(page.locator('[aria-live="polite"]')).toHaveCount(0);

	await page.getByRole('button', { name: 'Colour format HSB' }).click();
	await page.getByRole('menuitemradio', { name: 'RGB' }).click();
	await page.getByRole('button', { name: 'Copy RGB' }).click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('RGB(');

	// Format changes the sliders shown; RGB exposes Red/Green/Blue and persists.
	await expect(page.getByRole('textbox', { name: 'Edit Red' })).toBeVisible();
	await expect(page.getByRole('textbox', { name: 'Edit Hue' })).toHaveCount(0);
	const red = page.getByRole('textbox', { name: 'Edit Red' });
	await expect(red).toHaveValue('170');
	await red.fill('255');
	await page.keyboard.press('Enter');
	await expect(red).toHaveValue('255');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('ffbbcc');
	const changed = await readStored(page);
	expect(changed.colorFormat).toBe('rgb');

	await page.reload();
	await card.hover();
	await card.locator('button[aria-label="Edit"]').click();
	await expect(page.getByRole('button', { name: 'Colour format RGB' })).toBeVisible();
	await expect(page.getByRole('textbox', { name: 'Edit Red' })).toBeVisible();
	await expect(page.getByRole('textbox', { name: 'Edit Hue' })).toHaveCount(0);

	// Escape closes; shortcuts work again outside the dialog.
	await page.keyboard.press('Escape');
	await expect(card.locator('[data-picker-frame]')).toHaveCount(0);
	await page.locator('body').click({ position: { x: 2, y: 2 } });
	await page.keyboard.press('2');
	await expect.poll(async () => (await readStored(page)).locked?.[1]).toBe(true);
});

test('keyboard picker flow suppresses shortcuts and keeps the picker open on field Escape', async ({
	page
}) => {
	await seed(page, { colours: ['1d2b2a', '2f6f6a', '8fd0c0'], locked: [true, false, false] });
	await page.goto('/');
	const card = page.locator('#palette [role="listitem"]').first();
	await card.hover();
	const edit = card.locator('button[aria-label="Edit"]');
	await edit.focus();
	await page.keyboard.press('Enter');
	const dialog = page.getByRole('dialog', { name: 'Colour picker' });
	await expect(dialog).toBeVisible();
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	const hex = page.getByLabel('Hex value');
	await hex.focus();
	await page.keyboard.type('123');
	await page.keyboard.press('Escape');
	await expect(dialog).toBeVisible();
	await expect(hex).toHaveValue('1D2B2A');
	await expect.poll(async () => (await readStored(page)).locked).toEqual([true, false, false]);
	await page.getByRole('button', { name: 'Close colour picker' }).click();
	await expect(dialog).toHaveCount(0);
	await expect(card.locator('button[aria-label="Edit"]')).toBeFocused();
});

test('kit gallery keeps corner handles and their shadows clear of neighboring cards', async ({
	page
}) => {
	await page.goto(`${process.env.BASE_PATH ?? ''}/kit`);
	await expect(page.getByRole('heading', { name: /Component kit preview/ })).toBeVisible();
	const pickers = page.locator('[data-kit-picker]');
	await expect(pickers).toHaveCount(24);

	const spacing = await page.evaluate(() => {
		const picker = document.querySelector<HTMLElement>('[data-kit-picker]')!;
		const card = picker
			.querySelector<HTMLElement>('.material-picker-card')!
			.getBoundingClientRect();
		const handle = picker.querySelector<HTMLElement>('.material-picker-handle')!;
		const neighbor = picker
			.nextElementSibling!.querySelector<HTMLElement>('.material-picker-card')!
			.getBoundingClientRect();
		return {
			handleSize: handle.getBoundingClientRect().width,
			neighborGap: neighbor.left - card.right
		};
	});
	expect(spacing.handleSize).toBe(16);
	expect(spacing.neighborGap).toBeGreaterThanOrEqual(spacing.handleSize + 16);

	const first = pickers.first();
	const pad = first.locator('.material-picker-pad');
	await pad.scrollIntoViewIfNeeded();
	const box = await pad.boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;
	const corners = [
		{ name: 'top-left', x: box.x + 0.5, y: box.y + 0.5 },
		{ name: 'top-right', x: box.x + box.width - 0.5, y: box.y + 0.5 },
		{ name: 'bottom-left', x: box.x + 0.5, y: box.y + box.height - 0.5 },
		{ name: 'bottom-right', x: box.x + box.width - 0.5, y: box.y + box.height - 0.5 }
	];
	for (const corner of corners) {
		await page.mouse.move(corner.x, corner.y);
		await page.mouse.down();
		await page.mouse.up();
		const clearance = await page.evaluate(() => {
			const picker = document.querySelector<HTMLElement>('[data-kit-picker]')!;
			const handle = picker
				.querySelector<HTMLElement>('.material-picker-handle')!
				.getBoundingClientRect();
			let minClearance = Infinity;
			for (const card of document.querySelectorAll<HTMLElement>('.material-picker-card')) {
				if (picker.contains(card)) continue;
				const rect = card.getBoundingClientRect();
				const dx = Math.max(rect.left - handle.right, handle.left - rect.right, 0);
				const dy = Math.max(rect.top - handle.bottom, handle.top - rect.bottom, 0);
				minClearance = Math.min(minClearance, Math.hypot(dx, dy));
			}
			return minClearance;
		});
		expect(clearance, corner.name).toBeGreaterThanOrEqual(16);
	}
});

test('keeps CMYK channel drafts isolated and preserves CMY at K=100', async ({ page }) => {
	await seed(page, {
		colours: ['ffff00', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
	});
	await page.goto('/');
	const card = page.locator('#palette [role="listitem"]').first();
	await card.hover();
	await card.locator('button[aria-label="Edit"]').click();
	await page.getByRole('button', { name: /Colour format/ }).click();
	await page.getByRole('menuitemradio', { name: 'CMYK' }).click();

	const cyan = page.getByRole('textbox', { name: 'Edit Cyan' });
	const magenta = page.getByRole('textbox', { name: 'Edit Magenta' });
	const yellow = page.getByRole('textbox', { name: 'Edit Yellow' });
	const black = page.getByRole('textbox', { name: 'Edit Black' });
	await expect(cyan).toHaveValue('0');
	await expect(magenta).toHaveValue('0');
	await expect(yellow).toHaveValue('100');
	await expect(black).toHaveValue('0');

	await magenta.fill('60');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('ff6600');
	await expect(cyan).toHaveValue('0');
	await expect(magenta).toHaveValue('60');
	await expect(yellow).toHaveValue('100');
	await expect(black).toHaveValue('0');

	await cyan.fill('60');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('666600');
	await expect(cyan).toHaveValue('60');
	await expect(magenta).toHaveValue('60');
	await expect(yellow).toHaveValue('100');
	await expect(black).toHaveValue('0');

	await black.fill('100');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('000000');
	await expect(cyan).toHaveValue('60');
	await expect(magenta).toHaveValue('60');
	await expect(yellow).toHaveValue('100');
	await expect(black).toHaveValue('100');

	await black.fill('50');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('333300');
	await expect(cyan).toHaveValue('60');
	await expect(magenta).toHaveValue('60');
	await expect(yellow).toHaveValue('100');
	await expect(black).toHaveValue('50');
});

test('retains HSB and HSL channels through black and keeps the hue track fixed', async ({
	page
}) => {
	await seed(page, {
		colours: ['ff8000', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
	});
	await page.goto('/');
	const card = page.locator('#palette [role="listitem"]').first();
	await card.hover();
	await card.locator('button[aria-label="Edit"]').click();
	await page.getByRole('button', { name: /Colour format/ }).click();
	await page.getByRole('menuitemradio', { name: 'HSB' }).click();

	const hue = page.getByRole('textbox', { name: 'Edit Hue' });
	const saturation = page.getByRole('textbox', { name: 'Edit Saturation' });
	const brightness = page.getByRole('textbox', { name: 'Edit Brightness' });
	await expect(hue).toHaveValue('30');
	await expect(saturation).toHaveValue('100');
	await expect(brightness).toHaveValue('100');

	await brightness.fill('0');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('000000');
	await expect(hue).toHaveValue('30');
	await expect(saturation).toHaveValue('100');
	await expect(brightness).toHaveValue('0');
	const hueStops = await card
		.locator('.material-slider-track')
		.first()
		.evaluate((track) => track.style.getPropertyValue('--slider-stops'));
	expect(hueStops.split(',')).toHaveLength(13);
	expect(hueStops).toContain('#ff0000');
	expect(hueStops).toContain('#00ff00');
	expect(hueStops).toContain('#0000ff');

	await brightness.fill('100');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('ff8000');
	await expect(hue).toHaveValue('30');
	await expect(saturation).toHaveValue('100');

	await page.getByRole('button', { name: /Colour format/ }).click();
	await page.getByRole('menuitemradio', { name: 'HSL' }).click();
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('ff8000');
	const hslHue = page.getByRole('textbox', { name: 'Edit Hue' });
	const hslSaturation = page.getByRole('textbox', { name: 'Edit Saturation' });
	const lightness = page.getByRole('textbox', { name: 'Edit Lightness' });
	await expect(hslHue).toHaveValue('30');
	await expect(hslSaturation).toHaveValue('100');
	await expect(lightness).toHaveValue('50');

	await lightness.fill('0');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('000000');
	await expect(hslHue).toHaveValue('30');
	await expect(hslSaturation).toHaveValue('100');
	await expect(lightness).toHaveValue('0');

	await lightness.fill('50');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('ff8000');
	await expect(hslHue).toHaveValue('30');
	await expect(hslSaturation).toHaveValue('100');
});

test('updates live hex and numeric inputs and refreshes them after focus leaves', async ({
	page
}) => {
	await seed(page, { colours: ['1d2b2a', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700'] });
	await page.goto('/');
	const card = page.locator('#palette [role="listitem"]').first();
	await card.hover();
	await card.locator('button[aria-label="Edit"]').click();
	const handle = card.locator('.material-picker-handle');
	await expect(handle).toHaveCSS('background-color', 'rgb(29, 43, 42)');

	const hex = page.getByLabel('Hex value');
	await hex.click();
	await hex.fill('2274a5');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('2274a5');
	await expect(hex).toBeFocused();
	await expect(handle).toHaveCSS('background-color', 'rgb(34, 116, 165)');

	await hex.fill('12');
	await card.locator('.material-picker-pad').click({ position: { x: 100, y: 65 } });
	await expect.poll(async () => (await readStored(page)).colours?.[0]).not.toBe('2274a5');
	const afterPad = (await readStored(page)).colours?.[0] ?? '';
	await expect(hex).toHaveValue(afterPad.toUpperCase());
	await expect(handle).toHaveCSS(
		'background-color',
		`rgb(${parseInt(afterPad.slice(0, 2), 16)}, ${parseInt(afterPad.slice(2, 4), 16)}, ${parseInt(afterPad.slice(4, 6), 16)})`
	);

	await page.getByRole('button', { name: /Colour format/ }).click();
	await page.getByRole('menuitemradio', { name: 'HSL' }).click();
	const lightness = page.getByRole('textbox', { name: 'Edit Lightness' });
	await lightness.click();
	await lightness.fill('50');
	await expect(lightness).toBeFocused();
	const afterLightness = (await readStored(page)).colours?.[0] ?? '';
	expect(afterLightness).not.toBe(afterPad);
	await expect(hex).toHaveValue(afterLightness.toUpperCase());

	const lightnessSlider = page.getByRole('slider', { name: 'Lightness' });
	await lightnessSlider.click();
	await expect(lightnessSlider).toBeFocused();
	await page.keyboard.press('ArrowRight');
	const afterSlider = (await readStored(page)).colours?.[0] ?? '';
	expect(afterSlider).not.toBe(afterLightness);
	await expect(lightness).toHaveValue('51');
	await expect(hex).toHaveValue(afterSlider.toUpperCase());

	const pad = card.locator('.material-picker-pad');
	const box = await pad.boundingBox();
	expect(box).not.toBeNull();
	if (!box) return;
	await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
	for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+ArrowLeft');
	for (let i = 0; i < 5; i++) await page.keyboard.press('Shift+ArrowUp');
	await expect.poll(async () => (await readStored(page)).colours?.[0]).toBe('ffffff');
	await expect(hex).toHaveValue('FFFFFF');
	await expect(lightness).toHaveValue('100');
	await expect(handle).toHaveCSS('background-color', 'rgb(255, 255, 255)');
});

test('Tweak sliders commit editable values, clamp and revert invalid input', async ({ page }) => {
	await seed(page);
	await page.goto('/');
	await page.getByRole('button', { name: 'Tweak palette' }).click();
	const hue = page.getByRole('textbox', { name: 'Edit Hue' });
	await expect(hue).toBeVisible();
	await hue.fill('-200');
	await hue.press('Enter');
	await expect(hue).toHaveValue('-180');
	await expect.poll(async () => (await readStored(page)).tweakDraft?.hue).toBe(-180);
	await hue.fill('12.5');
	await expect(hue).toHaveValue('');
	await hue.blur();
	await expect(hue).toHaveValue('-180');
	await hue.fill('30');
	await hue.blur();
	await expect.poll(async () => (await readStored(page)).tweakDraft?.hue).toBe(30);
});
