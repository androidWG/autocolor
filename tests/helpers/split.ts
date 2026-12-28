import { expect, vi } from 'vitest';
import { page } from 'vitest/browser';
import type { ContrastSwatchView } from '#lib/palette/contrast';
import { CONTRAST_DRAG_MIME } from '#lib/palette/contrast-selection';
import type { TweakValues } from '#lib/color/tweak';
import { tweakPreviewPalette } from '#lib/palette/tweak';
import { SPLIT_ROUND_NOTCH_RADIUS, SPLIT_SWATCH_GAP, splitSwatchPath } from '#lib/ui/notch';

export const TWEAK_SPLIT_VALUES: TweakValues = {
	hue: 30,
	saturation: -20,
	brightness: 10,
	temperature: 40
};

export function tweakSplitPreviewHex(
	hex = '2274a5',
	locked = false,
	tweak: TweakValues = TWEAK_SPLIT_VALUES
): string {
	return tweakPreviewPalette([hex], [locked], tweak)[0].previewHex;
}

export const SPLIT_SIZES = [
	{ label: 'Figma 250×774 card size', width: '250px', height: '774px' },
	{ label: '946px app card height', width: '277px', height: '946px' }
] as const;

const ROUND_NOTCH_DEPTH = SPLIT_ROUND_NOTCH_RADIUS - SPLIT_SWATCH_GAP / 2;

export interface SplitHarnessOptions {
	hex?: string;
	locked?: boolean;
	disabled?: boolean;
	contrast?: ContrastSwatchView | null;
	contrastDrag?: 'out' | 'in' | null;
	theme?: 'light' | 'dark';
	width?: string;
	height?: string;
	index?: number;
	total?: number;
	onCopyHex?: (hex: string) => void;
	onToggleLock?: (locked: boolean) => void;
	onRemove?: () => void;
	onAdd?: () => void;
	onMove?: (from: number, to: number) => void;
	onHexChange?: (hex: string) => void;
	onContrastSelect?: () => void;
	onContrastDragStart?: () => void;
	onContrastDragEnd?: () => void;
	onContrastDragOver?: () => void;
	onContrastDragLeave?: () => void;
	onContrastDrop?: () => void;
}

export interface SplitLocator {
	element: () => Element;
	click: () => Promise<void>;
	fill: (value: string) => Promise<void>;
}

export interface SplitScreen {
	container: HTMLElement;
	getByRole: (role: string, options?: { name?: string | RegExp }) => SplitLocator;
	getByLabelText: (text: string | RegExp) => SplitLocator;
}

export interface SplitRender extends SplitScreen {
	rerender: (options: SplitHarnessOptions) => Promise<void>;
}

export interface SplitVariant {
	kind: 'colorblind' | 'tweak';
	bottomPart: 'simulated' | 'preview';
	bottomHex: string;
	bottomPrefix: string;
	render: (options?: SplitHarnessOptions) => Promise<SplitRender>;
}

export function cardOf(container: HTMLElement): HTMLElement {
	return container.querySelector<HTMLElement>('[role="listitem"]')!;
}

export function surfaceOf(card: HTMLElement): SVGSVGElement {
	return card.querySelector<SVGSVGElement>('svg[viewBox]')!;
}

export function arrowOf(card: HTMLElement): SVGSVGElement | null {
	return card.querySelector<SVGSVGElement>('svg[viewBox="0 0 16 36"]');
}

export function partsOf(card: HTMLElement): HTMLElement[] {
	return Array.from(card.querySelectorAll<HTMLElement>('[data-split-part]'));
}

export function partOf(card: HTMLElement, part: string): HTMLElement {
	return card.querySelector<HTMLElement>(`[data-split-part="${part}"]`)!;
}

export function codesOf(card: HTMLElement): string[] {
	return Array.from(card.querySelectorAll<HTMLElement>('.material-color-code')).map(
		(code) => code.textContent?.trim() ?? ''
	);
}

export function splitPaths(card: HTMLElement): SVGPathElement[] {
	return Array.from(surfaceOf(card).querySelectorAll<SVGPathElement>('path'));
}

export function copyButtonOf(part: HTMLElement): HTMLButtonElement {
	return part.querySelector<HTMLButtonElement>('button')!;
}

export function pickerFrameOf(card: HTMLElement): HTMLElement {
	return card.querySelector<HTMLElement>('[data-picker-frame]')!;
}

export function contrastTransfer(source = 0): DataTransfer {
	const transfer = new DataTransfer();
	transfer.setData('text/plain', String(source));
	transfer.setData(CONTRAST_DRAG_MIME, String(source));
	return transfer;
}

export function plainTransfer(source = 2): DataTransfer {
	const transfer = new DataTransfer();
	transfer.setData('text/plain', String(source));
	return transfer;
}

export function seconds(value: string): number[] {
	return value.split(',').map((part) => Number.parseFloat(part.trim()));
}

export function nextAnimationFrame(): Promise<void> {
	return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

export function splitAnimations(card: HTMLElement): Animation[] {
	return Array.from(
		card.querySelectorAll<HTMLElement | SVGElement>('.motion-split-fill, .motion-split-label')
	).flatMap((element) => element.getAnimations());
}

export function pauseAnimations(animations: Animation[], time: number): void {
	for (const animation of animations) {
		animation.pause();
		animation.currentTime = time;
	}
}

export function cancelAnimations(animations: Animation[]): void {
	for (const animation of animations) animation.cancel();
}

export async function hoverCard(card: HTMLElement): Promise<void> {
	await page.elementLocator(card).hover();
}

export async function hoverOutside(card: HTMLElement): Promise<void> {
	(document.activeElement as HTMLElement | null)?.blur();
	const outside = card.closest<HTMLElement>('[data-theme]') ?? document.body;
	await page.elementLocator(outside).hover({ position: { x: 2, y: 2 } });
}

function pickerFrameSettled(card: HTMLElement): boolean {
	const frame = card.querySelector<HTMLElement>('[data-picker-frame]');
	if (!frame || frame.dataset.pickerState !== 'open' || frame.inert) return false;
	return frame
		.getAnimations({ subtree: true })
		.every((animation) => animation.playState === 'finished' || animation.playState === 'idle');
}

export async function openSplitPicker(card: HTMLElement): Promise<HTMLElement> {
	await hoverCard(card);
	const edit = card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!;
	await page.elementLocator(edit).click();
	await expect.poll(() => card.querySelector('[data-picker-frame]') !== null).toBe(true);
	await expect.poll(() => pickerFrameSettled(card), { timeout: 5000 }).toBe(true);
	return pickerFrameOf(card);
}

export async function assertSplitControlsPlacement(
	variant: SplitVariant,
	size: { width: string; height: string }
): Promise<void> {
	const screen = await variant.render({ hex: '2274a5', locked: false, ...size });
	const card = cardOf(screen.container);
	let cardBox = card.getBoundingClientRect();
	const halfHeight = (cardBox.height - SPLIT_SWATCH_GAP) / 2;
	const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
	expect(controls.dataset.controlsState).toBe('hidden');
	expect(card.dataset.splitControlsOpen).toBeUndefined();
	const original = partOf(card, 'original');
	const bottom = partOf(card, variant.bottomPart);
	expect(getComputedStyle(original).visibility).toBe('visible');
	expect(getComputedStyle(bottom).visibility).toBe('visible');
	const originalOffsetBefore = original.getBoundingClientRect().top - cardBox.top;

	await hoverCard(card);
	await expect.poll(() => controls.dataset.controlsState).toBe('open');
	await expect.poll(() => card.dataset.splitControlsOpen).toBe('true');
	await expect
		.poll(() =>
			Math.round(original.getBoundingClientRect().top - controls.getBoundingClientRect().bottom)
		)
		.toBe(24);
	cardBox = card.getBoundingClientRect();
	const controlsBox = controls.getBoundingClientRect();
	expect(controlsBox.left + controlsBox.width / 2).toBeCloseTo(cardBox.left + cardBox.width / 2, 0);
	expect(controlsBox.top).toBeGreaterThan(cardBox.top);
	expect(controlsBox.bottom).toBeLessThan(cardBox.top + halfHeight);

	expect(getComputedStyle(original).visibility).toBe('visible');
	const originalPrefix = original.querySelector<HTMLElement>('.sr-only')!;
	expect(getComputedStyle(originalPrefix).visibility).toBe('visible');
	const originalButton = copyButtonOf(original);
	originalButton.focus();
	expect(document.activeElement).toBe(originalButton);
	originalButton.blur();
	expect(getComputedStyle(bottom).visibility).toBe('visible');
	const bottomCode = bottom.querySelector<HTMLElement>('.material-color-code')!;
	const bottomBox = bottomCode.getBoundingClientRect();
	expect(bottomBox.top + bottomBox.height / 2).toBeGreaterThan(cardBox.top + halfHeight);
	expect(bottomBox.top + bottomBox.height / 2).toBeLessThan(cardBox.bottom);

	await hoverOutside(card);
	await expect.poll(() => controls.dataset.controlsState).toBe('hidden');
	await expect.poll(() => card.dataset.splitControlsOpen).toBeUndefined();
	expect(getComputedStyle(original).visibility).toBe('visible');
	expect(original.getBoundingClientRect().top - card.getBoundingClientRect().top).toBeCloseTo(
		originalOffsetBefore,
		1
	);
	originalButton.focus();
	expect(document.activeElement).toBe(originalButton);
	originalButton.blur();
}

export async function assertSplitLockedRest(
	variant: SplitVariant,
	sizes: ReadonlyArray<{ width: string; height: string }>
): Promise<void> {
	for (const size of sizes) {
		const screen = await variant.render({
			hex: '2274a5',
			locked: true,
			...size
		});
		const card = cardOf(screen.container);
		const cardBox = card.getBoundingClientRect();
		const halfHeight = (cardBox.height - SPLIT_SWATCH_GAP) / 2;
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(controls.dataset.controlsState).toBe('locked-rest');
		const box = controls.getBoundingClientRect();
		expect(box.left + box.width / 2).toBeCloseTo(cardBox.left + cardBox.width / 2, 0);
		expect(box.top).toBeGreaterThan(cardBox.top);
		expect(box.bottom).toBeLessThan(cardBox.top + halfHeight);
		const original = partOf(card, 'original');
		const bottom = partOf(card, variant.bottomPart);
		expect(card.dataset.splitControlsOpen).toBeUndefined();
		expect(getComputedStyle(original).visibility).toBe('visible');
		expect(getComputedStyle(bottom).visibility).toBe('visible');

		await hoverCard(card);
		await expect.poll(() => controls.dataset.controlsState).toBe('open');
		await expect.poll(() => card.dataset.splitControlsOpen).toBe('true');
		expect(getComputedStyle(original).visibility).toBe('visible');
		expect(getComputedStyle(bottom).visibility).toBe('visible');
		await expect
			.poll(() =>
				Math.round(original.getBoundingClientRect().top - controls.getBoundingClientRect().bottom)
			)
			.toBe(24);

		await hoverOutside(card);
		await expect.poll(() => controls.dataset.controlsState).toBe('locked-rest');
		await expect.poll(() => card.dataset.splitControlsOpen).toBeUndefined();
		expect(getComputedStyle(original).visibility).toBe('visible');
		expect(getComputedStyle(bottom).visibility).toBe('visible');
	}
}

export async function assertSplitPickerOpen(
	variant: SplitVariant,
	size: { width: string; height: string }
): Promise<void> {
	const onCopyHex = vi.fn();
	const screen = await variant.render({ hex: '2274a5', onCopyHex, ...size });
	const card = cardOf(screen.container);
	const cardBox = card.getBoundingClientRect();
	const halfHeight = (cardBox.height - SPLIT_SWATCH_GAP) / 2;
	const closedPaths = splitPaths(card);
	expect(closedPaths).toHaveLength(2);
	const closedTop = closedPaths[0].getAttribute('d');
	const closedBottom = closedPaths[1].getAttribute('d');

	await openSplitPicker(card);
	const box = card.getBoundingClientRect();
	expect(card.dataset.view).toBe('split');
	expect(card.dataset.pickerOpen).toBe('true');
	expect(card.dataset.splitControlsOpen).toBeUndefined();
	expect(card.querySelector('.material-swatch-controls')).toBeNull();
	expect(arrowOf(card)).toBeNull();

	const original = partOf(card, 'original');
	const bottom = partOf(card, variant.bottomPart);
	expect(partsOf(card).map((part) => part.dataset.splitPart)).toEqual([
		'original',
		variant.bottomPart
	]);
	expect(card.querySelectorAll('[data-split-part]')).toHaveLength(2);
	expect(card.querySelectorAll('.material-color-code')).toHaveLength(2);
	expect(getComputedStyle(original).visibility).toBe('hidden');
	expect(getComputedStyle(bottom).visibility).toBe('visible');
	const originalButton = copyButtonOf(original);
	originalButton.focus();
	expect(document.activeElement).not.toBe(originalButton);
	const bottomButton = copyButtonOf(bottom);
	bottomButton.focus();
	expect(document.activeElement).toBe(bottomButton);
	bottomButton.blur();
	expect(bottom.querySelectorAll('.material-color-code')).toHaveLength(1);
	const bottomCode = bottom.querySelector<HTMLElement>('.material-color-code')!;
	const bottomBox = bottomCode.getBoundingClientRect();
	expect(bottomBox.top + bottomBox.height / 2).toBeGreaterThan(box.top + halfHeight);
	expect(bottomBox.top + bottomBox.height / 2).toBeLessThan(box.bottom);
	bottomButton.click();
	expect(onCopyHex).toHaveBeenLastCalledWith(`#${variant.bottomHex}`);

	const frame = pickerFrameOf(card);
	expect(frame.querySelector('.material-color-code')).toBeNull();
	expect(frame.querySelector('button[aria-label="Close colour picker"]')).toBeNull();
	expect(getComputedStyle(frame).paddingTop).toBe('40px');
	const picker = frame.querySelector<HTMLElement>('.material-picker-card')!;
	const pickerBox = picker.getBoundingClientRect();
	expect(pickerBox.left + pickerBox.width / 2).toBeCloseTo(box.left + box.width / 2, 0);
	expect(pickerBox.top + pickerBox.height / 2).toBeCloseTo(box.top + halfHeight / 2, 0);
	expect(pickerBox.top).toBeGreaterThanOrEqual(box.top);
	expect(pickerBox.bottom).toBeLessThanOrEqual(box.top + halfHeight - ROUND_NOTCH_DEPTH);
	expect(card.textContent).not.toContain('Cloisonné');

	const surfaceWidth = Math.round(box.width);
	const paths = splitPaths(card);
	expect(paths).toHaveLength(2);
	const openTop = paths[0].getAttribute('d');
	const openBottom = paths[1].getAttribute('d');
	expect(openTop).not.toBe(closedTop);
	expect(openBottom).toBe(
		splitSwatchPath({ width: surfaceWidth, height: halfHeight, side: 'bottom', facing: 'round' })
	);
	expect(openBottom).not.toBe(closedBottom);

	const close = screen.getByRole('button', { name: 'Close colour picker' });
	const closeElement = close.element() as HTMLButtonElement;
	expect(card.querySelectorAll('button[aria-label="Close colour picker"]')).toHaveLength(1);
	expect(closeElement.closest('[data-overlay-tone]')).toBeNull();
	const closeBox = closeElement.getBoundingClientRect();
	expect(closeBox.left + closeBox.width / 2).toBeCloseTo(box.left + box.width / 2, 0);
	expect(closeBox.top + closeBox.height / 2).toBeCloseTo(box.top + box.height / 2, 0);
	expect(closeBox.top).toBeGreaterThan(pickerBox.bottom);
	await page.elementLocator(closeElement).hover();
	await expect.element(page.getByRole('tooltip')).toHaveTextContent('Close colour picker');
	expect(card.querySelectorAll('[title]')).toHaveLength(0);

	await close.click();
	await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
	await expect.poll(() => card.dataset.pickerOpen).toBeUndefined();
	await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Edit');
	expect(arrowOf(card)).not.toBeNull();
	const restoredPaths = splitPaths(card);
	expect(restoredPaths[0].getAttribute('d')).not.toBe(openTop);
	expect(restoredPaths[1].getAttribute('d')).toBe(closedBottom);
	const restoredOriginal = partOf(card, 'original');
	const restoredBottom = partOf(card, variant.bottomPart);
	await expect.poll(() => getComputedStyle(restoredOriginal).visibility).toBe('visible');
	await expect.poll(() => getComputedStyle(restoredBottom).visibility).toBe('visible');
	await expect.poll(() => getComputedStyle(restoredOriginal).opacity).toBe('1');
	await expect.poll(() => getComputedStyle(restoredBottom).opacity).toBe('1');
	await hoverOutside(card);
	await expect.poll(() => card.dataset.splitControlsOpen).toBeUndefined();
	expect(getComputedStyle(restoredOriginal).visibility).toBe('visible');
	copyButtonOf(restoredOriginal).click();
	expect(onCopyHex).toHaveBeenLastCalledWith('#2274a5');
	copyButtonOf(restoredBottom).click();
	expect(onCopyHex).toHaveBeenLastCalledWith(`#${variant.bottomHex}`);
}

export async function assertSplitPickerShortViewport(variant: SplitVariant): Promise<void> {
	const screen = await variant.render({
		hex: '2274a5',
		width: '277px',
		height: '622px'
	});
	const card = cardOf(screen.container);
	const cardBox = card.getBoundingClientRect();
	const halfHeight = (cardBox.height - SPLIT_SWATCH_GAP) / 2;
	await openSplitPicker(card);
	await page.getByRole('button', { name: 'Colour format Hex' }).click();
	await page.getByRole('menuitemradio', { name: 'CMYK' }).click();
	await expect.element(page.getByRole('textbox', { name: 'Edit Cyan' })).toBeVisible();
	const picker = card.querySelector<HTMLElement>('.material-picker-card')!;
	const pickerBox = picker.getBoundingClientRect();
	expect(pickerBox.top).toBeGreaterThanOrEqual(cardBox.top);
	expect(pickerBox.bottom).toBeLessThanOrEqual(cardBox.top + halfHeight - ROUND_NOTCH_DEPTH);
	expect(pickerBox.top + pickerBox.height / 2).toBeCloseTo(cardBox.top + halfHeight / 2, 0);
	const closeBox = card
		.querySelector<HTMLElement>('button[aria-label="Close colour picker"]')!
		.getBoundingClientRect();
	expect(closeBox.top).toBeGreaterThan(pickerBox.bottom);
	const sliders = picker.querySelector<HTMLElement>('.material-picker-sliders')!;
	expect(sliders.scrollHeight).toBeGreaterThan(sliders.clientHeight);
	expect(card.querySelectorAll('[title]')).toHaveLength(0);
}
