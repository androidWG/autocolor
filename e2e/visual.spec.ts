import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import { seed } from './helpers/state';
import { hexFromRowLabel } from './helpers/shades';
import { MOTION_TIMINGS, nextFrame, pauseAnimationsAt, settleAnimations } from './helpers/motion';

type Theme = 'light' | 'dark';
type Tone = 'light' | 'dark';

async function seedVisual(page: Page, theme: Theme, overrides = {}) {
	await seed(page, { theme, ...overrides });
}

async function openKit(page: Page, theme: Theme) {
	await seedVisual(page, theme);
	await page.goto(`${process.env.BASE_PATH ?? ''}/kit`);
	await expect(page.getByRole('heading', { name: /Component kit preview/ })).toBeVisible();
	await page.evaluate(() => document.fonts.ready);
}

function kitSection(page: Page, theme: Theme, section: string): Locator {
	return page.locator(`[data-kit-panel="${theme}"][data-kit-section="${section}"]`);
}

function kitOverlay(page: Page, theme: Theme, tone: Tone): Locator {
	return kitSection(page, theme, 'overlay').locator(`[data-kit-overlay="${tone}"]`);
}

async function center(page: Page, locator: Locator): Promise<void> {
	await locator.evaluate((element) =>
		element.scrollIntoView({ block: 'center', inline: 'center' })
	);
	await nextFrame(page);
}

async function forceHoverSelector(page: Page, selector: string): Promise<() => Promise<void>> {
	const client = await page.context().newCDPSession(page);
	await client.send('DOM.enable');
	await client.send('CSS.enable');
	const { root } = await client.send('DOM.getDocument');
	const result = await client.send('DOM.querySelector', {
		nodeId: root.nodeId,
		selector
	});
	if (!result.nodeId) throw new Error(`Missing selector for forced hover: ${selector}`);
	await client.send('CSS.forcePseudoState', {
		nodeId: result.nodeId,
		forcedPseudoClasses: ['hover']
	});
	return async () => {
		await client.detach();
	};
}

async function viewportClip(page: Page, locators: Locator[], padding = 12) {
	const boxes = await Promise.all(
		locators.map((locator) =>
			locator.evaluate((element) => {
				const rect = element.getBoundingClientRect();
				return { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
			})
		)
	);
	const viewport = await page.evaluate(() => ({
		width: window.innerWidth,
		height: window.innerHeight
	}));
	const left = Math.min(...boxes.map((box) => box.x));
	const top = Math.min(...boxes.map((box) => box.y));
	const right = Math.max(...boxes.map((box) => box.x + box.width));
	const bottom = Math.max(...boxes.map((box) => box.y + box.height));
	const x = Math.max(0, Math.floor(left - padding));
	const y = Math.max(0, Math.floor(top - padding));
	const width = Math.min(viewport.width, Math.ceil(right + padding)) - x;
	const height = Math.min(viewport.height, Math.ceil(bottom + padding)) - y;
	return { x, y, width, height };
}

for (const theme of ['light', 'dark'] as const) {
	test(`main palette (${theme})`, async ({ page }) => {
		await seedVisual(page, theme);
		await page.goto('/');
		await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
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
			await seedVisual(page, theme, {
				colours: [swatch, '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
			});
			await page.goto('/');
			const card = page.locator('#palette [role="listitem"]').first();
			await expect(card).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			await card.hover({ position: { x: 20, y: 220 } });
			await expect(card.locator('button[aria-label="Remove"]')).toBeVisible();
			await settleAnimations(card);
			await expect(page).toHaveScreenshot(`swatch-hover-${tone}-${theme}.png`, {
				fullPage: true
			});
		});

		test(`swatch locked resting over ${tone} swatch (${theme})`, async ({ page }) => {
			await seedVisual(page, theme, {
				colours: [swatch, '2f6f6a', '8fd0c0', 'c16a48', 'ceb700'],
				locked: [true, false, false, false, false]
			});
			await page.goto('/');
			const card = page.locator('#palette [role="listitem"]').first();
			await expect(card).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			await expect(card.locator('.material-swatch-controls')).toHaveAttribute(
				'data-controls-state',
				'locked-rest'
			);
			await settleAnimations(card);
			await expect(page).toHaveScreenshot(`swatch-locked-rest-${tone}-${theme}.png`, {
				fullPage: true
			});
		});

		test(`swatch picker open over ${tone} swatch (${theme})`, async ({ page }) => {
			await seedVisual(page, theme, {
				colours: [swatch, '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
			});
			await page.goto('/');
			const card = page.locator('#palette [role="listitem"]').first();
			await expect(card).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			await card.hover({ position: { x: 20, y: 220 } });
			await card.locator('button[aria-label="Edit"]').click();
			await expect(card.locator('[data-picker-frame]')).toBeVisible();
			await expect(card.locator('[data-picker-frame]')).toHaveAttribute(
				'data-picker-state',
				'open'
			);
			await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
			await settleAnimations(card);
			await expect(page).toHaveScreenshot(`swatch-picker-open-${tone}-${theme}.png`, {
				fullPage: true
			});
		});

		test(`swatch locked hover over ${tone} swatch (${theme})`, async ({ page }) => {
			await seedVisual(page, theme, {
				colours: [swatch, '2f6f6a', '8fd0c0', 'c16a48', 'ceb700'],
				locked: [true, false, false, false, false]
			});
			await page.goto('/');
			const card = page.locator('#palette [role="listitem"]').first();
			await expect(card).toBeVisible();
			await page.evaluate(() => document.fonts.ready);
			await card.hover();
			await expect(card.locator('.material-swatch-controls')).toHaveAttribute(
				'data-controls-state',
				'open'
			);
			await settleAnimations(card);
			await expect(page).toHaveScreenshot(`swatch-locked-hover-${tone}-${theme}.png`, {
				fullPage: true
			});
		});

		test(`colorblind split picker open over ${tone} swatch (${theme})`, async ({ page }) => {
			await seedVisual(page, theme, {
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
			await expect(card.locator('[data-picker-frame]')).toHaveAttribute(
				'data-picker-state',
				'open'
			);
			await expect(card).toHaveAttribute('data-picker-open', 'true');
			await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'hidden');
			await expect(card.locator('[data-split-part="simulated"]')).toHaveCSS(
				'visibility',
				'visible'
			);
			await settleAnimations(card);
			await expect(page).toHaveScreenshot(`colorblind-split-picker-open-${tone}-${theme}.png`, {
				fullPage: true
			});
		});
	}

	test(`shades resting (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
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
		await page.evaluate(() => document.fonts.ready);
		await settleAnimations(card);
		await expect(page).toHaveScreenshot(`shades-${theme}.png`, { fullPage: true });
	});

	test(`shades hover light row (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
			colours: ['2274a5', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700']
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await card.hover({ position: { x: 20, y: 220 } });
		await card.getByRole('button', { name: 'Shades' }).click();
		await expect(card).toHaveAttribute('data-view', 'shades');
		const row = card.locator('[data-shade-row]').nth(2);
		await row.hover();
		const rowHex = hexFromRowLabel(await row.getAttribute('aria-label')).toUpperCase();
		await expect(row.getByText(rowHex, { exact: true })).toBeVisible();
		await expect(row.getByText(/^ΔL [+-]\d+\.\d{3}$/)).toBeVisible();
		await expect(row.locator('[aria-hidden="true"]')).toHaveCSS('visibility', 'hidden');
		await page.evaluate(() => document.fonts.ready);
		await settleAnimations(card);
		await expect(page).toHaveScreenshot(`shades-hover-${theme}.png`, { fullPage: true });
	});

	test(`shades reopened after lighter selection (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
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
		await page.evaluate(() => document.fonts.ready);
		await settleAnimations(card);
		await expect(page).toHaveScreenshot(`shades-reopened-${theme}.png`, { fullPage: true });
	});

	test(`contrast pass view (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
			colours: ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'],
			activeView: 'contrast',
			contrastPair: [0, 1]
		});
		await page.goto('/');
		const cards = page.locator('#palette [role="listitem"]');
		await expect(cards).toHaveCount(5);
		await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast');
		await expect(cards.nth(2)).toHaveAttribute('data-view', 'disabled');
		await page.evaluate(() => document.fonts.ready);
		await settleAnimations(page.locator('#palette'));
		await expect(page).toHaveScreenshot(`contrast-pass-${theme}.png`, {
			fullPage: true
		});
	});

	test(`contrast fail view (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
			colours: ['8fd0c0', 'c16a48', 'e7eb90', '632b30', 'ceb700'],
			activeView: 'contrast',
			contrastPair: [0, 1]
		});
		await page.goto('/');
		const cards = page.locator('#palette [role="listitem"]');
		await expect(cards).toHaveCount(5);
		await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast');
		await expect(cards.nth(2)).toHaveAttribute('data-view', 'disabled');
		await page.evaluate(() => document.fonts.ready);
		await settleAnimations(page.locator('#palette'));
		await expect(page).toHaveScreenshot(`contrast-fail-${theme}.png`, {
			fullPage: true
		});
	});

	test(`contrast drag out (${theme})`, async ({ page }) => {
		await seedVisual(page, theme);
		await page.goto('/');
		const cards = page.locator('#palette [role="listitem"]');
		await expect(cards).toHaveCount(5);
		await page.evaluate(() => document.fonts.ready);
		await page.keyboard.press('Shift+C');
		await page.keyboard.press('1');
		await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');
		await expect(cards.nth(0).locator('.material-contrast-pill')).toBeVisible();
		await settleAnimations(cards.nth(0));
		await expect(page).toHaveScreenshot(`contrast-drag-out-${theme}.png`, {
			fullPage: true
		});
	});

	test(`contrast drag target hover (${theme})`, async ({ page }) => {
		await seedVisual(page, theme);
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
		await settleAnimations(actions);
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
		await settleAnimations(target);
		await expect(page).toHaveScreenshot(`contrast-drag-in-${theme}.png`, {
			fullPage: true
		});
		await page.mouse.up();
	});

	test(`contrast enter mid transition (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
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
		await pauseAnimationsAt(page.locator('#palette'), MOTION_TIMINGS.contrastMidTime);
		await nextFrame(page);
		await expect(page).toHaveScreenshot(`contrast-enter-mid-${theme}.png`, {
			fullPage: true,
			animations: 'allow'
		});
	});

	test(`disabled swatch (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
			colours: ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'],
			activeView: 'contrast',
			contrastPair: [0, 1]
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').nth(2);
		await expect(card).toHaveAttribute('data-view', 'disabled');
		await page.evaluate(() => document.fonts.ready);
		await expect(card).toHaveScreenshot(`swatch-disabled-${theme}.png`);
	});

	test(`disabled dark swatch (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
			colours: ['e7eb90', '632b30', '1d2b2a', 'c16a48', 'ceb700'],
			activeView: 'contrast',
			contrastPair: [0, 1]
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').nth(2);
		await expect(card).toHaveAttribute('data-view', 'disabled');
		await page.evaluate(() => document.fonts.ready);
		await expect(card).toHaveScreenshot(`swatch-disabled-dark-${theme}.png`);
	});

	for (const filter of ['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia'] as const) {
		test(`colorblind split ${filter} (${theme})`, async ({ page }) => {
			await seedVisual(page, theme, {
				activeView: 'split',
				colorblindType: filter
			});
			await page.goto('/');
			const cards = page.locator('#palette [role="listitem"]');
			await expect(cards).toHaveCount(5);
			for (let index = 0; index < 5; index += 1) {
				await expect(cards.nth(index)).toHaveAttribute('data-view', 'split');
			}
			await page.evaluate(() => document.fonts.ready);
			await expect(page).toHaveScreenshot(`colorblind-split-${filter}-${theme}.png`, {
				fullPage: true
			});
		});
	}

	test(`colorblind split hover (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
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
		await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');
		await expect(card.locator('[data-split-part="simulated"]')).toHaveCSS('visibility', 'visible');
		await expect(card.getByRole('button', { name: 'Check contrast' })).toHaveCount(0);
		await expect(card.locator('[data-split-part="original"] .material-color-code')).toHaveCSS(
			'background-color',
			'rgba(0, 0, 0, 0)'
		);
		await expect(card.locator('[data-split-part="simulated"] .material-color-code')).toHaveCSS(
			'background-color',
			'rgba(0, 0, 0, 0)'
		);
		await settleAnimations(card);
		await expect(page).toHaveScreenshot(`colorblind-split-hover-${theme}.png`, {
			fullPage: true
		});
	});

	test(`colorblind split code hover (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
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
		await settleAnimations(card);
		const releaseHover = await forceHoverSelector(
			page,
			'#palette [role="listitem"] [data-split-part="original"] .material-color-code'
		);
		try {
			await expect
				.poll(() =>
					card
						.locator('[data-split-part="original"] .material-color-code')
						.evaluate((element) => getComputedStyle(element).backgroundColor)
				)
				.not.toBe('rgba(0, 0, 0, 0)');
			await expect
				.poll(() =>
					card
						.locator('[data-split-part="original"] .material-color-code')
						.evaluate((element) => getComputedStyle(element).boxShadow)
				)
				.not.toBe('none');
			await settleAnimations(card);
			await expect(page).toHaveScreenshot(`colorblind-split-code-hover-${theme}.png`, {
				fullPage: true
			});
		} finally {
			await releaseHover();
		}
	});

	test(`colorblind split locked resting (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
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
		await page.evaluate(() => document.fonts.ready);
		await settleAnimations(card);
		await expect(page).toHaveScreenshot(`colorblind-split-locked-rest-${theme}.png`, {
			fullPage: true
		});
	});

	test(`tweak preview (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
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
		const previews = ['1D2B2A', '5C6869', 'C8CEBF', 'CCB55A', '95D300'];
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
		await page.evaluate(() => document.fonts.ready);
		await settleAnimations(page.locator('#palette'));
		await expect(page).toHaveScreenshot(`tweak-preview-${theme}.png`, {
			fullPage: true
		});
	});

	test(`tweak split hover (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
			tweakActive: true,
			tweakDraft: { hue: 30, saturation: -20, brightness: 10, temperature: 40 }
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
		await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');
		await expect(card.locator('[data-split-part="preview"]')).toHaveCSS('visibility', 'visible');
		await expect(card.getByRole('button', { name: 'Check contrast' })).toHaveCount(0);
		await settleAnimations(card);
		await expect(page).toHaveScreenshot(`tweak-split-hover-${theme}.png`, {
			fullPage: true
		});
	});

	test(`tweak split code hover (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
			tweakActive: true,
			tweakDraft: { hue: 30, saturation: -20, brightness: 10, temperature: 40 }
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await expect(card).toBeVisible();
		await expect(card).toHaveAttribute('data-view', 'split');
		await page.evaluate(() => document.fonts.ready);
		await card.hover({ position: { x: 20, y: 220 } });
		await expect(card).toHaveAttribute('data-split-controls-open', 'true');
		await settleAnimations(card);
		const releaseHover = await forceHoverSelector(
			page,
			'#palette [role="listitem"] [data-split-part="original"] .material-color-code'
		);
		try {
			await expect
				.poll(() =>
					card
						.locator('[data-split-part="original"] .material-color-code')
						.evaluate((element) => getComputedStyle(element).backgroundColor)
				)
				.not.toBe('rgba(0, 0, 0, 0)');
			await expect
				.poll(() =>
					card
						.locator('[data-split-part="original"] .material-color-code')
						.evaluate((element) => getComputedStyle(element).boxShadow)
				)
				.not.toBe('none');
			await settleAnimations(card);
			await expect(page).toHaveScreenshot(`tweak-split-code-hover-${theme}.png`, {
				fullPage: true
			});
		} finally {
			await releaseHover();
		}
	});

	test(`tweak split picker open (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
			tweakActive: true,
			tweakDraft: { hue: 30, saturation: -20, brightness: 10, temperature: 40 }
		});
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await expect(card).toBeVisible();
		await expect(card).toHaveAttribute('data-view', 'split');
		await page.evaluate(() => document.fonts.ready);
		await card.hover({ position: { x: 20, y: 220 } });
		await card.getByRole('button', { name: 'Edit' }).click();
		await expect(card.locator('[data-picker-frame]')).toBeVisible();
		await expect(card.locator('[data-picker-frame]')).toHaveAttribute('data-picker-state', 'open');
		await expect(card).toHaveAttribute('data-picker-open', 'true');
		await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'hidden');
		await expect(card.locator('[data-split-part="preview"]')).toHaveCSS('visibility', 'visible');
		await settleAnimations(card);
		await expect(page).toHaveScreenshot(`tweak-split-picker-open-${theme}.png`, {
			fullPage: true
		});
	});

	test(`tweak discard dialog (${theme})`, async ({ page }) => {
		await seedVisual(page, theme, {
			tweakActive: true,
			tweakDraft: { hue: 30, saturation: -20, brightness: 10, temperature: 40 }
		});
		await page.goto('/');
		const header = page.getByRole('banner');
		await expect(header).toHaveAttribute('data-mode', 'tweak');
		await page.evaluate(() => document.fonts.ready);
		await settleAnimations(page.locator('#palette'));
		await header.getByRole('button', { name: 'Cancel' }).click();
		const dialog = page.getByRole('dialog', { name: 'Confirm' });
		await expect(dialog).toBeVisible();
		await settleAnimations(dialog);
		await expect(page).toHaveScreenshot(`tweak-discard-dialog-${theme}.png`, {
			fullPage: true
		});
	});

	test(`kit primitives (${theme})`, async ({ page }) => {
		await seedVisual(page, theme);
		await page.goto(`${process.env.BASE_PATH ?? ''}/kit`);
		await expect(page.getByRole('heading', { name: /Component kit preview/ })).toBeVisible();
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`kit-${theme}.png`, {
			fullPage: true
		});
	});

	for (const tone of ['dark', 'light'] as const) {
		test(`kit dropdown small hover over ${tone} tone (${theme})`, async ({ page }) => {
			await openKit(page, theme);
			const trigger = kitOverlay(page, theme, tone).locator(
				'button.material-dropdown-small-trigger:not([disabled])'
			);
			await expect(trigger).toBeEnabled();
			await center(page, trigger);
			await trigger.hover();
			await expect(trigger).toHaveCSS('background-color', 'rgba(0, 0, 0, 0.25)');
			await expect(trigger).toHaveCSS('color', 'rgb(245, 245, 245)');
			const clip = await viewportClip(page, [trigger], 24);
			await expect(page).toHaveScreenshot(`kit-dropdown-small-hover-${tone}-${theme}.png`, {
				clip
			});
		});

		test(`kit dropdown small open over ${tone} tone (${theme})`, async ({ page }) => {
			await openKit(page, theme);
			const trigger = kitOverlay(page, theme, tone).locator(
				'button.material-dropdown-small-trigger:not([disabled])'
			);
			await expect(trigger).toBeEnabled();
			await center(page, trigger);
			await trigger.click();
			const menu = page.getByRole('menu');
			await expect(menu).toBeVisible();
			await expect(menu).toHaveAttribute('data-overlay-tone', tone);
			await expect(menu).toHaveAttribute('data-fade-bottom', 'true');
			await expect(menu).toHaveAttribute('data-settled', 'true');
			await page.mouse.move(4, 4);
			await expect(trigger).toHaveAttribute('data-state', 'open');
			await expect(trigger).toHaveCSS('background-color', 'rgba(0, 0, 0, 0.25)');
			await expect(trigger).toHaveCSS('color', 'rgb(245, 245, 245)');
			await expect(menu.getByRole('menuitemradio', { name: 'HEX' })).toHaveAttribute(
				'aria-checked',
				'true'
			);
			await settleAnimations(menu);
			const clip = await viewportClip(page, [trigger, menu], 16);
			await expect(page).toHaveScreenshot(`kit-dropdown-small-open-${tone}-${theme}.png`, {
				clip
			});
		});

		test(`kit tooltip over ${tone} tone (${theme})`, async ({ page }) => {
			await openKit(page, theme);
			const trigger = kitOverlay(page, theme, tone).getByRole('button', {
				name: 'Copy color HEX code'
			});
			await center(page, trigger);
			await trigger.hover();
			const tooltip = page.getByRole('tooltip');
			await expect(tooltip).toBeVisible();
			await expect(tooltip).toHaveText('Copy color HEX code');
			await expect(trigger).not.toHaveAttribute('data-state', 'closed');
			await settleAnimations(tooltip);
			const triggerBox = await trigger.boundingBox();
			const tooltipBox = await tooltip.boundingBox();
			if (!triggerBox || !tooltipBox) throw new Error('missing tooltip boxes');
			expect(tooltipBox.y).toBeGreaterThanOrEqual(triggerBox.y + triggerBox.height);
			const clip = await viewportClip(page, [trigger, tooltip], 12);
			await expect(page).toHaveScreenshot(`kit-tooltip-${tone}-${theme}.png`, { clip });
		});
	}

	for (const variant of ['glass', 'transparent'] as const) {
		test(`kit select ${variant} closed hover (${theme})`, async ({ page }) => {
			await openKit(page, theme);
			const trigger = kitSection(page, theme, 'menu').locator(
				`button.material-trigger[data-variant="${variant}"][aria-label^="Choose generate method"]:not([disabled])`
			);
			await expect(trigger).toBeEnabled();
			await center(page, trigger);
			await trigger.hover();
			const hoverFill =
				variant === 'transparent'
					? 'rgba(0, 0, 0, 0.25)'
					: theme === 'light'
						? 'rgba(255, 255, 255, 0.6)'
						: 'rgba(0, 0, 0, 0.4)';
			await expect(trigger).toHaveCSS('background-color', hoverFill);
			await expect(trigger).toHaveAttribute('data-state', 'closed');
			const clip = await viewportClip(page, [trigger], 24);
			await expect(page).toHaveScreenshot(`kit-select-${variant}-hover-${theme}.png`, { clip });
		});

		test(`kit select ${variant} open (${theme})`, async ({ page }) => {
			await openKit(page, theme);
			const trigger = kitSection(page, theme, 'menu').locator(
				`button.material-trigger[data-variant="${variant}"][aria-label^="Choose generate method"]:not([disabled])`
			);
			await expect(trigger).toBeEnabled();
			await center(page, trigger);
			await trigger.click();
			const menu = page.getByRole('menu');
			await expect(menu).toBeVisible();
			await expect(menu).toHaveAttribute('data-variant', variant);
			await expect(menu).toHaveAttribute('data-settled', 'true');
			await expect(trigger).toHaveAttribute('data-state', 'open');
			const hoverFill =
				variant === 'transparent'
					? 'rgba(0, 0, 0, 0.25)'
					: theme === 'light'
						? 'rgba(255, 255, 255, 0.6)'
						: 'rgba(0, 0, 0, 0.4)';
			await expect(trigger).toHaveCSS('background-color', hoverFill);
			await expect(menu.getByRole('menuitemradio', { name: 'Automatic' })).toHaveAttribute(
				'aria-checked',
				'true'
			);
			const hoveredRow = menu.getByRole('menuitemradio', { name: 'Monochromatic' });
			await hoveredRow.hover();
			await expect.poll(() => hoveredRow.getAttribute('data-highlighted')).not.toBeNull();
			await settleAnimations(menu);
			const clip = await viewportClip(page, [trigger, menu], 16);
			await expect(page).toHaveScreenshot(`kit-select-${variant}-open-${theme}.png`, { clip });
		});
	}

	test(`kit option list overflow (${theme})`, async ({ page }) => {
		await openKit(page, theme);
		const trigger = kitSection(page, theme, 'menu').getByRole('button', {
			name: 'Scrollable menu'
		});
		await center(page, trigger);
		await trigger.click();
		const menu = page.getByRole('menu');
		await expect(menu).toBeVisible();
		await expect(menu).toHaveAttribute('data-overflow', 'true');
		const scroller = menu.locator('.material-option-list-scroller');
		await expect(scroller).toHaveAttribute('data-overflowing', 'true');
		await expect(menu).toHaveAttribute('data-fade-top', 'false');
		await expect(menu).toHaveAttribute('data-fade-bottom', 'true');
		await expect(menu).toHaveAttribute('data-settled', 'true');
		await expect(trigger).toHaveAttribute('data-state', 'open');
		await page.mouse.move(4, 4);
		await settleAnimations(menu);
		const clip = await viewportClip(page, [trigger, menu], 16);
		await expect(page).toHaveScreenshot(`kit-option-list-overflow-${theme}.png`, { clip });
	});

	test(`kit option list overflow scrolled (${theme})`, async ({ page }) => {
		await openKit(page, theme);
		const trigger = kitSection(page, theme, 'menu').getByRole('button', {
			name: 'Scrollable menu'
		});
		await center(page, trigger);
		await trigger.click();
		const menu = page.getByRole('menu');
		await expect(menu).toBeVisible();
		await expect(menu).toHaveAttribute('data-settled', 'true');
		const scroller = menu.locator('.material-option-list-scroller');
		await expect(scroller).toHaveAttribute('data-overflowing', 'true');
		await scroller.evaluate((element) => {
			element.scrollTop = element.scrollHeight;
		});
		await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
		await expect(menu).toHaveAttribute('data-fade-top', 'true');
		await expect(menu).toHaveAttribute('data-fade-bottom', 'false');
		const disabledRow = menu.getByRole('menuitemradio', { name: 'Disabled' });
		await expect(disabledRow).toBeVisible();
		await expect(disabledRow).toHaveAttribute('aria-disabled', 'true');
		await page.mouse.move(4, 4);
		await settleAnimations(menu);
		const clip = await viewportClip(page, [trigger, menu], 16);
		await expect(page).toHaveScreenshot(`kit-option-list-overflow-scrolled-${theme}.png`, { clip });
	});

	test(`kit picker pad focus (${theme})`, async ({ page }) => {
		await openKit(page, theme);
		const picker = kitSection(page, theme, 'picker').locator(
			'[data-kit-picker][data-kit-tone="dark"][data-kit-format="hex"]'
		);
		await center(page, picker);
		const input = picker.getByRole('textbox', { name: 'Hex value' });
		await input.click();
		await expect(input).toBeFocused();
		await page.keyboard.press('Shift+Tab');
		const pad = picker.getByRole('slider', { name: 'Saturation and brightness' });
		await expect(pad).toBeFocused();
		expect(await pad.evaluate((element) => element.matches(':focus-visible'))).toBe(true);
		const outlineColor = theme === 'light' ? 'rgb(75, 83, 243)' : 'rgb(123, 130, 255)';
		await expect(pad).toHaveCSS('outline-style', 'solid');
		await expect(pad).toHaveCSS('outline-width', '2px');
		await expect(pad).toHaveCSS('outline-offset', '2px');
		await expect(pad).toHaveCSS('outline-color', outlineColor);
		const clip = await viewportClip(page, [picker], 12);
		await expect(page).toHaveScreenshot(`kit-picker-pad-focus-${theme}.png`, { clip });
	});

	test(`kit dialog neutral (${theme})`, async ({ page }) => {
		await openKit(page, theme);
		await kitSection(page, theme, 'feedback')
			.getByRole('button', { name: 'Open neutral dialog' })
			.click();
		const dialog = page.getByRole('dialog', { name: 'Confirm' });
		await expect(dialog).toBeVisible();
		await expect(dialog).toHaveAttribute('data-theme', theme);
		const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });
		const confirm = dialog.getByRole('button', { name: 'Confirm', exact: true });
		await expect(cancel).toBeEnabled();
		await expect(confirm).toBeEnabled();
		await expect(confirm).toHaveAttribute('data-tone', 'neutral');
		await settleAnimations(dialog);
		const clip = await viewportClip(page, [dialog], 24);
		await expect(page).toHaveScreenshot(`kit-dialog-neutral-${theme}.png`, { clip });
	});

	test(`kit dialog disabled (${theme})`, async ({ page }) => {
		await openKit(page, theme);
		await kitSection(page, theme, 'feedback')
			.getByRole('button', { name: 'Open dialog with disabled actions' })
			.click();
		const dialog = page.getByRole('dialog', { name: 'Confirm' });
		await expect(dialog).toBeVisible();
		await expect(dialog).toHaveAttribute('data-theme', theme);
		const cancel = dialog.getByRole('button', { name: 'Cancel', exact: true });
		const confirm = dialog.getByRole('button', { name: 'Confirm', exact: true });
		await expect(cancel).toBeDisabled();
		await expect(confirm).toBeDisabled();
		await expect(cancel).toHaveCSS('opacity', '0.4');
		await expect(confirm).toHaveCSS('opacity', '0.4');
		await settleAnimations(dialog);
		const clip = await viewportClip(page, [dialog], 24);
		await expect(page).toHaveScreenshot(`kit-dialog-disabled-${theme}.png`, { clip });
	});

	test(`kit button danger hover (${theme})`, async ({ page }) => {
		await openKit(page, theme);
		const button = kitSection(page, theme, 'controls').locator(
			'button.material-button[data-variant="filled"][data-tone="danger"]:not([disabled])'
		);
		await expect(button).toBeEnabled();
		await center(page, button);
		await button.hover();
		await expect(button).toHaveCSS('background-color', 'rgb(198, 54, 47)');
		await expect(button).toHaveCSS('box-shadow', /rgb/);
		const clip = await viewportClip(page, [button], 24);
		await expect(page).toHaveScreenshot(`kit-button-danger-hover-${theme}.png`, { clip });
	});

	test(`kit button clear danger hover (${theme})`, async ({ page }) => {
		await openKit(page, theme);
		const button = kitSection(page, theme, 'controls').locator(
			'button.material-button[data-variant="clear"][data-tone="danger"]:not([disabled])'
		);
		await expect(button).toBeEnabled();
		await center(page, button);
		await button.hover();
		const hoverFill = theme === 'light' ? 'rgba(255, 255, 255, 0.35)' : 'rgba(198, 54, 47, 0.75)';
		const ink = theme === 'light' ? 'rgb(198, 54, 47)' : 'rgb(245, 245, 245)';
		await expect(button).toHaveCSS('background-color', hoverFill);
		await expect(button).toHaveCSS('color', ink);
		await expect(button).toHaveCSS('box-shadow', /rgb/);
		const clip = await viewportClip(page, [button], 24);
		await expect(page).toHaveScreenshot(`kit-button-danger-clear-hover-${theme}.png`, { clip });
	});

	test(`hovered swatch control shadow (${theme})`, async ({ page }) => {
		await seedVisual(page, theme);
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await card.hover();
		const remove = card.getByRole('button', { name: 'Remove' });
		await remove.hover();
		await expect(remove).not.toHaveCSS('box-shadow', 'none');
		await expect(page.getByRole('tooltip')).toHaveText('Remove');
		await expect(card).toHaveScreenshot(`swatch-remove-hover-${theme}.png`);
	});

	test(`swatch add hover (${theme})`, async ({ page }) => {
		await seedVisual(page, theme);
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await expect(card).toBeVisible();
		await page.evaluate(() => document.fonts.ready);
		await card.hover({ position: { x: 20, y: 220 } });
		const bubble = card.locator('.material-add-bubble');
		await expect(bubble).toHaveAttribute('data-add-state', 'open');
		await expect(
			bubble.getByRole('button', { name: 'Add colour between these two colours' })
		).toBeVisible();
		await settleAnimations(card);
		const clip = await viewportClip(page, [bubble], 12);
		await expect(page).toHaveScreenshot(`swatch-add-hover-${theme}.png`, { clip });
	});

	test(`swatch add tooltip (${theme})`, async ({ page }) => {
		await seedVisual(page, theme);
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await expect(card).toBeVisible();
		await page.evaluate(() => document.fonts.ready);
		await card.hover({ position: { x: 20, y: 220 } });
		const bubble = card.locator('.material-add-bubble');
		const add = card.getByRole('button', { name: 'Add colour between these two colours' });
		await expect(add).toBeVisible();
		await expect(bubble).toHaveAttribute('data-add-state', 'open');
		await settleAnimations(card);
		await add.hover();
		const tooltip = page.getByRole('tooltip');
		await expect(tooltip).toBeVisible();
		await expect(tooltip).toHaveText('Add colour between these two colours');
		await expect(add).toHaveAttribute('aria-describedby', /./);
		await expect(page.locator('[title]')).toHaveCount(0);
		await settleAnimations(tooltip);
		const clip = await viewportClip(page, [bubble, tooltip], 12);
		await expect(page).toHaveScreenshot(`swatch-add-tooltip-${theme}.png`, { clip });
	});

	test(`picker format menu (${theme})`, async ({ page }) => {
		await seedVisual(page, theme);
		await page.goto('/');
		const card = page.locator('#palette [role="listitem"]').first();
		await card.hover();
		await card.getByRole('button', { name: 'Edit' }).click();
		await expect(card.locator('[data-picker-frame]')).toHaveAttribute('data-picker-state', 'open');
		await settleAnimations(card);
		await card.getByRole('button', { name: 'Colour format Hex' }).click();
		const menu = page.getByRole('menu');
		await expect(menu.getByRole('menuitemradio')).toHaveCount(5);
		await expect(menu).toHaveScreenshot(`picker-format-menu-${theme}.png`);
	});
}
