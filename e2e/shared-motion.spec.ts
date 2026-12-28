import { expect, test } from './helpers/fixtures';
import { seed } from './helpers/state';
import { nextFrame } from './helpers/motion';

function zeroDurations(value: string): boolean {
	return value
		.split(',')
		.map((part) => part.trim())
		.every((part) => part === '0s');
}

test('OS reduced motion disables shared transitions and animations while content stays visible', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seed(page);
	await page.goto('/');
	const cards = page.locator('#palette [role="listitem"]');
	await expect(cards).toHaveCount(5);
	await page.evaluate(() => document.fonts.ready);
	expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
		true
	);

	const card = cards.first();
	const code = card.locator('.material-color-code').first();
	await expect(card).toBeVisible();
	await expect(code).toBeVisible();
	await expect(code).toHaveText('1D2B2A');
	const surface = card.locator('.motion-swatch-surface path');
	const restPath = (await surface.getAttribute('d')) ?? '';
	expect(restPath).not.toBe('');

	await card.hover();
	const actions = card.locator('.material-swatch-actions');
	const controls = card.locator('.material-swatch-controls');
	await expect(actions).toHaveAttribute('data-actions-state', 'open');
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	const cardMotion = await card.evaluate((element) => {
		const actions = element.querySelector<HTMLElement>('.material-swatch-actions')!;
		const controls = element.querySelector<HTMLElement>('.material-swatch-controls')!;
		const button = element.querySelector<HTMLElement>('.material-swatch-button')!;
		const read = (target: HTMLElement) => {
			const style = getComputedStyle(target);
			return {
				animation: style.animationName,
				transition: style.transitionDuration,
				opacity: style.opacity
			};
		};
		return { actions: read(actions), controls: read(controls), button: read(button) };
	});
	expect(cardMotion.actions.animation).toBe('none');
	expect(cardMotion.controls.animation).toBe('none');
	expect(cardMotion.button.animation).toBe('none');
	expect(cardMotion.actions.opacity).toBe('1');
	expect(cardMotion.controls.opacity).toBe('1');
	expect(cardMotion.button.opacity).toBe('1');
	for (const transition of [
		cardMotion.actions.transition,
		cardMotion.controls.transition,
		cardMotion.button.transition
	]) {
		expect(zeroDurations(transition)).toBe(true);
	}
	await expect.poll(async () => (await surface.getAttribute('d')) ?? '').not.toBe(restPath);
	const openPath = await surface.getAttribute('d');
	await nextFrame(page);
	expect(await surface.getAttribute('d')).toBe(openPath);
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

	const methodTrigger = page.getByRole('banner').getByRole('button', { name: /Generate method/ });
	await methodTrigger.click();
	const menu = page.getByRole('menu');
	await expect(menu).toBeVisible();
	const menuMotion = await menu.evaluate((element) => {
		const row = element.querySelector<HTMLElement>('.motion-option-row')!;
		const listStyle = getComputedStyle(element);
		const rowStyle = getComputedStyle(row);
		return {
			listAnimation: listStyle.animationName,
			listTransition: listStyle.transitionDuration,
			rowAnimation: rowStyle.animationName,
			rowOpacity: rowStyle.opacity,
			rowVisible: row.getBoundingClientRect().height > 0
		};
	});
	expect(menuMotion.listAnimation).toBe('none');
	expect(zeroDurations(menuMotion.listTransition)).toBe(true);
	expect(menuMotion.rowAnimation).toBe('none');
	expect(menuMotion.rowOpacity).toBe('1');
	expect(menuMotion.rowVisible).toBe(true);
	await expect(menu.getByRole('menuitemradio').first()).toBeVisible();
	await page.keyboard.press('Escape');
	await expect(menu).not.toBeVisible();

	await page.goto(`${process.env.BASE_PATH ?? ''}/kit`);
	await page.getByRole('button', { name: 'Open dialog', exact: true }).first().click();
	const dialog = page.getByRole('dialog');
	await expect(dialog).toBeVisible();
	await expect(dialog.getByText('Confirm')).toBeVisible();
	const dialogMotion = await page.evaluate(() => {
		const overlay = document.querySelector<HTMLElement>('.motion-dialog-overlay')!;
		const panel = document.querySelector<HTMLElement>('.motion-dialog-panel')!;
		const body = document.querySelector<HTMLElement>('.motion-dialog-body')!;
		const action = document.querySelector<HTMLElement>('.motion-dialog-action')!;
		return [overlay, panel, body, action].map((element) => {
			const style = getComputedStyle(element);
			return {
				animation: style.animationName,
				transition: style.transitionDuration,
				opacity: style.opacity
			};
		});
	});
	for (const part of dialogMotion) {
		expect(part.animation).toBe('none');
		expect(zeroDurations(part.transition)).toBe(true);
		expect(part.opacity).toBe('1');
	}
	await expect(dialog.getByRole('button', { name: 'Discard' })).toBeVisible();
	await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
	await page.keyboard.press('Escape');
	await expect(dialog).toHaveCount(0);
});
