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
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`palette-${theme}.png`, {
			fullPage: true
		});
	});

	test(`kit primitives (${theme})`, async ({ page }) => {
		await seed(page, theme);
		await page.goto('/kit');
		await expect(page.getByRole('heading', { name: /Component kit preview/ })).toBeVisible();
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`kit-${theme}.png`, {
			fullPage: true,
			mask: [page.locator('header')]
		});
	});
}
