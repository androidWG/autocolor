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
	await page.getByRole('menuitemradio', { name: 'HSB' }).click();
	await expect(page.getByRole('button', { name: 'Copy HSB' })).toBeVisible();
	await expect(hex).toHaveValue('AABBCC');
	await page.getByRole('button', { name: 'Copy HSB' }).click();
	await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain('HSB(');
	await expect(page.locator('[aria-live="polite"]')).toContainText('HSB(');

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
