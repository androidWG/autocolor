import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { formatPickerColor } from '#lib/color/color';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import { actionsOf, cardOf, controlsOf, dragHandleOf, pathOf } from './helpers/swatch';
import '../src/routes/layout.css';

describe('SwatchCard picker', () => {
	it('keeps the hex chip and picker copy paths working', async () => {
		const onCopyHex = vi.fn();
		const onCopyText = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onCopyHex, onCopyText });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Copy #2274a5' }).click();
		expect(onCopyHex).toHaveBeenCalledWith('#2274a5');
		await screen.getByRole('button', { name: 'Edit' }).click();
		const dialog = page.getByRole('dialog');
		await expect.element(dialog).toBeVisible();
		await screen.getByRole('button', { name: 'Copy Hex' }).click();
		expect(onCopyText).toHaveBeenCalledWith(formatPickerColor('2274a5', 'hex'));
	});

	it('hides the add-swatch bubble while the picker is open and restores it on close', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		const addButton = () =>
			card.querySelector<HTMLElement>('button[aria-label="Add colour between these two colours"]');
		expect(addButton()).not.toBeNull();
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Edit' }).click();
		await expect.element(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
		expect(addButton()).toBeNull();
		await screen.getByRole('button', { name: 'Close colour picker' }).click();
		await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
		expect(addButton()).not.toBeNull();
	});

	it('opens the picker as an in-flow flex frame above Information with a 46px close button and hides hover Controls', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const edit = screen.getByRole('button', { name: 'Edit' });
		expect(edit.element().getAttribute('aria-expanded')).toBe('false');
		const frameId = edit.element().getAttribute('aria-controls');
		await edit.click();
		const dialog = page.getByRole('dialog', { name: 'Colour picker' });
		await expect.element(dialog).toBeVisible();
		const frame = card.querySelector<HTMLElement>('[data-picker-frame]')!;
		expect(frameId).toBe(frame.id);
		expect(
			card.querySelector<HTMLElement>('.material-swatch-controls')!.dataset.controlsPickerState
		).toBe('out');
		await expect
			.poll(() => card.querySelector('.material-swatch-controls'), { timeout: 3000 })
			.toBeNull();
		const close = screen.getByRole('button', { name: 'Close colour picker' });
		await expect
			.poll(
				() =>
					frame.dataset.pickerState === 'open' &&
					Boolean(frame.querySelector('.material-picker-close-wrap')) &&
					frame.getAnimations({ subtree: true }).length === 0,
				{ timeout: 3000 }
			)
			.toBe(true);
		expect(getComputedStyle(frame).position).toBe('static');
		const frameBox = frame.getBoundingClientRect();
		const picker = frame.querySelector<HTMLElement>('.material-picker-card')!;
		const pickerBox = picker.getBoundingClientRect();
		const closeBox = close.element().getBoundingClientRect();
		const chip = card.querySelector<HTMLElement>('button[aria-label="Copy #2274a5"]')!;
		const chipBox = chip.getBoundingClientRect();
		expect(Math.round(closeBox.width)).toBe(46);
		expect(Math.round(closeBox.height)).toBe(46);
		expect(closeBox.top).toBeGreaterThanOrEqual(pickerBox.bottom);
		expect(chipBox.top).toBeGreaterThanOrEqual(closeBox.bottom);
		expect(Math.round(closeBox.left + closeBox.width / 2)).toBe(
			Math.round(frameBox.left + frameBox.width / 2)
		);
		await close.click();
		await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).not.toBeNull();
		await page.elementLocator(card).hover();
		const reopened = screen.getByRole('button', { name: 'Edit' });
		expect(reopened.element().getAttribute('aria-expanded')).toBe('false');
		expect(document.activeElement).toBe(reopened.element());
		await reopened.click();
		await expect.element(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
	});

	it('decouples the locked picker notch from pointer focus while retaining keyboard access', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5', locked: true });
		const card = cardOf(screen.container);
		const actions = actionsOf(card);
		const restPath = pathOf(card);
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Edit' }).click();
		const input = screen.getByLabelText('Hex value');
		await input.click();
		expect(document.activeElement).toBe(input.element());
		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		await expect.poll(() => pathOf(card)).toBe(restPath);
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('0');
		expect(document.activeElement).toBe(input.element());
		await expect.element(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => pathOf(card)).not.toBe(restPath);
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('1');
		await page.elementLocator(card).hover();
		await expect
			.poll(() => card.querySelector('.material-swatch-controls'), { timeout: 3000 })
			.toBeNull();
		await screen.getByRole('button', { name: 'Close colour picker' }).click();
		await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
		await expect.poll(() => controlsOf(card).dataset.controlsState).toBe('open');
		await screen.getByRole('button', { name: 'Edit' }).click();
		await expect.element(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
	});

	it('edits hex, pad and slider values and switches format-driven sliders through callbacks', async () => {
		const onHexChange = vi.fn();
		const onFormatChange = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			onHexChange,
			onFormatChange
		});
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Edit' }).click();
		const hexField = screen.getByLabelText('Hex value');
		await hexField.click();
		await hexField.fill('abc');
		await userEvent.keyboard('{Enter}');
		expect(onHexChange).toHaveBeenLastCalledWith('aabbcc');
		await userEvent.keyboard('{Escape}');
		await expect.element(page.getByRole('dialog')).toBeVisible();
		const picker = card.querySelector<HTMLElement>('.material-picker-card')!;
		const hexTracks = picker.querySelectorAll<HTMLElement>('.material-slider-track');
		expect(hexTracks).toHaveLength(1);
		expect(hexTracks[0].dataset.track).toBe('hue');
		await expect.element(screen.getByRole('textbox', { name: 'Edit Hue' })).toBeVisible();
		await screen.getByRole('button', { name: 'Colour format Hex' }).click();
		await page.getByRole('menuitemradio', { name: 'HSB' }).click();
		expect(onFormatChange).toHaveBeenCalledWith('hsb');
		await expect.element(screen.getByRole('textbox', { name: 'Edit Hue' })).toBeVisible();
		await screen.getByRole('button', { name: 'Colour format HSB' }).click();
		await page.getByRole('menuitemradio', { name: 'RGB' }).click();
		expect(onFormatChange).toHaveBeenLastCalledWith('rgb');
		await expect.element(screen.getByRole('textbox', { name: 'Edit Red' })).toBeVisible();
		await expect.element(screen.getByRole('textbox', { name: 'Edit Hue' })).not.toBeInTheDocument();
	});

	it('closes the picker on outside pointerdown and drag start, and opens it on locked swatches', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5', locked: true });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Edit' }).click();
		await expect.element(page.getByRole('dialog')).toBeVisible();
		const grip = dragHandleOf(card);
		const transfer = new DataTransfer();
		grip.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: transfer }));
		await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
		grip.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Edit' }).click();
		await expect.element(page.getByRole('dialog')).toBeVisible();
		document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
	});

	it('suppresses global shortcuts while typing in the picker dialog', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Edit' }).click();
		const hexInput = screen.getByLabelText('Hex value');
		await hexInput.click();
		const event = new KeyboardEvent('keydown', {
			key: ' ',
			code: 'Space',
			bubbles: true,
			cancelable: true
		});
		hexInput.element().dispatchEvent(event);
		expect(event.defaultPrevented).toBe(false);
	});
});
