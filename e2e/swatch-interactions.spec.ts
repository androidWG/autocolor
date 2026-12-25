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
	tweakActive: false,
	tweakDraft: { hue: 0, saturation: 0, brightness: 0, temperature: 0 }
};

async function seed(page: Page, overrides: Record<string, unknown> = {}) {
	await page.addInitScript(
		({ state, locale }) => {
			localStorage.setItem('autocolor.state.v2', JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', locale);
		},
		{ state: { ...DETERMINISTIC_STATE, ...overrides }, locale: 'en' }
	);
}

async function readStored(page: Page) {
	const raw: unknown = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
	return typeof raw === 'string'
		? (JSON.parse(raw) as { colours?: string[]; locked?: boolean[] })
		: {};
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
	await expect(first).not.toHaveAttribute('data-shades-open', /.*/);
	await expect(first).toHaveAttribute('data-view', 'default');
	await expect(first.locator('[data-shades-view]')).toHaveCount(0);
	await expect(first.locator('.material-swatch-controls')).toHaveCount(1);
	await first.hover();
	await expect(controls).toHaveAttribute('data-controls-state', 'open');

	// Lock while active keeps the full stack open with the closed-lock glyph.
	await first.locator('button[aria-label="Lock"]').click();
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(true);
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect.poll(async () => (await controls.boundingBox())?.height ?? 0).toBeCloseTo(212, 0);
	await expect(first.locator('button[aria-label="Unlock"]')).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	// Leaving shows the resting 44x44 circle; re-hover shows the full stack.
	await page.locator('body').click({ position: { x: 2, y: 2 } });
	await page.mouse.move(2, 2);
	await expect(controls).toHaveAttribute('data-controls-state', 'locked-rest');
	await expect.poll(async () => (await controls.boundingBox())?.width ?? 0).toBeCloseTo(44, 0);
	await first.hover();
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect(first.locator('button[aria-label="Unlock"]')).toHaveAttribute(
		'aria-pressed',
		'true'
	);

	// Unlock while active keeps the 212px stack open.
	await first.locator('button[aria-label="Unlock"]').click();
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(false);
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect.poll(async () => (await controls.boundingBox())?.height ?? 0).toBeCloseTo(212, 0);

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
	await page.mouse.move(2, 2);
	const before = await readStored(page);
	const firstColour = before.colours?.[0];
	await swatches.nth(0).hover();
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

test('keyboard-only flow for reorder, lock, picker and shortcuts', async ({ page }) => {
	await seed(page, { colours: ['1d2b2a', '2f6f6a', '8fd0c0'], locked: [true, false, false] });
	await page.goto('/');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(3);

	// Locked card is focusable: Tab to the lock button and unlock with Enter.
	await swatches.nth(0).hover();
	const unlock = swatches.nth(0).locator('button[aria-label="Unlock"]');
	await unlock.focus();
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(false);

	// Reorder with ArrowRight on the focused grip; the lock moves with the colour.
	await page.mouse.move(2, 2);
	await swatches.nth(0).hover();
	const grip = swatches.nth(0).locator('[aria-label="Drag"]');
	await expect(grip).toHaveAttribute('role', 'button');
	await expect(grip).toHaveAttribute('aria-keyshortcuts', 'ArrowLeft ArrowRight');
	await grip.focus();
	await page.keyboard.press('ArrowRight');
	await expect.poll(async () => (await readStored(page)).colours?.[1]).toBe('1d2b2a');
	const reordered = await readStored(page);
	expect(reordered.locked?.[1]).toBe(false);

	// Focus the lock button and lock with Space? Space regenerates globally unless in a control;
	// the lock button is a button, so Space activates the button, not the global shortcut.
	const firstCard = swatches.nth(0);
	await firstCard.hover();
	await firstCard.locator('button[aria-label="Lock"]').focus();
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).locked?.[0]).toBe(true);

	// Edit/picker open via keyboard, Escape closes, and typing does not trigger shortcuts.
	await page.locator('body').click({ position: { x: 2, y: 2 } });
	await page.mouse.move(2, 2);
	await firstCard.hover();
	await firstCard.locator('button[aria-label="Edit"]').focus();
	await page.keyboard.press('Enter');
	const dialog = page.getByRole('dialog', { name: 'Colour picker' });
	await expect(dialog).toBeVisible();
	const hexInput = page.getByLabel('Hex value');
	await hexInput.focus();
	await page.keyboard.type('123456');
	const lockedBefore = await readStored(page);
	expect(lockedBefore.locked).toEqual([true, false, false]);
	// Escape in the hex field reverts the draft first; the next Escape closes the picker.
	await page.keyboard.press('Escape');
	await expect(dialog).toBeVisible();
	await expect(hexInput).toHaveValue('2F6F6A');
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);

	// Global shortcuts still work outside inputs.
	await page.locator('body').click({ position: { x: 2, y: 2 } });
	await page.keyboard.press('2');
	await expect.poll(async () => (await readStored(page)).locked?.[1]).toBe(true);
	await page.keyboard.press('u');
	await expect.poll(async () => (await readStored(page)).locked).toEqual([false, false, false]);
});
