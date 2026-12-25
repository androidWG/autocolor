import { describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { contrastViewFor } from '#lib/palette/contrast';
import { CONTRAST_DRAG_MIME } from '#lib/palette/contrast-selection';
import { overlayToneFor } from '#lib/state/overlay';
import { SPLIT_ROUND_NOTCH_RADIUS, SPLIT_SWATCH_GAP, splitSwatchPath } from '#lib/ui/notch';
import ColorblindHarness from './helpers/ColorblindHarness.svelte';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import '../src/routes/layout.css';

const SPLIT_MODEL = {
	originalHex: '2274a5',
	simulatedHex: '5d6fa8',
	mode: 'protanopia'
} as const;

const ROUND_NOTCH_DEPTH = SPLIT_ROUND_NOTCH_RADIUS - SPLIT_SWATCH_GAP / 2;

function cardOf(container: HTMLElement): HTMLElement {
	return container.querySelector<HTMLElement>('[role="listitem"]')!;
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

function seconds(value: string): number[] {
	return value.split(',').map((part) => Number.parseFloat(part.trim()));
}

async function nextAnimationFrame(): Promise<void> {
	await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

function splitAnimations(card: HTMLElement): Animation[] {
	return Array.from(
		card.querySelectorAll<HTMLElement | SVGElement>('.motion-split-fill, .motion-split-label')
	).flatMap((element) => element.getAnimations());
}

function animationProperties(elements: Iterable<Element>): string[] {
	const properties: string[] = [];
	for (const element of elements) {
		for (const animation of element.getAnimations()) {
			const effect = animation.effect;
			if (!(effect instanceof KeyframeEffect)) continue;
			for (const frame of effect.getKeyframes()) properties.push(...Object.keys(frame));
		}
	}
	return properties;
}

describe('SwatchCard colorblind split view', () => {
	it('renders two split fills, transparent copy labels, screen-reader prefixes and a decorative arrow', async () => {
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia'
		});
		const card = cardOf(screen.container);
		expect(card.dataset.view).toBe('split');
		expect(card.dataset.contrastDrag).toBeUndefined();
		expect(card.dataset.splitControlsOpen).toBeUndefined();
		expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');

		const surface = surfaceOf(card);
		expect(surface.getAttribute('aria-hidden')).toBe('true');
		expect(surface.getAttribute('focusable')).toBe('false');
		const paths = Array.from(surface.querySelectorAll('path'));
		expect(paths).toHaveLength(2);
		expect(paths[0].getAttribute('fill')).toBe('#2274a5');
		expect(paths[1].getAttribute('fill')).toBe('#5d6fa8');
		expect(paths[0].getAttribute('d')).toBe(
			splitSwatchPath({ width: 250, height: 383, side: 'top' })
		);
		expect(paths[1].getAttribute('d')).toBe(
			splitSwatchPath({ width: 250, height: 383, side: 'bottom' })
		);
		expect(paths[1].parentElement?.getAttribute('transform')).toBe('translate(0 391)');
		const topRect = paths[0].getBoundingClientRect();
		const bottomRect = paths[1].getBoundingClientRect();
		expect(topRect.height).toBeCloseTo(383, 0);
		expect(bottomRect.height).toBeCloseTo(383, 0);
		expect(bottomRect.top - topRect.bottom).toBeCloseTo(8, 0);

		const codes = Array.from(card.querySelectorAll<HTMLElement>('.material-color-code'));
		expect(codes.map((code) => code.textContent?.trim())).toEqual(['2274A5', '5D6FA8']);
		for (const code of codes) {
			expect(code.dataset.variant).toBe('transparent');
			const style = getComputedStyle(code);
			expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
			expect(style.boxShadow).toBe('none');
			expect(style.borderTopWidth).toBe('0px');
		}

		const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
		const simulated = card.querySelector<HTMLElement>('[data-split-part="simulated"]')!;
		expect(original).not.toBeNull();
		expect(simulated).not.toBeNull();
		const originalPrefix = original.querySelector<HTMLElement>('.sr-only')!;
		const simulatedPrefix = simulated.querySelector<HTMLElement>('.sr-only')!;
		expect(originalPrefix.textContent?.trim()).toBe('Original');
		expect(simulatedPrefix.textContent?.trim()).toBe('Simulated: Protanopia');
		expect(originalPrefix.id).not.toBe(simulatedPrefix.id);

		const originalButton = original.querySelector<HTMLButtonElement>('button')!;
		const simulatedButton = simulated.querySelector<HTMLButtonElement>('button')!;
		expect(originalButton.getAttribute('aria-label')).toBe('Copy #2274a5');
		expect(simulatedButton.getAttribute('aria-label')).toBe('Copy #5d6fa8');
		expect(originalButton.getAttribute('aria-describedby')).toBe(originalPrefix.id);
		expect(simulatedButton.getAttribute('aria-describedby')).toBe(simulatedPrefix.id);
		expect(originalButton.getAttribute('title')).toBeNull();
		expect(simulatedButton.getAttribute('title')).toBeNull();
		expect(originalButton.className).toContain('focus-visible:outline-2');
		expect(simulatedButton.className).toContain('focus-visible:outline-2');
		expect(card.textContent).not.toContain('Cloisonné');

		const originalTone = overlayToneFor('2274a5');
		const simulatedTone = overlayToneFor('5d6fa8');
		const overlay = card.querySelector<HTMLElement>('[data-overlay-tone]')!;
		expect(overlay.dataset.overlayTone).toBe(originalTone);
		expect(simulated.dataset.overlayTone).toBe(simulatedTone);
		const inkFor = (tone: string) => (tone === 'light' ? 'rgb(245, 245, 245)' : 'rgb(25, 25, 25)');
		expect(getComputedStyle(codes[0]).color).toBe(inkFor(originalTone));
		expect(getComputedStyle(codes[1]).color).toBe(inkFor(simulatedTone));

		const arrow = arrowOf(card)!;
		expect(arrow).not.toBeNull();
		expect(arrow.getAttribute('aria-hidden')).toBe('true');
		expect(arrow.getAttribute('focusable')).toBe('false');
		expect(arrow.getAttribute('viewBox')).toBe('0 0 16 36');
		expect(arrow.querySelector('path')!.getAttribute('d')).toBe('M8 1V35M1 28L8 35L15 28');
		expect(getComputedStyle(arrow).pointerEvents).toBe('none');
		expect(getComputedStyle(arrow).color).toBe('rgba(25, 25, 25, 0.5)');
		expect(getComputedStyle(arrow).zIndex).toBe('10');
		const arrowBox = arrow.getBoundingClientRect();
		const cardBox = card.getBoundingClientRect();
		expect(arrowBox.width).toBeCloseTo(16, 0);
		expect(arrowBox.height).toBeCloseTo(36, 0);
		expect(arrowBox.left + arrowBox.width / 2).toBeCloseTo(cardBox.left + cardBox.width / 2, 0);
		expect(arrowBox.top + arrowBox.height / 2).toBeCloseTo(cardBox.top + cardBox.height / 2, 0);
		expect(arrow.closest('button')).toBeNull();
		expect(arrow.getAttribute('draggable')).toBeNull();
		expect(card.querySelectorAll('[title]')).toHaveLength(0);
	});

	it('uses the app-theme muted ink for the split arrow in dark theme', async () => {
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia',
			theme: 'dark'
		});
		const card = cardOf(screen.container);
		expect(getComputedStyle(arrowOf(card)!).color).toBe('rgba(245, 245, 245, 0.5)');
	});

	it('updates only the simulated side, descriptions and copy target when the filter changes', async () => {
		const onCopyHex = vi.fn();
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia',
			locked: true,
			onCopyHex
		});
		const card = cardOf(screen.container);
		const codes = () =>
			Array.from(card.querySelectorAll<HTMLElement>('.material-color-code')).map((code) =>
				code.textContent?.trim()
			);
		expect(codes()).toEqual(['2274A5', '5D6FA8']);
		expect(card.dataset.locked).toBe('true');
		expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');

		card.querySelector<HTMLButtonElement>('[data-split-part="original"] button')!.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#2274a5');

		const modes = [
			['protanopia', 'Protanopia', '5D6FA8', '#5d6fa8'],
			['deuteranopia', 'Deuteranopia', '4B5FA4', '#4b5fa4'],
			['tritanopia', 'Tritanopia', '048283', '#048283'],
			['achromatopsia', 'Achromatopsia', '666666', '#666666']
		] as const;
		for (const [mode, label, simulatedLabel, copyHex] of modes) {
			await screen.rerender({
				hex: '2274a5',
				mode,
				locked: true,
				onCopyHex
			});
			await expect.poll(codes).toEqual(['2274A5', simulatedLabel]);
			expect(card.dataset.locked).toBe('true');
			expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');
			const simulatedWrapper = card.querySelector<HTMLElement>('[data-split-part="simulated"]')!;
			expect(simulatedWrapper.querySelector('.sr-only')?.textContent?.trim()).toBe(
				`Simulated: ${label}`
			);
			const originalButton = card.querySelector<HTMLButtonElement>(
				'[data-split-part="original"] button'
			)!;
			const simulatedButton = simulatedWrapper.querySelector<HTMLButtonElement>('button')!;
			expect(originalButton.getAttribute('aria-label')).toBe('Copy #2274a5');
			expect(simulatedButton.getAttribute('aria-label')).toBe(`Copy ${copyHex}`);
			simulatedButton.click();
			expect(onCopyHex).toHaveBeenLastCalledWith(copyHex);
		}
	});

	it('animates both split fills on palette changes and simulated labels on filter changes, with clean interruption', async () => {
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia'
		});
		const card = cardOf(screen.container);
		const [topPath, bottomPath] = Array.from(
			surfaceOf(card).querySelectorAll<SVGPathElement>('path')
		);
		const originalButton = card.querySelector<HTMLButtonElement>(
			'[data-split-part="original"] button'
		)!;
		const simulatedButton = card.querySelector<HTMLButtonElement>(
			'[data-split-part="simulated"] button'
		)!;
		const initialSimulatedCode = card.querySelector<HTMLElement>(
			'[data-split-part="simulated"] .material-color-code'
		)!;

		for (const path of [topPath, bottomPath]) {
			expect(path.classList.contains('motion-split-fill')).toBe(true);
			const style = getComputedStyle(path);
			expect(style.transitionProperty).toBe('fill');
			expect(style.transitionProperty).not.toContain('backdrop-filter');
			expect(style.transitionDuration).toBe('0.3s');
			expect(seconds(style.transitionDuration).every((value) => value > 0 && value <= 0.4)).toBe(
				true
			);
			expect(style.filter).toBe('none');
		}
		const initialLabelStyle = getComputedStyle(initialSimulatedCode);
		expect(initialSimulatedCode.classList.contains('motion-split-label')).toBe(true);
		expect(initialLabelStyle.animationName).toBe('motion-fade-in');
		expect(initialLabelStyle.animationDuration).toBe('0.15s');
		expect(seconds(initialLabelStyle.animationDuration).every((value) => value <= 0.4)).toBe(true);
		expect(getComputedStyle(bottomPath).fill).toBe('rgb(93, 111, 168)');

		// Filter change: simulated fill and label animate; buttons stay mounted.
		await screen.rerender({ hex: '2274a5', mode: 'deuteranopia' });
		await nextAnimationFrame();
		const fillAnimations = bottomPath.getAnimations();
		expect(fillAnimations.length).toBeGreaterThan(0);
		for (const animation of fillAnimations) {
			animation.pause();
			animation.currentTime = 100;
		}
		const midFill = getComputedStyle(bottomPath).fill;
		expect(midFill).not.toBe('rgb(93, 111, 168)');
		expect(midFill).not.toBe('rgb(75, 95, 164)');
		expect(getComputedStyle(topPath).fill).toBe('rgb(34, 116, 165)');

		const nextSimulatedCode = card.querySelector<HTMLElement>(
			'[data-split-part="simulated"] .material-color-code'
		)!;
		expect(nextSimulatedCode).not.toBe(initialSimulatedCode);
		expect(nextSimulatedCode.textContent?.trim()).toBe('4B5FA4');
		const labelAnimations = nextSimulatedCode.getAnimations();
		expect(labelAnimations.length).toBeGreaterThan(0);
		for (const animation of labelAnimations) {
			animation.pause();
			animation.currentTime = 75;
		}
		const midLabelOpacity = Number(getComputedStyle(nextSimulatedCode).opacity);
		expect(midLabelOpacity).toBeGreaterThan(0);
		expect(midLabelOpacity).toBeLessThan(1);
		expect(card.querySelector('[data-split-part="original"] button')).toBe(originalButton);
		expect(card.querySelector('[data-split-part="simulated"] button')).toBe(simulatedButton);

		for (const animation of [...bottomPath.getAnimations(), ...nextSimulatedCode.getAnimations()]) {
			animation.cancel();
		}
		await expect.poll(() => getComputedStyle(bottomPath).fill).toBe('rgb(75, 95, 164)');
		expect(bottomPath.getAttribute('fill')).toBe('#4b5fa4');
		expect(nextSimulatedCode.textContent?.trim()).toBe('4B5FA4');
		expect(Number(getComputedStyle(nextSimulatedCode).opacity)).toBe(1);

		// Rapid filter switches while mid-transition retarget cleanly with no stale state.
		await screen.rerender({ hex: '2274a5', mode: 'tritanopia' });
		await nextAnimationFrame();
		for (const animation of bottomPath.getAnimations()) {
			animation.pause();
			animation.currentTime = 100;
		}
		const interruptedFill = getComputedStyle(bottomPath).fill;
		expect(interruptedFill).not.toBe('rgb(75, 95, 164)');
		expect(interruptedFill).not.toBe('rgb(4, 130, 131)');
		await screen.rerender({ hex: '2274a5', mode: 'protanopia' });
		await nextAnimationFrame();
		for (const animation of splitAnimations(card)) {
			animation.pause();
			animation.currentTime = 100;
		}
		expect(getComputedStyle(bottomPath).fill).not.toBe('rgb(93, 111, 168)');
		for (const animation of splitAnimations(card)) animation.cancel();
		await expect.poll(() => getComputedStyle(bottomPath).fill).toBe('rgb(93, 111, 168)');
		expect(bottomPath.getAttribute('fill')).toBe('#5d6fa8');
		const settledSimulatedCode = card.querySelector<HTMLElement>(
			'[data-split-part="simulated"] .material-color-code'
		)!;
		expect(settledSimulatedCode.textContent?.trim()).toBe('5D6FA8');
		expect(getComputedStyle(settledSimulatedCode).opacity).toBe('1');
		await expect.poll(() => splitAnimations(card).length).toBe(0);

		// Palette change: both original and simulated fills transition; labels update in place.
		await screen.rerender({ hex: '123456', mode: 'protanopia' });
		await nextAnimationFrame();
		const topAnimations = topPath.getAnimations();
		const mixedBottomAnimations = bottomPath.getAnimations();
		expect(topAnimations.length).toBeGreaterThan(0);
		expect(mixedBottomAnimations.length).toBeGreaterThan(0);
		for (const animation of [...topAnimations, ...mixedBottomAnimations]) {
			animation.pause();
			animation.currentTime = 100;
		}
		const midTop = getComputedStyle(topPath).fill;
		const midBottom = getComputedStyle(bottomPath).fill;
		expect(midTop).not.toBe('rgb(34, 116, 165)');
		expect(midTop).not.toBe('rgb(18, 52, 86)');
		expect(midBottom).not.toBe('rgb(93, 111, 168)');
		expect(midBottom).not.toBe('rgb(40, 51, 88)');
		for (const animation of [...topAnimations, ...mixedBottomAnimations]) animation.cancel();
		await expect.poll(() => getComputedStyle(topPath).fill).toBe('rgb(18, 52, 86)');
		await expect.poll(() => getComputedStyle(bottomPath).fill).toBe('rgb(40, 51, 88)');
		expect(topPath.getAttribute('fill')).toBe('#123456');
		expect(bottomPath.getAttribute('fill')).toBe('#283358');
		expect(card.querySelector('[data-split-part="simulated"] .material-color-code')).toBe(
			settledSimulatedCode
		);
	});

	it('transitions split hover controls and fades the original label back in without backdrop-filter animation', async () => {
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia',
			locked: true
		});
		const card = cardOf(screen.container);
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
		const originalStyle = getComputedStyle(original);
		expect(originalStyle.transitionProperty).toBe('opacity');
		expect(originalStyle.transitionDuration).toBe('0.3s');
		expect(seconds(originalStyle.transitionDuration).every((value) => value <= 0.4)).toBe(true);
		expect(originalStyle.transitionProperty).not.toContain('visibility');
		expect(originalStyle.transitionProperty).not.toContain('backdrop-filter');

		await page.elementLocator(card).hover();
		await expect.poll(() => controls.dataset.controlsState).toBe('open');
		expect(getComputedStyle(original).visibility).toBe('hidden');
		expect(getComputedStyle(original).opacity).toBe('0');
		expect(original.getAnimations()).toHaveLength(0);
		const controlsStyle = getComputedStyle(controls);
		expect(controlsStyle.backdropFilter).toContain('blur(16px)');
		expect(controlsStyle.transitionProperty).not.toContain('backdrop-filter');
		expect(seconds(controlsStyle.transitionDuration).every((value) => value <= 0.4)).toBe(true);
		const openAnimations = controls.getAnimations();
		expect(openAnimations.length).toBeGreaterThan(0);
		expect(animationProperties([controls, ...controls.querySelectorAll('*')])).not.toContain(
			'backdropFilter'
		);
		expect(animationProperties([controls, ...controls.querySelectorAll('*')])).not.toContain(
			'webkitBackdropFilter'
		);

		(document.activeElement as HTMLElement | null)?.blur();
		const outside = card.parentElement!.parentElement!;
		await page.elementLocator(outside).hover({ position: { x: 2, y: 2 } });
		await expect.poll(() => controls.dataset.controlsState).toBe('locked-rest');
		expect(getComputedStyle(original).visibility).toBe('visible');
		await nextAnimationFrame();
		const revealAnimations = original.getAnimations();
		expect(revealAnimations.length).toBeGreaterThan(0);
		for (const animation of revealAnimations) {
			animation.pause();
			animation.currentTime = 150;
		}
		const midRevealOpacity = Number(getComputedStyle(original).opacity);
		expect(midRevealOpacity).toBeGreaterThan(0);
		expect(midRevealOpacity).toBeLessThan(1);
		for (const animation of revealAnimations) animation.cancel();
		await expect.poll(() => getComputedStyle(original).opacity).toBe('1');
		expect(getComputedStyle(controls).backdropFilter).toContain('blur(16px)');
		expect(animationProperties([controls, ...controls.querySelectorAll('*')])).not.toContain(
			'backdropFilter'
		);
	});

	it('copies both codes through the existing tooltip and accessible naming', async () => {
		const onCopyHex = vi.fn();
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia',
			onCopyHex
		});
		const card = cardOf(screen.container);
		const originalButton = card.querySelector<HTMLButtonElement>(
			'[data-split-part="original"] button'
		)!;
		const simulatedButton = card.querySelector<HTMLButtonElement>(
			'[data-split-part="simulated"] button'
		)!;
		originalButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#2274a5');
		simulatedButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#5d6fa8');

		await page.elementLocator(simulatedButton).hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Copy color Hex Code');
	});

	it('keeps disabled, contrast and contrast-drag precedence around split', async () => {
		const disabledScreen = await render(SwatchCardHarness, {
			hex: '2274a5',
			disabled: true,
			split: SPLIT_MODEL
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
			split: SPLIT_MODEL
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
				split: SPLIT_MODEL
			});
			card = cardOf(dragScreen.container);
			expect(card.dataset.view).toBe('split');
			expect(card.dataset.contrastDrag).toBeUndefined();
			expect(card.querySelector('.material-contrast-pill')).toBeNull();
			expect(card.querySelector('.motion-contrast-arrow-in')).toBeNull();
			expect(card.querySelector('[data-split-part="original"]')).not.toBeNull();
			expect(card.querySelector('[data-split-part="simulated"]')).not.toBeNull();
		}
	});

	it('ignores contrast drag MIME on split cards while reorder drag and keyboard move still work', async () => {
		const onContrastDragOver = vi.fn();
		const onContrastDragLeave = vi.fn();
		const onContrastDrop = vi.fn();
		const onMove = vi.fn();
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia',
			index: 0,
			total: 3,
			onContrastDragOver,
			onContrastDragLeave,
			onContrastDrop,
			onMove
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

	it('keeps the contrast action disabled while other split interactions stay active', async () => {
		const onContrastSelect = vi.fn();
		const onContrastDragStart = vi.fn();
		const onContrastDragEnd = vi.fn();
		const onToggleLock = vi.fn();
		const onRemove = vi.fn();
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia',
			onContrastSelect,
			onContrastDragStart,
			onContrastDragEnd,
			onToggleLock,
			onRemove
		});
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const actions = card.querySelector<HTMLElement>('.material-swatch-actions')!;
		expect(actions.inert).toBe(false);
		const contrast = screen
			.getByRole('button', { name: 'Check contrast' })
			.element() as HTMLButtonElement;
		expect(contrast.disabled).toBe(true);
		expect(contrast.getAttribute('aria-disabled')).toBe('true');
		expect(contrast.getAttribute('aria-keyshortcuts')).toBeNull();
		expect(contrast.getAttribute('draggable')).not.toBe('true');
		expect(contrast.getAttribute('title')).toBeNull();
		expect(getComputedStyle(contrast).color).toBe('rgba(25, 25, 25, 0.5)');
		expect(getComputedStyle(contrast).cursor).toBe('not-allowed');
		contrast.focus();
		expect(document.activeElement).not.toBe(contrast);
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
		expect(getComputedStyle(contrast).backgroundColor).toBe('rgba(0, 0, 0, 0)');
		await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();

		const grip = card.querySelector<HTMLElement>('[aria-label="Drag"]')!;
		expect(grip.getAttribute('role')).toBe('button');
		expect(grip.getAttribute('tabindex')).toBe('0');
		expect(grip.getAttribute('draggable')).toBe('true');

		const addButton = card.querySelector<HTMLElement>(
			'button[aria-label="Add colour between these two colours"]'
		)!;
		expect(addButton).not.toBeNull();
		await expect.poll(() => getComputedStyle(addButton).opacity).toBe('1');

		await screen.getByRole('button', { name: 'Lock' }).click();
		expect(onToggleLock).toHaveBeenCalledWith(true);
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
		await screen.getByRole('button', { name: 'Remove' }).click();
		expect(onRemove).toHaveBeenCalledOnce();
	});

	it('keeps split controls placement and original-label hiding at the Figma 250×774 card size', async () => {
		await assertSplitControlsPlacement({ width: '250px', height: '774px' });
	});

	it('keeps split controls placement and original-label hiding at the 946px app card height', async () => {
		await assertSplitControlsPlacement({ width: '277px', height: '946px' });
	});

	it('keeps the split locked-rest circle in the top half and restores the original label', async () => {
		for (const size of [
			{ width: '250px', height: '774px' },
			{ width: '277px', height: '946px' }
		]) {
			const screen = await render(ColorblindHarness, {
				hex: '2274a5',
				mode: 'protanopia',
				locked: true,
				...size
			});
			const card = cardOf(screen.container);
			const cardBox = card.getBoundingClientRect();
			const height = cardBox.height;
			const halfHeight = (height - 8) / 2;
			const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
			expect(controls.dataset.controlsState).toBe('locked-rest');
			await expect.poll(() => Math.round(controls.getBoundingClientRect().height)).toBe(44);
			const box = controls.getBoundingClientRect();
			expect(Math.round(box.width)).toBe(44);
			expect(Math.round(box.height)).toBe(44);
			expect(box.top - cardBox.top).toBeCloseTo(0.5 * height - 112, 0);
			expect(cardBox.top + halfHeight - box.bottom).toBeCloseTo(64, 0);
			expect(box.left + box.width / 2).toBeCloseTo(cardBox.left + cardBox.width / 2, 0);
			const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
			const simulated = card.querySelector<HTMLElement>('[data-split-part="simulated"]')!;
			expect(card.dataset.splitControlsOpen).toBeUndefined();
			expect(getComputedStyle(original).visibility).toBe('visible');
			const labelBox = original.getBoundingClientRect();
			const notchTipY = cardBox.top + halfHeight - 39;
			expect(box.top).toBeGreaterThan(labelBox.bottom);
			expect(box.bottom).toBeLessThan(notchTipY);

			await page.elementLocator(card).hover();
			await expect.poll(() => controls.dataset.controlsState).toBe('open');
			await expect.poll(() => card.dataset.splitControlsOpen).toBe('true');
			expect(getComputedStyle(original).visibility).toBe('hidden');
			await expect.poll(() => Math.round(controls.getBoundingClientRect().height)).toBe(212);

			const outside = card.parentElement!.parentElement!;
			(document.activeElement as HTMLElement | null)?.blur();
			await page.elementLocator(outside).hover({ position: { x: 2, y: 2 } });
			await expect.poll(() => controls.dataset.controlsState).toBe('locked-rest');
			await expect.poll(() => card.dataset.splitControlsOpen).toBeUndefined();
			expect(getComputedStyle(original).visibility).toBe('visible');
			expect(getComputedStyle(simulated).visibility).toBe('visible');
			await expect.poll(() => Math.round(controls.getBoundingClientRect().height)).toBe(44);
		}
	});

	it('keeps the split picker in the top half with the middle round-notch close button at 250×774', async () => {
		await assertSplitPickerOpen({ width: '250px', height: '774px' });
	});

	it('keeps the split picker in the top half with the middle round-notch close button at 277×946', async () => {
		await assertSplitPickerOpen({ width: '277px', height: '946px' });
	});

	for (const theme of ['light', 'dark'] as const) {
		for (const hex of ['2274a5', 'e7eb90'] as const) {
			it(`derives the split picker close button from the ${theme} app theme over a ${overlayToneFor(hex)}-tone swatch`, async () => {
				const screen = await render(ColorblindHarness, {
					hex,
					mode: 'protanopia',
					theme
				});
				const card = cardOf(screen.container);
				await page.elementLocator(card).hover();
				card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
				await expect.poll(() => card.querySelector('[data-picker-frame]') !== null).toBe(true);
				const close = card.querySelector<HTMLButtonElement>(
					'button[aria-label="Close colour picker"]'
				)!;
				expect(close).not.toBeNull();
				expect(close.dataset.variant).toBe('glass');
				expect(close.dataset.size).toBe('md');
				expect(close.getAttribute('title')).toBeNull();
				expect(close.closest('[data-overlay-tone]')).toBeNull();
				const style = getComputedStyle(close);
				expect(style.color).toBe(theme === 'light' ? 'rgb(25, 25, 25)' : 'rgb(245, 245, 245)');
				if (theme === 'light') {
					expect(style.backgroundColor).toMatch(/^rgba\(255, 255, 255, 0\.3\d*\)$/);
				} else {
					expect(style.backgroundColor).toMatch(/^rgba\(0, 0, 0, 0\.2\d*\)$/);
				}
				expect(style.backdropFilter).toContain('blur(16px)');
				expect(card.querySelectorAll('[title]')).toHaveLength(0);
			});
		}
	}

	it('updates the visible simulated label live while the split picker is open, and closes on Escape or outside pointerdown', async () => {
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia'
		});
		const card = cardOf(screen.container);
		const frame = () => card.querySelector<HTMLElement>('[data-picker-frame]');
		await page.elementLocator(card).hover();
		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await expect.poll(() => frame() !== null).toBe(true);
		const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
		const simulated = card.querySelector<HTMLElement>('[data-split-part="simulated"]')!;
		expect(getComputedStyle(original).visibility).toBe('hidden');
		expect(getComputedStyle(simulated).visibility).toBe('visible');

		const hexInput = screen.getByLabelText('Hex value');
		await hexInput.click();
		await hexInput.fill('123456');
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => card.style.backgroundColor).toBe('rgb(18, 52, 86)');
		await expect
			.poll(() => simulated.querySelector('.material-color-code')?.textContent?.trim())
			.toBe('283358');
		const simulatedButton = simulated.querySelector<HTMLButtonElement>('button')!;
		expect(simulatedButton.getAttribute('aria-label')).toBe('Copy #283358');
		expect(simulatedButton.getAttribute('aria-describedby')).toBe(
			simulated.querySelector('.sr-only')!.id
		);
		expect(getComputedStyle(original).visibility).toBe('hidden');
		expect(card.textContent).not.toContain('Cloisonné');

		frame()!.focus();
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => frame()).toBeNull();
		await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Edit');
		expect(card.dataset.pickerOpen).toBeUndefined();
		expect(arrowOf(card)).not.toBeNull();
		const restoredOriginal = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
		const outside = card.parentElement!.parentElement!;
		(document.activeElement as HTMLElement | null)?.blur();
		await page.elementLocator(outside).hover({ position: { x: 2, y: 2 } });
		await expect.poll(() => card.dataset.splitControlsOpen).toBeUndefined();
		expect(getComputedStyle(restoredOriginal).visibility).toBe('visible');

		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await expect.poll(() => frame() !== null).toBe(true);
		document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
		await expect.poll(() => frame()).toBeNull();
		expect(card.querySelectorAll('[title]')).toHaveLength(0);
	});

	it('keeps tall split picker formats scrollable inside the top half at a short card height', async () => {
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia',
			width: '277px',
			height: '622px'
		});
		const card = cardOf(screen.container);
		const cardBox = card.getBoundingClientRect();
		const halfHeight = (cardBox.height - 8) / 2;
		await page.elementLocator(card).hover();
		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await expect.poll(() => card.querySelector('[data-picker-frame]') !== null).toBe(true);
		await screen.getByRole('button', { name: 'Colour format Hex' }).click();
		await page.getByRole('menuitemradio', { name: 'CMYK' }).click();
		await expect.element(screen.getByRole('textbox', { name: 'Edit Cyan' })).toBeVisible();
		const picker = card.querySelector<HTMLElement>('.material-picker-card')!;
		const pickerBox = picker.getBoundingClientRect();
		expect(
			getComputedStyle(card.querySelector<HTMLElement>('[data-picker-frame]')!).paddingTop
		).toBe('40px');
		expect(pickerBox.top).toBeGreaterThanOrEqual(cardBox.top);
		expect(pickerBox.height).toBeLessThanOrEqual(halfHeight - 80);
		expect(pickerBox.bottom).toBeLessThanOrEqual(cardBox.top + halfHeight - ROUND_NOTCH_DEPTH);
		expect(pickerBox.top + pickerBox.height / 2).toBeCloseTo(cardBox.top + halfHeight / 2, 0);
		const closeBox = card
			.querySelector<HTMLElement>('button[aria-label="Close colour picker"]')!
			.getBoundingClientRect();
		expect(closeBox.top).toBeGreaterThan(pickerBox.bottom);
		const sliders = picker.querySelector<HTMLElement>('.material-picker-sliders')!;
		expect(sliders.scrollHeight).toBeGreaterThan(sliders.clientHeight);
		expect(card.querySelectorAll('[title]')).toHaveLength(0);
	});

	it('opens and closes the split picker immediately under reduced motion', async () => {
		const session = cdp();
		await session.send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
		});
		try {
			const screen = await render(ColorblindHarness, {
				hex: '2274a5',
				mode: 'protanopia'
			});
			const card = cardOf(screen.container);
			await page.elementLocator(card).hover();
			card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
			await expect.poll(() => card.querySelector('[data-picker-frame]') !== null).toBe(true);
			const close = card.querySelector<HTMLButtonElement>(
				'button[aria-label="Close colour picker"]'
			)!;
			expect(close).not.toBeNull();
			for (const element of [card.querySelector<HTMLElement>('[data-picker-frame]')!, close]) {
				expect(
					getComputedStyle(element)
						.transitionDuration.split(',')
						.every((part) => part.trim() === '0s')
				).toBe(true);
			}
			const reducedPaths = surfaceOf(card).querySelectorAll('path');
			expect(reducedPaths[0].getAttribute('d')).toContain(`125 ${383 - ROUND_NOTCH_DEPTH}`);
			expect(reducedPaths[0].getAttribute('d')).not.toContain('V 368.5');
			expect(reducedPaths[1].getAttribute('d')).toBe(
				splitSwatchPath({ width: 250, height: 383, side: 'bottom', facing: 'round' })
			);
			card.querySelector<HTMLElement>('[data-picker-frame]')!.focus();
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
			expect(arrowOf(card)).not.toBeNull();
			expect(card.querySelectorAll('[title]')).toHaveLength(0);
		} finally {
			await session.send('Emulation.setEmulatedMedia', { features: [] });
		}
	});

	it('opens the hover outer notch on the top split half while leaving the bottom path unchanged', async () => {
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia'
		});
		const card = cardOf(screen.container);
		const bottomPath = () => surfaceOf(card).querySelectorAll('path')[1].getAttribute('d') ?? '';
		const beforeBottom = bottomPath();
		await page.elementLocator(card).hover();
		await expect
			.poll(() => surfaceOf(card).querySelectorAll('path')[0].getAttribute('d') ?? '')
			.toContain('V 25');
		expect(surfaceOf(card).querySelectorAll('path')[0].getAttribute('d')).toContain('H 63.5');
		expect(bottomPath()).toBe(beforeBottom);
	});

	it('snaps split motion, controls and label visibility immediately under reduced motion', async () => {
		const session = cdp();
		await session.send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
		});
		try {
			const screen = await render(ColorblindHarness, {
				hex: '2274a5',
				mode: 'protanopia'
			});
			const card = cardOf(screen.container);
			const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
			const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
			const bottomPath = surfaceOf(card).querySelectorAll<SVGPathElement>('path')[1];
			expect(
				seconds(getComputedStyle(bottomPath).transitionDuration).every((part) => part === 0)
			).toBe(true);
			expect(
				seconds(getComputedStyle(original).transitionDuration).every((part) => part === 0)
			).toBe(true);
			await screen.rerender({ hex: '2274a5', mode: 'deuteranopia' });
			expect(getComputedStyle(bottomPath).fill).toBe('rgb(75, 95, 164)');
			expect(bottomPath.getAnimations()).toHaveLength(0);
			const simulatedCode = card.querySelector<HTMLElement>(
				'[data-split-part="simulated"] .material-color-code'
			)!;
			expect(simulatedCode.textContent?.trim()).toBe('4B5FA4');
			expect(getComputedStyle(simulatedCode).animationName).toBe('none');
			expect(getComputedStyle(simulatedCode).opacity).toBe('1');

			await page.elementLocator(card).hover();
			await expect.poll(() => controls.dataset.controlsState).toBe('open');
			expect(card.dataset.splitControlsOpen).toBe('true');
			expect(getComputedStyle(original).visibility).toBe('hidden');
			expect(getComputedStyle(original).opacity).toBe('0');
			expect(
				getComputedStyle(controls)
					.transitionDuration.split(',')
					.every((part) => part.trim() === '0s')
			).toBe(true);

			const outside = card.parentElement!.parentElement!;
			await page.elementLocator(outside).hover({ position: { x: 2, y: 2 } });
			await expect.poll(() => controls.dataset.controlsState).toBe('hidden');
			expect(card.dataset.splitControlsOpen).toBeUndefined();
			expect(getComputedStyle(original).visibility).toBe('visible');
			expect(getComputedStyle(original).opacity).toBe('1');
			expect(original.getAnimations()).toHaveLength(0);
			expect(getComputedStyle(original).transitionDuration).toBe('0s');
			expect(
				getComputedStyle(controls)
					.transitionDuration.split(',')
					.every((part) => part.trim() === '0s')
			).toBe(true);
		} finally {
			await session.send('Emulation.setEmulatedMedia', { features: [] });
		}
	});

	it('snaps split motion when the manual reduce-motion attribute is enabled', async () => {
		document.documentElement.dataset.reduceMotion = 'true';
		try {
			const screen = await render(ColorblindHarness, {
				hex: '2274a5',
				mode: 'protanopia'
			});
			const card = cardOf(screen.container);
			const bottomPath = surfaceOf(card).querySelectorAll<SVGPathElement>('path')[1];
			const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
			expect(
				seconds(getComputedStyle(bottomPath).transitionDuration).every((part) => part === 0)
			).toBe(true);
			await screen.rerender({ hex: '2274a5', mode: 'achromatopsia' });
			expect(getComputedStyle(bottomPath).fill).toBe('rgb(102, 102, 102)');
			expect(bottomPath.getAnimations()).toHaveLength(0);
			const simulatedCode = card.querySelector<HTMLElement>(
				'[data-split-part="simulated"] .material-color-code'
			)!;
			expect(getComputedStyle(simulatedCode).animationName).toBe('none');
			expect(getComputedStyle(simulatedCode).opacity).toBe('1');

			await page.elementLocator(card).hover();
			const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
			await expect.poll(() => controls.dataset.controlsState).toBe('open');
			expect(getComputedStyle(original).visibility).toBe('hidden');
			expect(getComputedStyle(original).opacity).toBe('0');
			const outside = card.parentElement!.parentElement!;
			await page.elementLocator(outside).hover({ position: { x: 2, y: 2 } });
			await expect.poll(() => controls.dataset.controlsState).toBe('hidden');
			expect(getComputedStyle(original).visibility).toBe('visible');
			expect(getComputedStyle(original).opacity).toBe('1');
			expect(original.getAnimations()).toHaveLength(0);
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}
	});
});

async function assertSplitControlsPlacement(size: { width: string; height: string }) {
	const screen = await render(ColorblindHarness, {
		hex: '2274a5',
		mode: 'protanopia',
		locked: false,
		...size
	});
	const card = cardOf(screen.container);
	let cardBox = card.getBoundingClientRect();
	const height = cardBox.height;
	const halfHeight = (height - 8) / 2;
	const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
	expect(controls.dataset.controlsState).toBe('hidden');
	expect(card.dataset.splitControlsOpen).toBeUndefined();
	const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
	const simulated = card.querySelector<HTMLElement>('[data-split-part="simulated"]')!;
	expect(getComputedStyle(original).visibility).toBe('visible');
	const originalOffsetBefore = original.getBoundingClientRect().top - cardBox.top;

	await page.elementLocator(card).hover();
	await expect.poll(() => controls.dataset.controlsState).toBe('open');
	await expect.poll(() => card.dataset.splitControlsOpen).toBe('true');
	cardBox = card.getBoundingClientRect();
	const controlsBox = controls.getBoundingClientRect();
	expect(Math.round(controlsBox.width)).toBe(58);
	expect(Math.round(controlsBox.height)).toBe(212);
	expect(controlsBox.top - cardBox.top).toBeCloseTo(0.25 * height - 108, 0);
	expect(controlsBox.left + controlsBox.width / 2).toBeCloseTo(cardBox.left + cardBox.width / 2, 0);
	expect(controlsBox.top - cardBox.top).toBeGreaterThan(43);
	expect(controlsBox.top - cardBox.top).toBeGreaterThan(36);
	expect(controlsBox.bottom - cardBox.top).toBeLessThan(halfHeight);
	expect(getComputedStyle(controls).zIndex).toBe('20');

	expect(getComputedStyle(original).visibility).toBe('hidden');
	const originalPrefix = original.querySelector<HTMLElement>('.sr-only')!;
	expect(getComputedStyle(originalPrefix).visibility).toBe('hidden');
	const originalBoxHidden = original.getBoundingClientRect();
	const originalOffsetHidden = originalBoxHidden.top - cardBox.top;
	expect(originalOffsetHidden).toBeCloseTo(originalOffsetBefore, 1);
	expect(originalBoxHidden.height).toBeGreaterThan(0);
	const originalButton = original.querySelector<HTMLButtonElement>('button')!;
	originalButton.focus();
	expect(document.activeElement).not.toBe(originalButton);

	expect(getComputedStyle(simulated).visibility).toBe('visible');
	const simulatedCode = simulated.querySelector<HTMLElement>('.material-color-code')!;
	const simulatedBox = simulatedCode.getBoundingClientRect();
	expect(simulatedBox.top + simulatedBox.height / 2).toBeCloseTo(cardBox.top + height * 0.75, 0);

	const outside = card.parentElement!.parentElement!;
	(document.activeElement as HTMLElement | null)?.blur();
	await page.elementLocator(outside).hover({ position: { x: 2, y: 2 } });
	await expect.poll(() => controls.dataset.controlsState).toBe('hidden');
	await expect.poll(() => card.dataset.splitControlsOpen).toBeUndefined();
	expect(getComputedStyle(original).visibility).toBe('visible');
	originalButton.focus();
	expect(document.activeElement).toBe(originalButton);
	originalButton.blur();
}

async function assertSplitPickerOpen(size: { width: string; height: string }) {
	const onCopyHex = vi.fn();
	const screen = await render(ColorblindHarness, {
		hex: '2274a5',
		mode: 'protanopia',
		onCopyHex,
		...size
	});
	const card = cardOf(screen.container);
	const height = card.getBoundingClientRect().height;
	const halfHeight = (height - 8) / 2;
	await page.elementLocator(card).hover();
	card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
	await expect.poll(() => card.querySelector('[data-picker-frame]') !== null).toBe(true);
	const cardBox = card.getBoundingClientRect();
	expect(card.dataset.view).toBe('split');
	expect(card.dataset.pickerOpen).toBe('true');
	expect(card.dataset.splitControlsOpen).toBeUndefined();
	expect(card.querySelector('.material-swatch-controls')).toBeNull();
	expect(arrowOf(card)).toBeNull();

	const original = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
	const simulated = card.querySelector<HTMLElement>('[data-split-part="simulated"]')!;
	expect(card.querySelectorAll('[data-split-part]')).toHaveLength(2);
	expect(getComputedStyle(original).visibility).toBe('hidden');
	expect(getComputedStyle(simulated).visibility).toBe('visible');
	const originalButton = original.querySelector<HTMLButtonElement>('button')!;
	originalButton.focus();
	expect(document.activeElement).not.toBe(originalButton);
	const simulatedCode = simulated.querySelector<HTMLElement>('.material-color-code')!;
	const simulatedBox = simulatedCode.getBoundingClientRect();
	expect(simulatedBox.top + simulatedBox.height / 2).toBeCloseTo(cardBox.top + height * 0.75, 0);
	const simulatedButton = simulated.querySelector<HTMLButtonElement>('button')!;
	simulatedButton.click();
	expect(onCopyHex).toHaveBeenLastCalledWith('#5d6fa8');

	const frame = card.querySelector<HTMLElement>('[data-picker-frame]')!;
	expect(frame.querySelector('button[aria-label="Close colour picker"]')).toBeNull();
	const picker = frame.querySelector<HTMLElement>('.material-picker-card')!;
	const pickerBox = picker.getBoundingClientRect();
	expect(pickerBox.left + pickerBox.width / 2).toBeCloseTo(cardBox.left + cardBox.width / 2, 0);
	expect(pickerBox.top + pickerBox.height / 2).toBeCloseTo(cardBox.top + halfHeight / 2, 0);
	expect(pickerBox.top).toBeGreaterThanOrEqual(cardBox.top);
	expect(pickerBox.bottom).toBeLessThanOrEqual(cardBox.top + halfHeight - ROUND_NOTCH_DEPTH);
	expect(pickerBox.bottom).toBeLessThanOrEqual(cardBox.top + halfHeight);
	expect(card.textContent).not.toContain('Cloisonné');

	const surface = surfaceOf(card);
	const paths = Array.from(surface.querySelectorAll('path'));
	expect(paths).toHaveLength(2);
	const surfaceWidth = Math.round(cardBox.width);
	const roundCenterX = surfaceWidth / 2;
	const roundTipY = halfHeight - ROUND_NOTCH_DEPTH;
	expect(paths[0].getAttribute('d')).toContain(`${roundCenterX} ${roundTipY}`);
	expect(paths[0].getAttribute('d')).not.toContain(`V ${halfHeight - 14.5}`);
	expect(paths[1].getAttribute('d')).toBe(
		splitSwatchPath({ width: surfaceWidth, height: halfHeight, side: 'bottom', facing: 'round' })
	);

	const close = screen.getByRole('button', { name: 'Close colour picker' });
	const closeElement = close.element() as HTMLButtonElement;
	expect(card.querySelectorAll('button[aria-label="Close colour picker"]')).toHaveLength(1);
	expect(closeElement.closest('[data-overlay-tone]')).toBeNull();
	const closeBox = closeElement.getBoundingClientRect();
	expect(closeBox.width).toBeCloseTo(46, 0);
	expect(closeBox.height).toBeCloseTo(46, 0);
	expect(SPLIT_ROUND_NOTCH_RADIUS - closeBox.width / 2).toBeCloseTo(16, 0);
	expect(closeBox.left + closeBox.width / 2).toBeCloseTo(cardBox.left + cardBox.width / 2, 0);
	expect(closeBox.top + closeBox.height / 2).toBeCloseTo(cardBox.top + height / 2, 0);
	expect(closeBox.top).toBeGreaterThan(pickerBox.bottom);
	await page.elementLocator(closeElement).hover();
	await expect.element(page.getByRole('tooltip')).toHaveTextContent('Close colour picker');
	expect(card.querySelectorAll('[title]')).toHaveLength(0);

	await close.click();
	await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
	await expect.poll(() => card.dataset.pickerOpen).toBeUndefined();
	await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Edit');
	expect(arrowOf(card)).not.toBeNull();
	const restoredPaths = Array.from(surfaceOf(card).querySelectorAll('path'));
	expect(restoredPaths[0].getAttribute('d')).toContain(`V ${halfHeight - 14.5}`);
	expect(restoredPaths[0].getAttribute('d')).not.toContain(`${roundCenterX} ${roundTipY}`);
	expect(restoredPaths[1].getAttribute('d')).toBe(
		splitSwatchPath({ width: surfaceWidth, height: halfHeight, side: 'bottom' })
	);
	const restoredOriginal = card.querySelector<HTMLElement>('[data-split-part="original"]')!;
	const outside = card.parentElement!.parentElement!;
	(document.activeElement as HTMLElement | null)?.blur();
	await page.elementLocator(outside).hover({ position: { x: 2, y: 2 } });
	await expect.poll(() => card.dataset.splitControlsOpen).toBeUndefined();
	expect(getComputedStyle(restoredOriginal).visibility).toBe('visible');
}
