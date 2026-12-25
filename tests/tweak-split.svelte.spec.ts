import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { contrastViewFor } from '#lib/palette/contrast';
import { CONTRAST_DRAG_MIME } from '#lib/palette/contrast-selection';
import type { TweakValues } from '#lib/color/tweak';
import { tweakPreviewPalette } from '#lib/palette/tweak';
import { overlayToneFor } from '#lib/state/overlay';
import { SPLIT_ROUND_NOTCH_RADIUS, SPLIT_SWATCH_GAP, splitSwatchPath } from '#lib/ui/notch';
import TweakHarness from './helpers/TweakHarness.svelte';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import '../src/routes/layout.css';

const TWEAK = { hue: 30, saturation: -20, brightness: 10, temperature: 40 } as const;
const ROUND_NOTCH_DEPTH = SPLIT_ROUND_NOTCH_RADIUS - SPLIT_SWATCH_GAP / 2;

function previewOf(hex = '2274a5', locked = false, tweak: TweakValues = TWEAK): string {
	return tweakPreviewPalette([hex], [locked], tweak)[0].previewHex;
}

function cardOf(container: HTMLElement): HTMLElement {
	return container.querySelector<HTMLElement>('[role="listitem"]')!;
}

function partsOf(card: HTMLElement) {
	return Array.from(card.querySelectorAll<HTMLElement>('[data-split-part]'));
}

function codesOf(card: HTMLElement): string[] {
	return Array.from(card.querySelectorAll<HTMLElement>('.material-color-code')).map(
		(code) => code.textContent?.trim() ?? ''
	);
}

function surfaceOf(card: HTMLElement): SVGSVGElement {
	return card.querySelector<SVGSVGElement>('svg[viewBox]')!;
}

function arrowOf(card: HTMLElement): SVGSVGElement | null {
	return card.querySelector<SVGSVGElement>('svg[viewBox="0 0 16 36"]');
}

function contrastTransfer(source = 0): DataTransfer {
	const transfer = new DataTransfer();
	transfer.setData('text/plain', String(source));
	transfer.setData(CONTRAST_DRAG_MIME, String(source));
	return transfer;
}

function plainTransfer(source = 2): DataTransfer {
	const transfer = new DataTransfer();
	transfer.setData('text/plain', String(source));
	return transfer;
}

describe('SwatchCard Tweak split preview', () => {
	it('renders committed original and live preview halves with split labels, tones and arrow', async () => {
		const screen = await render(TweakHarness, { hex: '2274a5', tweakValues: TWEAK });
		const card = cardOf(screen.container);
		const previewHex = previewOf('2274a5');
		expect(previewHex).not.toBe('2274a5');
		expect(card.dataset.view).toBe('split');
		expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');
		expect(card.querySelector('[data-split-part="simulated"]')).toBeNull();

		const surface = surfaceOf(card);
		expect(surface.getAttribute('aria-hidden')).toBe('true');
		expect(surface.getAttribute('focusable')).toBe('false');
		const paths = Array.from(surface.querySelectorAll('path'));
		expect(paths).toHaveLength(2);
		expect(paths[0].getAttribute('fill')).toBe('#2274a5');
		expect(paths[1].getAttribute('fill')).toBe(`#${previewHex}`);
		expect(paths[0].getAttribute('d')).toBe(
			splitSwatchPath({ width: 250, height: 383, side: 'top' })
		);
		expect(paths[1].getAttribute('d')).toBe(
			splitSwatchPath({ width: 250, height: 383, side: 'bottom' })
		);
		expect(paths[1].parentElement?.getAttribute('transform')).toBe('translate(0 391)');
		expect(
			paths[1].getBoundingClientRect().top - paths[0].getBoundingClientRect().bottom
		).toBeCloseTo(8, 0);

		expect(codesOf(card)).toEqual(['2274A5', previewHex.toUpperCase()]);
		for (const code of card.querySelectorAll<HTMLElement>('.material-color-code')) {
			expect(code.dataset.variant).toBe('transparent');
			const style = getComputedStyle(code);
			expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
			expect(style.boxShadow).toBe('none');
		}

		const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
		const preview = card.querySelector<HTMLElement>('[data-split-part="preview"]')!;
		expect(partsOf(card).map((part) => part.dataset.splitPart)).toEqual(['original', 'preview']);
		const originalPrefix = original.querySelector<HTMLElement>('.sr-only')!;
		const previewPrefix = preview.querySelector<HTMLElement>('.sr-only')!;
		expect(originalPrefix.textContent?.trim()).toBe('Original');
		expect(previewPrefix.textContent?.trim()).toBe('Preview');
		expect(originalPrefix.id).not.toBe(previewPrefix.id);

		const originalButton = original.querySelector<HTMLButtonElement>('button')!;
		const previewButton = preview.querySelector<HTMLButtonElement>('button')!;
		expect(originalButton.getAttribute('aria-label')).toBe('Copy #2274a5');
		expect(previewButton.getAttribute('aria-label')).toBe(`Copy #${previewHex}`);
		expect(originalButton.getAttribute('aria-describedby')).toBe(originalPrefix.id);
		expect(previewButton.getAttribute('aria-describedby')).toBe(previewPrefix.id);
		expect(originalButton.getAttribute('title')).toBeNull();
		expect(previewButton.getAttribute('title')).toBeNull();

		const originalTone = overlayToneFor('2274a5');
		const previewTone = overlayToneFor(previewHex);
		expect(card.querySelector<HTMLElement>('[data-overlay-tone]')!.dataset.overlayTone).toBe(
			originalTone
		);
		expect(preview.dataset.overlayTone).toBe(previewTone);
		const inkFor = (tone: string) => (tone === 'light' ? 'rgb(245, 245, 245)' : 'rgb(25, 25, 25)');
		const codeEls = card.querySelectorAll<HTMLElement>('.material-color-code');
		expect(getComputedStyle(codeEls[0]).color).toBe(inkFor(originalTone));
		expect(getComputedStyle(codeEls[1]).color).toBe(inkFor(previewTone));

		const arrow = arrowOf(card)!;
		expect(arrow).not.toBeNull();
		expect(arrow.getAttribute('aria-hidden')).toBe('true');
		expect(arrow.getAttribute('focusable')).toBe('false');
		expect(arrow.querySelector('path')!.getAttribute('d')).toBe('M8 1V35M1 28L8 35L15 28');
		expect(getComputedStyle(arrow).pointerEvents).toBe('none');
		expect(arrow.closest('button')).toBeNull();
		expect(card.textContent).not.toContain('Cloisonné');
		expect(card.querySelectorAll('[title]')).toHaveLength(0);
	});

	it('animates the preview row in and keeps the split fills transition-ready', async () => {
		const screen = await render(TweakHarness, { hex: '2274a5', tweakValues: TWEAK });
		const card = cardOf(screen.container);
		const preview = card.querySelector<HTMLElement>('[data-split-part="preview"]')!;
		const wrapper = preview.parentElement!;
		const style = getComputedStyle(wrapper);
		expect(wrapper.classList.contains('motion-tweak-preview')).toBe(true);
		expect(style.animationName).toBe('motion-tweak-preview-in');
		expect(style.animationDuration).toBe('0.3s');
		for (const path of surfaceOf(card).querySelectorAll('path')) {
			const pathStyle = getComputedStyle(path);
			expect(pathStyle.transitionProperty).toBe('fill');
			expect(pathStyle.transitionDuration).toBe('0.3s');
		}

		const expectedPreview = tweakPreviewPalette(['2274a5'], [false], TWEAK)[0];
		expect(preview.querySelector('.material-color-code')?.textContent?.trim()).toBe(
			expectedPreview.previewHex.toUpperCase()
		);
	});

	it('updates only the preview half when the draft changes and recomputes from a committed hex edit', async () => {
		const onCopyHex = vi.fn();
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK,
			onCopyHex
		});
		const card = cardOf(screen.container);
		const originalCode = card.querySelector<HTMLElement>(
			'[data-split-part="original"] .material-color-code'
		)!;
		const previewCode = card.querySelector<HTMLElement>(
			'[data-split-part="preview"] .material-color-code'
		)!;
		const originalButton = card.querySelector<HTMLButtonElement>(
			'[data-split-part="original"] button'
		)!;
		const previewButton = card.querySelector<HTMLButtonElement>(
			'[data-split-part="preview"] button'
		)!;
		const bottomPath = surfaceOf(card).querySelectorAll<SVGPathElement>('path')[1];
		const nextTweak = { ...TWEAK, hue: 120 };
		const nextPreview = previewOf('2274a5', false, nextTweak);
		expect(nextPreview).not.toBe(previewOf('2274a5'));

		await screen.rerender({
			hex: '2274a5',
			tweakValues: nextTweak,
			onCopyHex
		});
		await expect.poll(() => codesOf(card)).toEqual(['2274A5', nextPreview.toUpperCase()]);
		expect(card.querySelector('[data-split-part="original"] .material-color-code')).toBe(
			originalCode
		);
		expect(card.querySelector('[data-split-part="preview"] .material-color-code')).toBe(
			previewCode
		);
		expect(card.querySelector('[data-split-part="original"] button')).toBe(originalButton);
		expect(card.querySelector('[data-split-part="preview"] button')).toBe(previewButton);
		expect(bottomPath.getAttribute('fill')).toBe(`#${nextPreview}`);
		expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');
		expect(
			card.querySelector<HTMLElement>('[data-split-part="preview"]')!.dataset.overlayTone
		).toBe(overlayToneFor(nextPreview));

		const editedPreview = previewOf('123456', false, nextTweak);
		await screen.rerender({
			hex: '123456',
			tweakValues: nextTweak,
			onCopyHex
		});
		await expect.poll(() => card.style.backgroundColor).toBe('rgb(18, 52, 86)');
		await expect.poll(() => codesOf(card)).toEqual(['123456', editedPreview.toUpperCase()]);
		expect(card.querySelector('[data-split-part="preview"] .material-color-code')).toBe(
			previewCode
		);
		expect(bottomPath.getAttribute('fill')).toBe(`#${editedPreview}`);

		previewButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith(`#${editedPreview}`);
		originalButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#123456');
	});

	it('keeps locked cards identical top and bottom with the locked preview prefix', async () => {
		const onToggleLock = vi.fn();
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK,
			locked: true,
			onToggleLock
		});
		const card = cardOf(screen.container);
		expect(card.dataset.locked).toBe('true');
		expect(codesOf(card)).toEqual(['2274A5', '2274A5']);
		expect(card.querySelector('[data-split-part="preview"] .sr-only')?.textContent?.trim()).toBe(
			'Preview (locked)'
		);
		expect(
			card.querySelector<HTMLElement>('.material-swatch-controls')!.dataset.controlsState
		).toBe('locked-rest');

		await screen.getByRole('button', { name: 'Unlock' }).click();
		expect(onToggleLock).toHaveBeenLastCalledWith(false);
		const unlockedPreview = previewOf('2274a5');
		await expect.poll(() => codesOf(card)).toEqual(['2274A5', unlockedPreview.toUpperCase()]);
		expect(card.dataset.locked).toBe('false');
		expect(card.querySelector('[data-split-part="preview"] .sr-only')?.textContent?.trim()).toBe(
			'Preview'
		);

		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Lock' }).click();
		expect(onToggleLock).toHaveBeenLastCalledWith(true);
		await expect.poll(() => codesOf(card)).toEqual(['2274A5', '2274A5']);
		expect(card.querySelector('[data-split-part="preview"] .sr-only')?.textContent?.trim()).toBe(
			'Preview (locked)'
		);
	});

	it('reuses the colorblind split hover Controls, Actions, add bubble, Shades and copy buttons', async () => {
		const onCopyHex = vi.fn();
		const onRemove = vi.fn();
		const onToggleLock = vi.fn();
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK,
			index: 0,
			total: 3,
			onCopyHex,
			onRemove,
			onToggleLock
		});
		const card = cardOf(screen.container);
		const height = card.getBoundingClientRect().height;
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
		const preview = card.querySelector<HTMLElement>('[data-split-part="preview"]')!;
		expect(controls.dataset.controlsState).toBe('hidden');
		expect(card.dataset.splitControlsOpen).toBeUndefined();
		expect(getComputedStyle(original).visibility).toBe('visible');

		await page.elementLocator(card).hover();
		await expect.poll(() => controls.dataset.controlsState).toBe('open');
		await expect.poll(() => card.dataset.splitControlsOpen).toBe('true');
		const box = controls.getBoundingClientRect();
		expect(Math.round(box.width)).toBe(58);
		expect(Math.round(box.height)).toBe(212);
		expect(box.top - card.getBoundingClientRect().top).toBeCloseTo(0.25 * height - 108, 0);
		expect(getComputedStyle(original).visibility).toBe('hidden');
		expect(getComputedStyle(preview).visibility).toBe('visible');

		const actions = card.querySelector<HTMLElement>('.material-swatch-actions')!;
		expect(actions.inert).toBe(false);
		expect(actions.dataset.actionsState).toBe('open');
		const grip = card.querySelector<HTMLElement>('[aria-label="Drag"]')!;
		expect(grip.getAttribute('role')).toBe('button');
		expect(grip.getAttribute('tabindex')).toBe('0');
		expect(grip.getAttribute('draggable')).toBe('true');
		const addButton = card.querySelector<HTMLElement>(
			'button[aria-label="Add colour between these two colours"]'
		)!;
		await expect.poll(() => getComputedStyle(addButton).opacity).toBe('1');

		const previewHex = previewOf('2274a5');
		const previewButton = card.querySelector<HTMLButtonElement>(
			'[data-split-part="preview"] button'
		)!;
		previewButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith(`#${previewHex}`);
		card.querySelector<HTMLButtonElement>('[data-split-part="original"] button')!.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#2274a5');
		await page.elementLocator(previewButton).hover();
		await expect.element(page.getByRole('tooltip')).toHaveTextContent('Copy color Hex Code');

		await screen.getByRole('button', { name: 'Shades' }).click();
		await expect.poll(() => card.dataset.shadesOpen).toBe('true');
		expect(card.dataset.view).toBe('shades');
		expect(card.querySelector('[data-shades-view]')).not.toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('[data-split-part]')).toBeNull();
		expect(actions.inert).toBe(true);
		const baseRow = card.querySelector<HTMLButtonElement>(
			'[data-shade-row][data-selected="true"]'
		)!;
		await page.elementLocator(baseRow).click();
		await expect.poll(() => card.dataset.shadesOpen).toBeUndefined();
		expect(card.dataset.view).toBe('split');
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).not.toBeNull();
		expect(actions.inert).toBe(false);
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Lock' }).click();
		expect(onToggleLock).toHaveBeenCalledWith(true);
		await screen.getByRole('button', { name: 'Remove' }).click();
		expect(onRemove).toHaveBeenCalledOnce();
		expect(card.querySelectorAll('[title]')).toHaveLength(0);
	});

	it('reuses reorder drag and keyboard move while ignoring contrast drag MIME', async () => {
		const onMove = vi.fn();
		const onContrastDragOver = vi.fn();
		const onContrastDragLeave = vi.fn();
		const onContrastDrop = vi.fn();
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK,
			index: 0,
			total: 3,
			onMove,
			onContrastDragOver,
			onContrastDragLeave,
			onContrastDrop
		});
		const card = cardOf(screen.container);
		const contrast = contrastTransfer(1);
		for (const type of ['dragover', 'dragleave', 'drop']) {
			const event = new DragEvent(type, {
				bubbles: true,
				cancelable: true,
				dataTransfer: contrast,
				clientX: card.getBoundingClientRect().left + 10,
				clientY: card.getBoundingClientRect().top + 20
			});
			card.dispatchEvent(event);
			expect(event.defaultPrevented).toBe(false);
		}
		expect(onContrastDragOver).not.toHaveBeenCalled();
		expect(onContrastDragLeave).not.toHaveBeenCalled();
		expect(onContrastDrop).not.toHaveBeenCalled();
		expect(card.dataset.view).toBe('split');

		const transfer = plainTransfer(2);
		const box = card.getBoundingClientRect();
		card.dispatchEvent(
			new DragEvent('dragover', {
				bubbles: true,
				cancelable: true,
				dataTransfer: transfer,
				clientX: box.left + box.width * 0.8,
				clientY: box.top + box.height / 2
			})
		);
		card.dispatchEvent(
			new DragEvent('drop', {
				bubbles: true,
				cancelable: true,
				dataTransfer: transfer,
				clientX: box.left + box.width * 0.8,
				clientY: box.top + box.height / 2
			})
		);
		expect(onMove).toHaveBeenCalledWith(2, 1);

		onMove.mockClear();
		await page.elementLocator(card).hover();
		const grip = card.querySelector<HTMLElement>('[aria-label="Drag"]')!;
		grip.focus();
		await userEvent.keyboard('{ArrowRight}');
		expect(onMove).toHaveBeenCalledWith(0, 1);
	});

	it('keeps the Contrast action disabled and ignores contrast entry like colorblind split', async () => {
		const onContrastSelect = vi.fn();
		const onContrastDragStart = vi.fn();
		const onContrastDragEnd = vi.fn();
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK,
			onContrastSelect,
			onContrastDragStart,
			onContrastDragEnd
		});
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const contrast = screen
			.getByRole('button', { name: 'Check contrast' })
			.element() as HTMLButtonElement;
		expect(contrast.disabled).toBe(true);
		expect(contrast.getAttribute('aria-disabled')).toBe('true');
		expect(contrast.getAttribute('aria-keyshortcuts')).toBeNull();
		expect(contrast.getAttribute('draggable')).not.toBe('true');
		expect(contrast.getAttribute('title')).toBeNull();
		expect(getComputedStyle(contrast).cursor).toBe('not-allowed');
		contrast.click();
		contrast.dispatchEvent(
			new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
		);
		contrast.dispatchEvent(
			new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
		);
		contrast.dispatchEvent(
			new DragEvent('dragstart', {
				bubbles: true,
				cancelable: true,
				dataTransfer: new DataTransfer()
			})
		);
		contrast.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		expect(onContrastSelect).not.toHaveBeenCalled();
		expect(onContrastDragStart).not.toHaveBeenCalled();
		expect(onContrastDragEnd).not.toHaveBeenCalled();
		await page.elementLocator(contrast).hover();
		await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
	});

	it('opens the shared Q6 picker in the top half with hidden original and live preview copy', async () => {
		const onCopyHex = vi.fn();
		const onHexChange = vi.fn();
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK,
			width: '250px',
			height: '774px',
			onCopyHex,
			onHexChange
		});
		const card = cardOf(screen.container);
		const cardBox = card.getBoundingClientRect();
		const halfHeight = (cardBox.height - SPLIT_SWATCH_GAP) / 2;
		await page.elementLocator(card).hover();
		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await expect.poll(() => card.querySelector('[data-picker-frame]') !== null).toBe(true);
		expect(card.dataset.view).toBe('split');
		expect(card.dataset.pickerOpen).toBe('true');
		expect(card.dataset.splitControlsOpen).toBeUndefined();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(arrowOf(card)).toBeNull();
		expect(partsOf(card).map((part) => part.dataset.splitPart)).toEqual(['original', 'preview']);
		const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
		const preview = card.querySelector<HTMLElement>('[data-split-part="preview"]')!;
		expect(getComputedStyle(original).visibility).toBe('hidden');
		expect(getComputedStyle(preview).visibility).toBe('visible');
		const originalButton = original.querySelector<HTMLButtonElement>('button')!;
		originalButton.focus();
		expect(document.activeElement).not.toBe(originalButton);

		const previewCode = preview.querySelector<HTMLElement>('.material-color-code')!;
		const previewBox = previewCode.getBoundingClientRect();
		expect(previewBox.top + previewBox.height / 2).toBeCloseTo(
			cardBox.top + cardBox.height * 0.75,
			0
		);
		const initialPreviewHex = previewOf('2274a5');
		preview.querySelector<HTMLButtonElement>('button')!.click();
		expect(onCopyHex).toHaveBeenLastCalledWith(`#${initialPreviewHex}`);

		const frame = card.querySelector<HTMLElement>('[data-picker-frame]')!;
		expect(frame.querySelector('button[aria-label="Close colour picker"]')).toBeNull();
		expect(getComputedStyle(frame).paddingTop).toBe('40px');
		const pickerBox = frame
			.querySelector<HTMLElement>('.material-picker-card')!
			.getBoundingClientRect();
		expect(pickerBox.left + pickerBox.width / 2).toBeCloseTo(cardBox.left + cardBox.width / 2, 0);
		expect(pickerBox.top + pickerBox.height / 2).toBeCloseTo(cardBox.top + halfHeight / 2, 0);
		expect(pickerBox.bottom).toBeLessThanOrEqual(cardBox.top + halfHeight - ROUND_NOTCH_DEPTH);

		const surface = surfaceOf(card);
		const paths = Array.from(surface.querySelectorAll('path'));
		expect(paths).toHaveLength(2);
		expect(paths[0].getAttribute('d')).toContain(`125 ${halfHeight - ROUND_NOTCH_DEPTH}`);
		expect(paths[1].getAttribute('d')).toBe(
			splitSwatchPath({ width: 250, height: halfHeight, side: 'bottom', facing: 'round' })
		);

		const close = screen.getByRole('button', { name: 'Close colour picker' });
		const closeElement = close.element() as HTMLButtonElement;
		expect(closeElement.closest('[data-overlay-tone]')).toBeNull();
		const closeBox = closeElement.getBoundingClientRect();
		expect(closeBox.width).toBeCloseTo(46, 0);
		expect(closeBox.height).toBeCloseTo(46, 0);
		expect(closeBox.left + closeBox.width / 2).toBeCloseTo(cardBox.left + cardBox.width / 2, 0);
		expect(closeBox.top + closeBox.height / 2).toBeCloseTo(cardBox.top + cardBox.height / 2, 0);

		const hexInput = screen.getByLabelText('Hex value');
		await hexInput.fill('123456');
		await userEvent.keyboard('{Enter}');
		expect(onHexChange).toHaveBeenLastCalledWith('123456');
		await expect.poll(() => card.style.backgroundColor).toBe('rgb(18, 52, 86)');
		const editedPreview = previewOf('123456');
		await expect
			.poll(() => preview.querySelector('.material-color-code')?.textContent?.trim())
			.toBe(editedPreview.toUpperCase());
		const previewButton = preview.querySelector<HTMLButtonElement>('button')!;
		expect(previewButton.getAttribute('aria-label')).toBe(`Copy #${editedPreview}`);
		expect(previewButton.getAttribute('aria-describedby')).toBe(
			preview.querySelector('.sr-only')!.id
		);
		expect(getComputedStyle(original).visibility).toBe('hidden');

		await close.click();
		await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
		expect(card.dataset.pickerOpen).toBeUndefined();
		expect(arrowOf(card)).not.toBeNull();
		expect(document.activeElement?.getAttribute('aria-label')).toBe('Edit');
		const outside = card.parentElement!.parentElement!;
		(document.activeElement as HTMLElement | null)?.blur();
		await page.elementLocator(outside).hover({ position: { x: 2, y: 2 } });
		await expect.poll(() => card.dataset.splitControlsOpen).toBeUndefined();
		expect(getComputedStyle(original).visibility).toBe('visible');
		expect(card.querySelectorAll('[title]')).toHaveLength(0);
	});

	it('closes the Tweak picker on Escape or outside pointerdown without leaking Escape, and keeps field Escape inside', async () => {
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK
		});
		const card = cardOf(screen.container);
		const escapeBubble = vi.fn();
		function onBubble(event: KeyboardEvent) {
			if (event.key === 'Escape') escapeBubble();
		}
		window.addEventListener('keydown', onBubble);
		try {
			await page.elementLocator(card).hover();
			card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
			await expect.poll(() => card.querySelector('[data-picker-frame]') !== null).toBe(true);
			const hex = screen.getByLabelText('Hex value');
			await hex.fill('123');
			await expect.element(hex).toHaveValue('123');
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => card.querySelector('[data-picker-frame]') !== null).toBe(true);
			await expect.element(hex).toHaveValue('2274A5');
			expect(escapeBubble).not.toHaveBeenCalled();

			card.querySelector<HTMLElement>('[data-picker-frame]')!.focus();
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
			expect(document.activeElement?.getAttribute('aria-label')).toBe('Edit');
			expect(escapeBubble).not.toHaveBeenCalled();

			card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
			await expect.poll(() => card.querySelector('[data-picker-frame]') !== null).toBe(true);
			document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
			await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
			expect(card.querySelectorAll('[title]')).toHaveLength(0);
		} finally {
			window.removeEventListener('keydown', onBubble);
		}
	});

	it('keeps disabled, contrast and colorblind-precedence rules around Tweak split', async () => {
		const tweakModel = tweakPreviewPalette(['2274a5'], [false], TWEAK)[0];
		const colorblindModel = {
			originalHex: '2274a5',
			simulatedHex: '5d6fa8',
			mode: 'protanopia'
		} as const;

		const disabledScreen = await render(SwatchCardHarness, {
			hex: '2274a5',
			disabled: true,
			tweak: tweakModel
		});
		let card = cardOf(disabledScreen.container);
		expect(card.dataset.view).toBe('disabled');
		expect(card.querySelector('[data-split-part]')).toBeNull();
		expect(arrowOf(card)).toBeNull();
		expect(surfaceOf(card).querySelectorAll('path')).toHaveLength(1);

		const contrastModel = contrastViewFor(0, ['2274a5', 'e7eb90'], [0, 1])!;
		const contrastScreen = await render(SwatchCardHarness, {
			hex: '2274a5',
			contrast: contrastModel,
			tweak: tweakModel
		});
		card = cardOf(contrastScreen.container);
		expect(card.dataset.view).toBe('contrast');
		expect(card.querySelector('[data-split-part]')).toBeNull();
		expect(arrowOf(card)).toBeNull();
		expect(surfaceOf(card).querySelectorAll('path')).toHaveLength(1);

		for (const direction of ['out', 'in'] as const) {
			const dragScreen = await render(SwatchCardHarness, {
				hex: '2274a5',
				contrastDrag: direction,
				tweak: tweakModel
			});
			card = cardOf(dragScreen.container);
			expect(card.dataset.view).toBe('split');
			expect(card.dataset.contrastDrag).toBeUndefined();
			expect(card.querySelector('.material-contrast-pill')).toBeNull();
			expect(card.querySelector('.motion-contrast-arrow-in')).toBeNull();
			expect(card.querySelector('[data-split-part="preview"]')).not.toBeNull();
		}

		const bothScreen = await render(SwatchCardHarness, {
			hex: '2274a5',
			split: colorblindModel,
			tweak: tweakModel
		});
		card = cardOf(bothScreen.container);
		expect(card.dataset.view).toBe('split');
		expect(partsOf(card).map((part) => part.dataset.splitPart)).toEqual(['original', 'simulated']);
		expect(codesOf(card)).toEqual(['2274A5', '5D6FA8']);
	});
});
