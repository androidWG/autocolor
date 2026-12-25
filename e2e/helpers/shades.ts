import { expect, type Locator, type Page } from '@playwright/test';
import { moveOutside } from './state';

export function cardAt(page: Page, index: number): Locator {
	return page.locator('#palette [role="listitem"]').nth(index);
}

export async function openShades(page: Page, index: number) {
	const card = cardAt(page, index);
	await moveOutside(page);
	await card.hover();
	await card.getByRole('button', { name: 'Shades' }).click();
	await expect(card).toHaveAttribute('data-view', 'shades');
	await expect(card).toHaveAttribute('data-shades-open', 'true');
	const baseRow = card.locator('[data-shade-row][data-selected="true"]');
	await expect(baseRow).toBeFocused();
	return { card, baseRow };
}

export async function openShadesByKeyboard(page: Page, index: number) {
	const card = cardAt(page, index);
	await moveOutside(page);
	await card.hover();
	const toggle = card.getByRole('button', { name: 'Shades' });
	await toggle.focus();
	await page.keyboard.press('Enter');
	await expect(card).toHaveAttribute('data-view', 'shades');
	await expect(card).toHaveAttribute('data-shades-open', 'true');
	const baseRow = card.locator('[data-shade-row][data-selected="true"]');
	await expect(baseRow).toBeFocused();
	return { card, baseRow };
}

export async function rowBackgrounds(card: Locator): Promise<string[]> {
	return card
		.locator('[data-shade-row]')
		.evaluateAll((rows) => rows.map((row) => getComputedStyle(row).backgroundColor));
}

export function hexFromRowLabel(label: string | null): string {
	const match = /^(?:Use|Close shades — base) ([0-9A-F]{6})\b/.exec(label ?? '');
	if (!match) throw new Error(`Unexpected shade row label: ${label ?? 'null'}`);
	return match[1].toLowerCase();
}

export function rowByHex(card: Locator, hex: string): Locator {
	return card.getByRole('button', {
		name: new RegExp(`^(?:Use|Close shades — base) ${hex.toUpperCase()}\\b`)
	});
}
