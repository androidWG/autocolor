import { expect, test } from './helpers/fixtures';
import type { Page } from '@playwright/test';
import { clickAway, moveOutside, seed } from './helpers/state';

type Theme = 'light' | 'dark';

const COLOURS = ['8fd0c0', 'c16a48', 'ceb700', '2f6f6a', '1d2b2a'];
const HISTORY: string[][] = [
	['2274a5', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700'],
	['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700']
];
const TWEAK = { hue: 30, saturation: -20, brightness: 10, temperature: 40 };

async function openHeader(page: Page, theme: Theme, overrides: Record<string, unknown> = {}) {
	await seed(page, { theme, colours: COLOURS, ...overrides });
	await page.goto('/');
	await expect(page.getByRole('banner')).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
}

async function undoOnce(page: Page) {
	const undo = page.getByRole('banner').getByRole('button', { name: 'Undo', exact: true });
	await expect(undo).toBeEnabled();
	await undo.click();
	await expect(
		page.getByRole('banner').getByRole('button', { name: 'Redo', exact: true })
	).toBeEnabled();
	await clickAway(page);
	await moveOutside(page);
}

for (const theme of ['light', 'dark'] as const) {
	test(`header default disabled (${theme})`, async ({ page }) => {
		await openHeader(page, theme, { history: [] });
		await moveOutside(page);
		await expect(page.getByRole('banner')).toHaveScreenshot(`header-default-disabled-${theme}.png`);
	});

	test(`header default (${theme})`, async ({ page }) => {
		await openHeader(page, theme, { history: HISTORY });
		await undoOnce(page);
		await expect(page.getByRole('banner')).toHaveScreenshot(`header-default-${theme}.png`);
	});

	test(`header contrast (${theme})`, async ({ page }) => {
		await openHeader(page, theme, {
			activeView: 'contrast',
			contrastPair: [0, 1],
			history: HISTORY
		});
		await undoOnce(page);
		await expect(page.getByRole('banner')).toHaveScreenshot(`header-contrast-${theme}.png`);
	});

	test(`header colorblind (${theme})`, async ({ page }) => {
		await openHeader(page, theme, {
			activeView: 'split',
			colorblindType: 'protanopia',
			history: HISTORY
		});
		await undoOnce(page);
		await expect(page.getByRole('banner')).toHaveScreenshot(`header-colorblind-${theme}.png`);
	});

	test(`header tweak (${theme})`, async ({ page }) => {
		await openHeader(page, theme, {
			tweakActive: true,
			tweakDraft: TWEAK,
			history: HISTORY
		});
		await undoOnce(page);
		await expect(page.getByRole('banner')).toHaveScreenshot(`header-tweak-${theme}.png`);
	});
}
