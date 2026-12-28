import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { colorblindSplitPalette } from '#lib/palette/colorblind';
import { contrastViewFor } from '#lib/palette/contrast';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import {
	actionsOf,
	cardOf,
	contrastHintOf,
	controlsOf,
	hasTooltipText,
	pathOf,
	selectedShadeRowOf,
	shadesToggleOf
} from './helpers/swatch';
import '../src/routes/layout.css';

describe('SwatchCard view precedence', () => {
	it('renders Figma Disabled read-only with dimmed swatch fill, full-opacity info, and no interactive children', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5', disabled: true });
		const card = cardOf(screen.container);
		expect(card.dataset.view).toBe('disabled');
		expect(card.getAttribute('aria-disabled')).toBe('true');
		expect(getComputedStyle(card).opacity).toBe('1');

		const surface = card.querySelector<SVGElement>('svg[viewBox]')!;
		expect(getComputedStyle(surface).opacity).toBe('0.4');
		const code = card.querySelector<HTMLElement>('.material-color-code')!;
		expect(code.textContent?.trim()).toBe('2274A5');
		expect(getComputedStyle(code).color).toBe('rgb(245, 245, 245)');
		expect(getComputedStyle(code).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
		expect(card.textContent).toContain('Cloisonné');
		expect(
			card.querySelectorAll('button, input, a, [role="button"], [tabindex], [draggable="true"]')
		).toHaveLength(0);
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('[data-picker-frame]')).toBeNull();

		const restPath = pathOf(card);
		await page.elementLocator(card).hover();
		expect(pathOf(card)).toBe(restPath);
		expect(card.querySelectorAll('button')).toHaveLength(0);
	});

	it('lets Disabled take precedence over a provided contrast model', async () => {
		const model = contrastViewFor(0, ['2274a5', 'e7eb90'], [0, 1])!;
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			disabled: true,
			contrast: model
		});
		const card = cardOf(screen.container);
		expect(card.dataset.view).toBe('disabled');
		expect(card.getAttribute('aria-disabled')).toBe('true');
		expect(card.textContent).not.toContain('Contrast ratio');
		expect(card.querySelector('[role="group"][aria-label="Contrast check results"]')).toBeNull();
		expect(card.querySelector('button')).toBeNull();
	});

	it('renders the Contrast Check view while suppressing hover chrome, actions, add, picker, and drag paths', async () => {
		const onCopyHex = vi.fn();
		const model = contrastViewFor(0, ['e7eb90', '632b30'], [0, 1])!;
		const screen = await render(SwatchCardHarness, {
			hex: 'e7eb90',
			locked: false,
			contrast: model,
			onCopyHex
		});
		const card = cardOf(screen.container);
		expect(card.dataset.view).toBe('contrast');
		expect(card.getAttribute('aria-disabled')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('[aria-label="Drag"]')).toBeNull();
		expect(card.querySelector('[aria-label="Check contrast"]')).toBeNull();
		expect(
			card.querySelector('button[aria-label="Add colour between these two colours"]')
		).toBeNull();
		expect(card.querySelector('[data-picker-frame]')).toBeNull();

		const buttons = card.querySelectorAll<HTMLButtonElement>('button');
		expect(buttons).toHaveLength(1);
		expect(buttons[0].getAttribute('aria-label')).toBe('Copy #e7eb90');
		expect(card.querySelector('[data-view="contrast"]')).toBeNull();
		expect(
			card.querySelector('[role="group"][aria-label="Contrast check results"]')
		).not.toBeNull();
		expect(
			card.querySelector(
				'[role="group"][aria-label="Large text preview: AA Pass, AAA Pass. Contrast ratio 8.69:1."]'
			)
		).not.toBeNull();

		const restPath = pathOf(card);
		await page.elementLocator(card).hover();
		expect(pathOf(card)).toBe(restPath);
		expect(card.querySelector('.material-swatch-controls')).toBeNull();

		buttons[0].click();
		expect(onCopyHex).toHaveBeenCalledWith('#e7eb90');
	});

	it('keeps the Contrast Check view static for locked swatches and closes local states on entry', async () => {
		const model = contrastViewFor(0, ['e7eb90', '632b30'], [0, 1])!;
		const screen = await render(SwatchCardHarness, { hex: 'e7eb90', locked: true });
		const card = cardOf(screen.container);
		const restPath = pathOf(card);
		await page.elementLocator(card).hover();
		shadesToggleOf(card).click();
		await expect.poll(() => card.dataset.shadesOpen).toBe('true');

		await screen.rerender({ hex: 'e7eb90', locked: true, contrast: model });
		await expect.poll(() => card.dataset.view).toBe('contrast');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(card.dataset.pickerOpen).toBeUndefined();
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('button[aria-label="Unlock"]')).toBeNull();
		expect(card.querySelector('[data-glyph="closed"]')).toBeNull();
		await page.elementLocator(card).hover();
		expect(pathOf(card)).toBe(restPath);

		await screen.rerender({ hex: 'e7eb90', locked: true, contrast: null });
		await expect.poll(() => card.dataset.view).toBe('default');
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Edit' }).click();
		await expect.element(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
		expect(card.dataset.pickerOpen).toBe('true');

		await screen.rerender({ hex: 'e7eb90', locked: true, contrast: model });
		await expect.poll(() => card.dataset.view).toBe('contrast');
		expect(card.dataset.pickerOpen).toBeUndefined();
		await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
	});

	it('closes Shades when entering split mode and returns to split after exiting Shades opened from split', async () => {
		const splitModel = colorblindSplitPalette(['2274a5', 'e7eb90'], 'protanopia')[0];
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		shadesToggleOf(card).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		expect(card.querySelector('[data-shades-view]')).not.toBeNull();

		await screen.rerender({ hex: '2274a5', split: splitModel });
		await expect.poll(() => card.dataset.view).toBe('split');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).not.toBeNull();
		expect(card.querySelector('[data-split-part="original"]')).not.toBeNull();

		await page.elementLocator(card).hover();
		await expect.poll(() => controlsOf(card).dataset.controlsState).toBe('open');
		const splitToggle = shadesToggleOf(card);
		await page.elementLocator(splitToggle).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		expect(card.dataset.shadesOpen).toBe('true');
		expect(card.querySelector('[data-shades-view]')).not.toBeNull();
		expect(card.querySelector('[data-split-part]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		const actions = actionsOf(card);
		expect(actions.inert).toBe(true);
		expect(actions.dataset.actionsState).toBe('closed');

		const baseRow = selectedShadeRowOf(card);
		await page.elementLocator(baseRow).click();
		await expect.poll(() => card.dataset.view).toBe('split');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('[data-split-part="original"]')).not.toBeNull();
		const returnedToggle = shadesToggleOf(card);
		expect(returnedToggle.getAttribute('data-state')).toBe('closed');
		expect(document.activeElement).not.toBe(returnedToggle);
		expect(hasTooltipText('Shades')).toBe(false);
	});

	it('closes Shades on Disabled entry without stealing focus', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		shadesToggleOf(card).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		await screen.rerender({ hex: '2274a5', disabled: true });
		await expect.poll(() => card.dataset.view).toBe('disabled');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('button')).toBeNull();
	});

	it('shows a contrast hint only on interactive default and drag-target cards', async () => {
		const model = contrastViewFor(0, ['2274a5', 'e7eb90'], [0, 1])!;
		const splitModel = colorblindSplitPalette(['2274a5', 'e7eb90'], 'protanopia')[0];
		const screen = await render(SwatchCardHarness, { hex: '2274a5', contrastHint: '3' });
		const card = cardOf(screen.container);
		await expect.poll(() => contrastHintOf(card)?.textContent?.trim()).toBe('3');
		const hint = contrastHintOf(card)!;
		const style = getComputedStyle(hint);
		const cardRect = card.getBoundingClientRect();
		const hintRect = hint.getBoundingClientRect();
		const code = card.querySelector<HTMLElement>('.material-color-code')!;
		const codeRect = code.getBoundingClientRect();
		expect(style.position).toBe('absolute');
		expect(style.pointerEvents).toBe('none');
		expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
		expect(hint.getAttribute('aria-hidden')).toBe('true');
		expect(hintRect.width).toBe(44);
		expect(hintRect.height).toBe(44);
		expect(hintRect.left + hintRect.width / 2).toBeCloseTo(cardRect.left + cardRect.width / 2, 0);
		expect(codeRect.top - hintRect.bottom).toBeCloseTo(12, 0);

		await screen.rerender({ hex: '2274a5', contrastHint: '3', disabled: true });
		await expect.poll(() => card.dataset.view).toBe('disabled');
		expect(contrastHintOf(card)).toBeNull();

		await screen.rerender({
			hex: '2274a5',
			contrastHint: '3',
			disabled: false,
			contrast: model
		});
		await expect.poll(() => card.dataset.view).toBe('contrast');
		expect(contrastHintOf(card)).toBeNull();

		await screen.rerender({
			hex: '2274a5',
			contrastHint: '3',
			contrast: null,
			split: splitModel
		});
		await expect.poll(() => card.dataset.view).toBe('split');
		expect(contrastHintOf(card)).toBeNull();

		await screen.rerender({
			hex: '2274a5',
			contrastHint: '3',
			split: null,
			contrastDrag: 'out'
		});
		await expect.poll(() => card.dataset.view).toBe('contrast-drag-out');
		expect(contrastHintOf(card)).toBeNull();

		await screen.rerender({ hex: '2274a5', contrastHint: '3', contrastDrag: 'in' });
		await expect.poll(() => card.dataset.view).toBe('contrast-drag-in');
		expect(contrastHintOf(card)?.textContent?.trim()).toBe('3');
	});

	it('keeps the 44px contrast hint centered above the code without clipping on short cards', async () => {
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			contrastHint: '9',
			height: '300px'
		});
		const card = cardOf(screen.container);
		await expect.poll(() => contrastHintOf(card)?.textContent?.trim()).toBe('9');
		const hint = contrastHintOf(card)!;
		const cardRect = card.getBoundingClientRect();
		const hintRect = hint.getBoundingClientRect();
		const codeRect = card
			.querySelector<HTMLElement>('.material-color-code')!
			.getBoundingClientRect();
		expect(hintRect.width).toBe(44);
		expect(hintRect.height).toBe(44);
		expect(hintRect.left).toBeGreaterThanOrEqual(cardRect.left);
		expect(hintRect.right).toBeLessThanOrEqual(cardRect.right);
		expect(hintRect.top).toBeGreaterThanOrEqual(cardRect.top);
		expect(hintRect.bottom).toBeLessThanOrEqual(cardRect.bottom);
		expect(codeRect.top - hintRect.bottom).toBeCloseTo(12, 0);
	});
});
