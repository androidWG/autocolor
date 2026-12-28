import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { colorblindSplitPalette } from '#lib/palette/colorblind';
import { contrastViewFor } from '#lib/palette/contrast';
import { tweakPreviewPalette } from '#lib/palette/tweak';
import { overlayToneFor } from '#lib/state/overlay';
import ColorblindHarness from './helpers/ColorblindHarness.svelte';
import TweakHarness from './helpers/TweakHarness.svelte';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import {
	SPLIT_SIZES,
	TWEAK_SPLIT_VALUES,
	assertSplitControlsPlacement,
	assertSplitLockedRest,
	assertSplitPickerOpen,
	assertSplitPickerShortViewport,
	arrowOf,
	cardOf,
	codesOf,
	contrastTransfer,
	copyButtonOf,
	hoverCard,
	hoverOutside,
	openSplitPicker,
	partOf,
	partsOf,
	pickerFrameOf,
	plainTransfer,
	splitPaths,
	surfaceOf,
	tweakSplitPreviewHex,
	type SplitHarnessOptions,
	type SplitRender,
	type SplitVariant
} from './helpers/split';
import '../src/routes/layout.css';

const COLORBLIND_DEFAULTS = { hex: '2274a5', mode: 'protanopia' } as const;

const colorblindModel = colorblindSplitPalette(['2274a5'], 'protanopia')[0];
const tweakModel = tweakPreviewPalette(['2274a5'], [false], TWEAK_SPLIT_VALUES)[0];

async function renderColorblind(options: SplitHarnessOptions = {}): Promise<SplitRender> {
	const screen = await render(ColorblindHarness, { ...COLORBLIND_DEFAULTS, ...options });
	return {
		container: screen.container,
		getByRole: (role, opts) => screen.getByRole(role, opts),
		getByLabelText: (text) => screen.getByLabelText(text),
		rerender: async (next) => {
			await screen.rerender({ ...COLORBLIND_DEFAULTS, ...next });
		}
	};
}

async function renderTweak(options: SplitHarnessOptions = {}): Promise<SplitRender> {
	const screen = await render(TweakHarness, {
		hex: '2274a5',
		tweakValues: TWEAK_SPLIT_VALUES,
		...options
	});
	return {
		container: screen.container,
		getByRole: (role, opts) => screen.getByRole(role, opts),
		getByLabelText: (text) => screen.getByLabelText(text),
		rerender: async (next) => {
			await screen.rerender({
				hex: '2274a5',
				tweakValues: TWEAK_SPLIT_VALUES,
				...next
			});
		}
	};
}

const variants: SplitVariant[] = [
	{
		kind: 'colorblind',
		bottomPart: 'simulated',
		bottomHex: colorblindModel.simulatedHex,
		bottomPrefix: 'Simulated: Protanopia',
		render: renderColorblind
	},
	{
		kind: 'tweak',
		bottomPart: 'preview',
		bottomHex: tweakSplitPreviewHex('2274a5'),
		bottomPrefix: 'Preview',
		render: renderTweak
	}
];

describe('shared split chrome', () => {
	for (const variant of variants) {
		describe(`${variant.kind} split`, () => {
			it('renders two split fills, transparent codes, prefixes, copy buttons and arrow', async () => {
				const screen = await variant.render();
				const card = cardOf(screen.container);
				expect(card.dataset.view).toBe('split');
				expect(card.dataset.contrastDrag).toBeUndefined();
				expect(card.dataset.splitControlsOpen).toBeUndefined();
				expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');

				const surface = surfaceOf(card);
				expect(surface.getAttribute('aria-hidden')).toBe('true');
				expect(surface.getAttribute('focusable')).toBe('false');
				const paths = splitPaths(card);
				expect(paths).toHaveLength(2);
				expect(paths[0].getAttribute('fill')).toBe('#2274a5');
				expect(paths[1].getAttribute('fill')).toBe(`#${variant.bottomHex}`);
				expect(codesOf(card)).toEqual(['2274A5', variant.bottomHex.toUpperCase()]);
				for (const code of card.querySelectorAll<HTMLElement>('.material-color-code')) {
					expect(code.dataset.variant).toBe('transparent');
					const style = getComputedStyle(code);
					expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
					expect(style.boxShadow).toBe('none');
				}

				const original = partOf(card, 'original');
				const bottom = partOf(card, variant.bottomPart);
				expect(partsOf(card).map((part) => part.dataset.splitPart)).toEqual([
					'original',
					variant.bottomPart
				]);
				const originalPrefix = original.querySelector<HTMLElement>('.sr-only')!;
				const bottomPrefix = bottom.querySelector<HTMLElement>('.sr-only')!;
				expect(originalPrefix.textContent?.trim()).toBe('Original');
				expect(bottomPrefix.textContent?.trim()).toBe(variant.bottomPrefix);
				expect(originalPrefix.id).not.toBe(bottomPrefix.id);

				const originalButton = copyButtonOf(original);
				const bottomButton = copyButtonOf(bottom);
				expect(originalButton.getAttribute('aria-label')).toBe('Copy #2274a5');
				expect(bottomButton.getAttribute('aria-label')).toBe(`Copy #${variant.bottomHex}`);
				expect(originalButton.getAttribute('aria-describedby')).toBe(originalPrefix.id);
				expect(bottomButton.getAttribute('aria-describedby')).toBe(bottomPrefix.id);
				expect(originalButton.getAttribute('title')).toBeNull();
				expect(bottomButton.getAttribute('title')).toBeNull();
				expect(card.textContent).not.toContain('Cloisonné');

				expect(card.querySelector<HTMLElement>('[data-overlay-tone]')!.dataset.overlayTone).toBe(
					overlayToneFor('2274a5')
				);
				expect(bottom.dataset.overlayTone).toBe(overlayToneFor(variant.bottomHex));

				const arrow = arrowOf(card)!;
				expect(arrow).not.toBeNull();
				expect(arrow.getAttribute('aria-hidden')).toBe('true');
				expect(arrow.getAttribute('focusable')).toBe('false');
				expect(getComputedStyle(arrow).pointerEvents).toBe('none');
				expect(arrow.closest('button')).toBeNull();
				expect(arrow.getAttribute('draggable')).toBeNull();
				expect(card.querySelectorAll('[title]')).toHaveLength(0);
			});

			it('uses app-theme muted ink for the split arrow in dark theme', async () => {
				const screen = await variant.render({ theme: 'dark' });
				const card = cardOf(screen.container);
				expect(getComputedStyle(arrowOf(card)!).color).toBe('rgba(245, 245, 245, 0.5)');
			});

			it('keeps disabled and contrast precedence around split', async () => {
				const modelProp =
					variant.kind === 'colorblind' ? { split: colorblindModel } : { tweak: tweakModel };
				const disabledScreen = await render(SwatchCardHarness, {
					hex: '2274a5',
					disabled: true,
					...modelProp
				});
				let card = cardOf(disabledScreen.container);
				expect(card.dataset.view).toBe('disabled');
				expect(card.querySelector('[data-split-part]')).toBeNull();
				expect(arrowOf(card)).toBeNull();
				expect(splitPaths(card)).toHaveLength(1);

				const contrastModel = contrastViewFor(0, ['2274a5', 'e7eb90'], [0, 1])!;
				const contrastScreen = await render(SwatchCardHarness, {
					hex: '2274a5',
					contrast: contrastModel,
					...modelProp
				});
				card = cardOf(contrastScreen.container);
				expect(card.dataset.view).toBe('contrast');
				expect(card.querySelector('[data-split-part]')).toBeNull();
				expect(arrowOf(card)).toBeNull();
				expect(splitPaths(card)).toHaveLength(1);

				for (const direction of ['out', 'in'] as const) {
					const dragScreen = await render(SwatchCardHarness, {
						hex: '2274a5',
						contrastDrag: direction,
						...modelProp
					});
					card = cardOf(dragScreen.container);
					expect(card.dataset.view).toBe('split');
					expect(card.dataset.contrastDrag).toBeUndefined();
					expect(card.querySelector('.material-contrast-pill')).toBeNull();
					expect(card.querySelector('.motion-contrast-arrow-in')).toBeNull();
					expect(partOf(card, 'original')).not.toBeNull();
					expect(partOf(card, variant.bottomPart)).not.toBeNull();
				}
			});

			it('reuses split hover controls, actions, add bubble, Shades and copy', async () => {
				const onCopyHex = vi.fn();
				const onRemove = vi.fn();
				const onToggleLock = vi.fn();
				const screen = await variant.render({
					hex: '2274a5',
					index: 0,
					total: 3,
					onCopyHex,
					onRemove,
					onToggleLock
				});
				const card = cardOf(screen.container);
				const cardBox = card.getBoundingClientRect();
				const halfHeight = (cardBox.height - 8) / 2;
				const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
				const original = partOf(card, 'original');
				const bottom = partOf(card, variant.bottomPart);
				expect(controls.dataset.controlsState).toBe('hidden');
				expect(card.dataset.splitControlsOpen).toBeUndefined();
				expect(getComputedStyle(original).visibility).toBe('visible');

				await hoverCard(card);
				await expect.poll(() => controls.dataset.controlsState).toBe('open');
				await expect.poll(() => card.dataset.splitControlsOpen).toBe('true');
				const box = controls.getBoundingClientRect();
				expect(box.left + box.width / 2).toBeCloseTo(cardBox.left + cardBox.width / 2, 0);
				expect(box.top).toBeGreaterThan(cardBox.top);
				expect(box.bottom).toBeLessThan(cardBox.top + halfHeight);
				expect(getComputedStyle(original).visibility).toBe('hidden');
				expect(getComputedStyle(bottom).visibility).toBe('visible');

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
				expect(addButton).not.toBeNull();
				await expect.poll(() => getComputedStyle(addButton).opacity).toBe('1');

				copyButtonOf(bottom).click();
				expect(onCopyHex).toHaveBeenLastCalledWith(`#${variant.bottomHex}`);
				copyButtonOf(original).click();
				expect(onCopyHex).toHaveBeenLastCalledWith('#2274a5');
				await page.elementLocator(copyButtonOf(bottom)).hover();
				await expect.element(page.getByRole('tooltip')).toBeVisible();
				await expect.element(page.getByRole('tooltip')).toHaveTextContent('Copy color HEX code');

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
				await hoverCard(card);
				await screen.getByRole('button', { name: 'Lock' }).click();
				expect(onToggleLock).toHaveBeenCalledWith(true);
				await screen.getByRole('button', { name: 'Remove' }).click();
				expect(onRemove).toHaveBeenCalledOnce();
				expect(card.querySelectorAll('[title]')).toHaveLength(0);
			});

			it('keeps the contrast action disabled on split cards', async () => {
				const onContrastSelect = vi.fn();
				const onContrastDragStart = vi.fn();
				const onContrastDragEnd = vi.fn();
				const screen = await variant.render({
					hex: '2274a5',
					onContrastSelect,
					onContrastDragStart,
					onContrastDragEnd
				});
				const card = cardOf(screen.container);
				await hoverCard(card);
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
				await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
			});

			it('ignores contrast drag MIME while reorder drag and keyboard move still work', async () => {
				const onContrastDragOver = vi.fn();
				const onContrastDragLeave = vi.fn();
				const onContrastDrop = vi.fn();
				const onMove = vi.fn();
				const screen = await variant.render({
					hex: '2274a5',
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
				await hoverCard(card);
				const grip = card.querySelector<HTMLElement>('[aria-label="Drag"]')!;
				grip.focus();
				await userEvent.keyboard('{ArrowRight}');
				expect(onMove).toHaveBeenCalledWith(0, 1);
			});

			it('opens the hover outer notch on the top split half while leaving the bottom path unchanged', async () => {
				const screen = await variant.render();
				const card = cardOf(screen.container);
				const topPath = () => splitPaths(card)[0].getAttribute('d') ?? '';
				const bottomPath = () => splitPaths(card)[1].getAttribute('d') ?? '';
				const beforeTop = topPath();
				const beforeBottom = bottomPath();
				await hoverCard(card);
				await expect.poll(() => topPath()).not.toBe(beforeTop);
				expect(bottomPath()).toBe(beforeBottom);
			});

			for (const size of SPLIT_SIZES) {
				it(`keeps split controls placement and original-label hiding at ${size.label}`, async () => {
					await assertSplitControlsPlacement(variant, size);
				});
			}

			it('keeps the split locked-rest circle in the top half and restores the original label', async () => {
				await assertSplitLockedRest(variant, SPLIT_SIZES);
			});

			for (const size of SPLIT_SIZES) {
				it(`keeps the split picker in the top half with the middle round-notch close button at ${size.label}`, async () => {
					await assertSplitPickerOpen(variant, size);
				});
			}

			for (const { theme, hex } of [
				{ theme: 'light', hex: 'e7eb90' },
				{ theme: 'dark', hex: '2274a5' }
			] as const) {
				it(`derives the split picker close button from the ${theme} app theme over a ${overlayToneFor(hex)}-tone swatch`, async () => {
					const screen = await variant.render({ hex, theme });
					const card = cardOf(screen.container);
					await openSplitPicker(card);
					const close = screen.getByRole('button', { name: 'Close colour picker' });
					const closeElement = close.element() as HTMLButtonElement;
					expect(closeElement.dataset.variant).toBe('glass');
					expect(closeElement.dataset.size).toBe('md');
					expect(closeElement.getAttribute('title')).toBeNull();
					expect(closeElement.closest('[data-overlay-tone]')).toBeNull();
					const style = getComputedStyle(closeElement);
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

			it('closes the split picker on Escape or outside pointerdown without leaking Escape', async () => {
				const screen = await variant.render();
				const card = cardOf(screen.container);
				const escapeBubble = vi.fn();
				function onBubble(event: KeyboardEvent) {
					if (event.key === 'Escape') escapeBubble();
				}
				window.addEventListener('keydown', onBubble);
				try {
					await openSplitPicker(card);
					pickerFrameOf(card).focus();
					await userEvent.keyboard('{Escape}');
					await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
					expect(document.activeElement?.getAttribute('aria-label')).toBe('Edit');
					expect(escapeBubble).not.toHaveBeenCalled();
					expect(arrowOf(card)).not.toBeNull();

					await openSplitPicker(card);
					document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
					await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
					expect(escapeBubble).not.toHaveBeenCalled();
					expect(card.querySelectorAll('[title]')).toHaveLength(0);
					await hoverOutside(card);
					await expect.poll(() => card.dataset.splitControlsOpen).toBeUndefined();
					expect(getComputedStyle(partOf(card, 'original')).visibility).toBe('visible');
				} finally {
					window.removeEventListener('keydown', onBubble);
				}
			});

			it('keeps tall split picker formats scrollable inside the top half at a short card height', async () => {
				await assertSplitPickerShortViewport(variant);
			});
		});
	}
});
