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

async function seedState(page: Page, state: Record<string, unknown>) {
	await page.addInitScript(
		({ state, locale }) => {
			localStorage.setItem('autocolor.state.v2', JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', locale);
		},
		{ state, locale: 'en' }
	);
}

async function seed(page: Page, theme: 'light' | 'dark') {
	await seedState(page, { ...DETERMINISTIC_STATE, theme });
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

		test(`colorblind split picker open over ${tone} swatch (${theme})`, async ({ page }) => {
			await seedState(page, {
				...DETERMINISTIC_STATE,
				theme,
				activeView: 'split',
				colorblindType: 'protanopia',
				colours: [swatch, '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
			});
			await page.goto('/');
			const card = page.locator('#palette [role="listitem"]').first();
			await expect(card).toBeVisible();
			await expect(card).toHaveAttribute('data-view', 'split');
			await page.evaluate(() => document.fonts.ready);
			await card.hover({ position: { x: 20, y: 220 } });
			await card.getByRole('button', { name: 'Edit' }).click();
			await expect(card.locator('[data-picker-frame]')).toBeVisible();
			await expect(card).toHaveAttribute('data-picker-open', 'true');
			await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'hidden');
			await expect(card.locator('[data-split-part="simulated"]')).toBeVisible();
			await expect(page.locator('[title]')).toHaveCount(0);
			await page.waitForTimeout(700);
			await expect(page).toHaveScreenshot(`colorblind-split-picker-open-${tone}-${theme}.png`, {
				fullPage: true
			});
		});
	}

	test(`shades resting (${theme})`, async ({ page }) => {
		await seedState(page, {
			...DETERMINISTIC_STATE,
			theme,
			colours: ['2274a5', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await card.hover({ position: { x: 20, y: 220 } });
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
		const baseRow = card.locator('[data-shade-row][data-selected="true"]');
		await expect(baseRow).toBeFocused();
		await page.mouse.move(4, 4);
		await expect(page.locator('[title]')).toHaveCount(0);
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`shades-${theme}.png`, { fullPage: true });
	});

	test(`shades hover light row (${theme})`, async ({ page }) => {
		await seedState(page, {
			...DETERMINISTIC_STATE,
			theme,
			colours: ['2274a5', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await card.hover({ position: { x: 20, y: 220 } });
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		const row = card.locator('[data-shade-row]').nth(2);
		await row.hover();
		await expect(row.locator('.material-color-shade-label')).toHaveCSS('visibility', 'visible');
		await expect(row.locator('.material-color-shade-delta')).toHaveCSS('visibility', 'visible');
		await expect(row.locator('.material-color-shade-dot')).toHaveCSS('visibility', 'hidden');
		await expect(page.locator('[title]')).toHaveCount(0);
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`shades-hover-${theme}.png`, { fullPage: true });
	});

	test(`shades reopened after lighter selection (${theme})`, async ({ page }) => {
		await seedState(page, {
			...DETERMINISTIC_STATE,
			theme,
			colours: ['2274a5', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await card.hover({ position: { x: 20, y: 220 } });
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		await card.locator('[data-shade-row]').filter({ hasText: '2684BA' }).click();
		await expect(card).toHaveAttribute('data-view', 'default');
		await page.mouse.move(4, 4);
		await card.hover({ position: { x: 20, y: 220 } });
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		const baseRow = card.locator('[data-shade-row][data-selected="true"]');
		await expect(baseRow).toHaveAttribute('aria-label', 'Close shades — base 2684BA');
		await expect(baseRow).toBeFocused();
		await page.mouse.move(4, 4);
		await expect(page.locator('[title]')).toHaveCount(0);
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`shades-reopened-${theme}.png`, { fullPage: true });
	});

	test(`contrast pass view (${theme})`, async ({ page }) => {
		await seedState(page, {
			...DETERMINISTIC_STATE,
			theme,
			colours: ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'],
			activeView: 'contrast',
			contrastPair: [0, 1]
		});
		await page.goto('/');
		const cards = page.locator('#palette [role="listitem"]');
		await expect(cards).toHaveCount(5);
		await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast');
		await expect(cards.nth(2)).toHaveAttribute('data-view', 'disabled');
		await expect(page.locator('[title]')).toHaveCount(0);
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`contrast-pass-${theme}.png`, {
			fullPage: true
		});
	});

	test(`contrast fail view (${theme})`, async ({ page }) => {
		await seedState(page, {
			...DETERMINISTIC_STATE,
			theme,
			colours: ['8fd0c0', 'c16a48', 'e7eb90', '632b30', 'ceb700'],
			activeView: 'contrast',
			contrastPair: [0, 1]
		});
		await page.goto('/');
		const cards = page.locator('#palette [role="listitem"]');
		await expect(cards).toHaveCount(5);
		await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast');
		await expect(cards.nth(2)).toHaveAttribute('data-view', 'disabled');
		await expect(page.locator('[title]')).toHaveCount(0);
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`contrast-fail-${theme}.png`, {
			fullPage: true
		});
	});

	test(`contrast drag out (${theme})`, async ({ page }) => {
		await seedState(page, { ...DETERMINISTIC_STATE, theme });
		await page.goto('/');
		const cards = page.locator('#palette [role="listitem"]');
		await expect(cards).toHaveCount(5);
		await page.evaluate(() => document.fonts.ready);
		await page.keyboard.press('Shift+C');
		await page.keyboard.press('1');
		await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');
		await expect(cards.nth(0).locator('.material-contrast-pill')).toBeVisible();
		await page.waitForTimeout(700);
		await expect(page.locator('[title]')).toHaveCount(0);
		await expect(page).toHaveScreenshot(`contrast-drag-out-${theme}.png`, {
			fullPage: true
		});
	});

	test(`contrast drag target hover (${theme})`, async ({ page }) => {
		await seedState(page, { ...DETERMINISTIC_STATE, theme });
		await page.goto('/');
		const cards = page.locator('#palette [role="listitem"]');
		await expect(cards).toHaveCount(5);
		await page.evaluate(() => document.fonts.ready);
		const source = cards.nth(1);
		const target = cards.nth(3);
		await source.hover();
		const trigger = source.getByRole('button', { name: 'Check contrast' });
		await expect(trigger).toBeVisible();
		const actions = source.locator('.material-swatch-actions');
		await expect(actions).toHaveAttribute('data-actions-state', 'open');
		await actions.evaluate(async (element) => {
			await Promise.all(
				element
					.getAnimations({ subtree: true })
					.map((animation) => animation.finished.catch(() => {}))
			);
		});
		const sourceBox = await trigger.boundingBox();
		const targetBox = await target.boundingBox();
		if (!sourceBox || !targetBox) throw new Error('missing drag boxes');
		await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
		await page.mouse.down();
		await page.mouse.move(
			sourceBox.x + sourceBox.width / 2 + 10,
			sourceBox.y + sourceBox.height / 2 + 10,
			{ steps: 5 }
		);
		await expect(source).toHaveAttribute('data-view', 'contrast-drag-out');
		await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
			steps: 15
		});
		await expect(target).toHaveAttribute('data-view', 'contrast-drag-in');
		await page.waitForTimeout(700);
		await expect(page.locator('[title]')).toHaveCount(0);
		await expect(page).toHaveScreenshot(`contrast-drag-in-${theme}.png`, {
			fullPage: true
		});
		await page.mouse.up();
	});

	test(`contrast enter mid transition (${theme})`, async ({ page }) => {
		await seedState(page, {
			...DETERMINISTIC_STATE,
			theme,
			colours: ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700']
		});
		await page.goto('/');
		const cards = page.locator('#palette [role="listitem"]');
		await expect(cards).toHaveCount(5);
		await page.evaluate(() => document.fonts.ready);
		await page.keyboard.press('Shift+C');
		await page.keyboard.press('1');
		await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');
		await page.keyboard.press('2');
		await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast');
		await page.evaluate(() => {
			for (const animation of document.getAnimations()) {
				animation.pause();
				animation.currentTime = 210;
			}
		});
		await page.waitForTimeout(700);
		await expect(page.locator('[title]')).toHaveCount(0);
		await expect(page).toHaveScreenshot(`contrast-enter-mid-${theme}.png`, {
			fullPage: true,
			animations: 'allow'
		});
	});

	test(`disabled swatch (${theme})`, async ({ page }) => {
		await seedState(page, {
			...DETERMINISTIC_STATE,
			theme,
			colours: ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'],
			activeView: 'contrast',
			contrastPair: [0, 1]
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').nth(2);
		await expect(card).toHaveAttribute('data-view', 'disabled');
		await expect(page.locator('[title]')).toHaveCount(0);
		await page.evaluate(() => document.fonts.ready);
		await expect(card).toHaveScreenshot(`swatch-disabled-${theme}.png`);
	});

	for (const filter of ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] as const) {
		test(`colorblind split ${filter} (${theme})`, async ({ page }) => {
			await seedState(page, {
				...DETERMINISTIC_STATE,
				theme,
				activeView: 'split',
				colorblindType: filter
			});
			await page.goto('/');
			const cards = page.locator('#palette [role="listitem"]');
			await expect(cards).toHaveCount(5);
			for (let index = 0; index < 5; index += 1) {
				await expect(cards.nth(index)).toHaveAttribute('data-view', 'split');
			}
			await expect(page.locator('[title]')).toHaveCount(0);
			await page.evaluate(() => document.fonts.ready);
			await expect(page).toHaveScreenshot(`colorblind-split-${filter}-${theme}.png`, {
				fullPage: true
			});
		});
	}

	test(`colorblind split hover (${theme})`, async ({ page }) => {
		await seedState(page, {
			...DETERMINISTIC_STATE,
			theme,
			activeView: 'split',
			colorblindType: 'protanopia'
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await expect(card).toBeVisible();
		await expect(card).toHaveAttribute('data-view', 'split');
		await page.evaluate(() => document.fonts.ready);
		await card.hover({ position: { x: 20, y: 220 } });
		await expect(card).toHaveAttribute('data-split-controls-open', 'true');
		await expect(card.locator('.material-swatch-controls')).toHaveAttribute(
			'data-controls-state',
			'open'
		);
		await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'hidden');
		await expect(card.locator('[data-split-part="simulated"]')).toBeVisible();
		await page.waitForTimeout(700);
		await expect(page).toHaveScreenshot(`colorblind-split-hover-${theme}.png`, {
			fullPage: true
		});
	});

	test(`colorblind split locked resting (${theme})`, async ({ page }) => {
		await seedState(page, {
			...DETERMINISTIC_STATE,
			theme,
			activeView: 'split',
			colorblindType: 'protanopia',
			locked: [true, false, false, false, false]
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await expect(card).toBeVisible();
		await expect(card).toHaveAttribute('data-view', 'split');
		await expect(card.locator('.material-swatch-controls')).toHaveAttribute(
			'data-controls-state',
			'locked-rest'
		);
		await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');
		await expect(card.locator('[data-split-part="simulated"]')).toBeVisible();
		await expect(page.locator('[title]')).toHaveCount(0);
		await page.evaluate(() => document.fonts.ready);
		await page.waitForTimeout(700);
		await expect(page).toHaveScreenshot(`colorblind-split-locked-rest-${theme}.png`, {
			fullPage: true
		});
	});

	test(`tweak preview (${theme})`, async ({ page }) => {
		await seedState(page, {
			...DETERMINISTIC_STATE,
			theme,
			tweakActive: true,
			activeView: 'default',
			locked: [true, false, false, false, false],
			tweakDraft: { hue: 30, saturation: -20, brightness: 10, temperature: 40 }
		});
		await page.goto('/');
		const header = page.getByRole('banner');
		await expect(header).toHaveAttribute('data-mode', 'tweak');
		await expect(page.getByRole('group', { name: 'Palette adjustment' })).toBeVisible();
		const cards = page.locator('#palette [role="listitem"]');
		await expect(cards).toHaveCount(5);
		for (let index = 0; index < 5; index += 1) {
			await expect(cards.nth(index)).toHaveAttribute('data-view', 'split');
		}
		const previews = ['1D2B2A', '637275', 'DAE2D3', 'E0C665', 'A4E800'];
		const originals = ['1D2B2A', '2F6F6A', '8FD0C0', 'C16A48', 'CEB700'];
		for (let index = 0; index < 5; index += 1) {
			await expect(cards.nth(index).locator('[data-split-part] .material-color-code')).toHaveText([
				originals[index],
				previews[index]
			]);
		}
		await expect(cards.nth(0)).toHaveAttribute('data-locked', 'true');
		await expect(cards.nth(0).locator('[data-split-part="preview"] .sr-only')).toHaveText(
			'Preview (locked)'
		);
		await expect(page.getByRole('textbox', { name: 'Edit Hue' })).toHaveValue('+30');
		await expect(page.getByRole('textbox', { name: 'Edit Saturation' })).toHaveValue('-20');
		await expect(page.getByRole('textbox', { name: 'Edit Brightness' })).toHaveValue('+10');
		await expect(page.getByRole('textbox', { name: 'Edit Temperature' })).toHaveValue('+40');
		await expect(page.locator('[title]')).toHaveCount(0);
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`tweak-preview-${theme}.png`, {
			fullPage: true
		});
	});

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
