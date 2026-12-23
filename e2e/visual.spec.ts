import { expect, test, type Page } from '@playwright/test';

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

async function seed(page: Page, theme: 'light' | 'dark') {
	await page.addInitScript(
		({ state, locale }) => {
			localStorage.setItem('autocolor.state.v2', JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', locale);
		},
		{ state: { ...DETERMINISTIC_STATE, theme }, locale: 'en' }
	);
}

for (const theme of ['light', 'dark'] as const) {
	test(`main palette (${theme})`, async ({ page }) => {
		await seed(page, theme);
		await page.goto('/');
		await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
		await expect(page.locator('[title]')).toHaveCount(0);
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`palette-${theme}.png`, {
			fullPage: true
		});
	});

	for (const [tone, swatch] of [
		['dark', '1d2b2a'],
		['light', '8fd0c0']
	] as const) {
		test(`swatch hover over ${tone} swatch (${theme})`, async ({ page }) => {
			await page.addInitScript(
				({ state, locale }) => {
					localStorage.setItem('autocolor.state.v2', JSON.stringify(state));
					localStorage.setItem('PARAGLIDE_LOCALE', locale);
				},
				{
					state: {
						...DETERMINISTIC_STATE,
						theme,
						colours: [swatch, '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
					},
					locale: 'en'
				}
			);
			await page.goto('/');
			const card = page.locator('#palette [role="listitem"]').first();
			await expect(card).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			await card.hover({ position: { x: 20, y: 220 } });
			await expect(card.locator('button[aria-label="Remove"]')).toBeVisible();
			await page.waitForTimeout(700);
			await expect(page).toHaveScreenshot(`swatch-hover-${tone}-${theme}.png`, {
				fullPage: true
			});
		});

		test(`swatch locked resting over ${tone} swatch (${theme})`, async ({ page }) => {
			await page.addInitScript(
				({ state, locale }) => {
					localStorage.setItem('autocolor.state.v2', JSON.stringify(state));
					localStorage.setItem('PARAGLIDE_LOCALE', locale);
				},
				{
					state: {
						...DETERMINISTIC_STATE,
						theme,
						colours: [swatch, '2f6f6a', '8fd0c0', 'c16a48', 'ceb700'],
						locked: [true, false, false, false, false]
					},
					locale: 'en'
				}
			);
			await page.goto('/');
			const card = page.locator('#palette [role="listitem"]').first();
			await expect(card).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			await expect(card.locator('.material-swatch-controls')).toHaveAttribute(
				'data-controls-state',
				'locked-rest'
			);
			await page.waitForTimeout(700);
			await expect(page).toHaveScreenshot(`swatch-locked-rest-${tone}-${theme}.png`, {
				fullPage: true
			});
		});

		test(`swatch picker open over ${tone} swatch (${theme})`, async ({ page }) => {
			await page.addInitScript(
				({ state, locale }) => {
					localStorage.setItem('autocolor.state.v2', JSON.stringify(state));
					localStorage.setItem('PARAGLIDE_LOCALE', locale);
				},
				{
					state: {
						...DETERMINISTIC_STATE,
						theme,
						colours: [swatch, '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
					},
					locale: 'en'
				}
			);
			await page.goto('/');
			const card = page.locator('#palette [role="listitem"]').first();
			await expect(card).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			await card.hover({ position: { x: 20, y: 220 } });
			await card.locator('button[aria-label="Edit"]').click();
			await expect(card.locator('[data-picker-frame]')).toBeVisible();
			await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
			await page.waitForTimeout(700);
			await expect(page).toHaveScreenshot(`swatch-picker-open-${tone}-${theme}.png`, {
				fullPage: true
			});
		});

		test(`swatch locked hover over ${tone} swatch (${theme})`, async ({ page }) => {
			await page.addInitScript(
				({ state, locale }) => {
					localStorage.setItem('autocolor.state.v2', JSON.stringify(state));
					localStorage.setItem('PARAGLIDE_LOCALE', locale);
				},
				{
					state: {
						...DETERMINISTIC_STATE,
						theme,
						colours: [swatch, '2f6f6a', '8fd0c0', 'c16a48', 'ceb700'],
						locked: [true, false, false, false, false]
					},
					locale: 'en'
				}
			);
			await page.goto('/');
			const card = page.locator('#palette [role="listitem"]').first();
			await expect(card).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			await card.hover();
			await expect(card.locator('.material-swatch-controls')).toHaveAttribute(
				'data-controls-state',
				'open'
			);
			await page.waitForTimeout(700);
			await expect(page).toHaveScreenshot(`swatch-locked-hover-${tone}-${theme}.png`, {
				fullPage: true
			});
		});
	}

	test(`kit primitives (${theme})`, async ({ page }) => {
		await seed(page, theme);
		await page.goto(`${process.env.BASE_PATH ?? ''}/kit`);
		await expect(page.getByRole('heading', { name: /Component kit preview/ })).toBeVisible();
		await expect(page.locator('[title]')).toHaveCount(0);
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`kit-${theme}.png`, {
			fullPage: true
		});
	});

	test(`hovered swatch control shadow (${theme})`, async ({ page }) => {
		await seed(page, theme);
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await card.hover();
		const remove = card.getByRole('button', { name: 'Remove' });
		await remove.hover();
		await expect(remove).not.toHaveCSS('box-shadow', 'none');
		await expect(page.getByRole('tooltip')).toHaveText('Remove');
		await expect(card).toHaveScreenshot(`swatch-remove-hover-${theme}.png`);
	});

	test(`picker format menu (${theme})`, async ({ page }) => {
		await seed(page, theme);
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await card.hover();
		await card.getByRole('button', { name: 'Edit' }).click();
		await card.getByRole('button', { name: 'Colour format Hex' }).click();
		const menu = page.getByRole('menu');
		await expect(menu.getByRole('menuitemradio')).toHaveCount(5);
		await expect(menu).toHaveScreenshot(`picker-format-menu-${theme}.png`);
	});
}
