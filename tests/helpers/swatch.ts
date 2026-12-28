import { CONTRAST_DRAG_MIME, type ContrastTarget } from '#lib/palette/contrast-selection';

export function cards(container: HTMLElement): HTMLElement[] {
	return Array.from(container.querySelectorAll<HTMLElement>('[role="listitem"]'));
}

export function cardOf(container: HTMLElement): HTMLElement {
	return container.querySelector<HTMLElement>('[role="listitem"]')!;
}

export function pathOf(card: HTMLElement): string {
	return card.querySelector('svg[viewBox] path')?.getAttribute('d') ?? '';
}

export function hasTooltipText(text: string): boolean {
	return Array.from(document.querySelectorAll('[role="tooltip"]')).some(
		(tooltip) => tooltip.textContent?.trim() === text
	);
}

export function controlsOf(card: HTMLElement): HTMLElement {
	return card.querySelector<HTMLElement>('.material-swatch-controls')!;
}

export function actionsOf(card: HTMLElement): HTMLElement {
	return card.querySelector<HTMLElement>('.material-swatch-actions')!;
}

export function dragHandleOf(card: HTMLElement): HTMLElement {
	return card.querySelector<HTMLElement>('[aria-label="Drag"]')!;
}

export function contrastButtonOf(card: HTMLElement): HTMLButtonElement {
	return card.querySelector<HTMLButtonElement>('button[aria-label="Check contrast"]')!;
}

export function pillOf(card: HTMLElement): HTMLElement {
	return card.querySelector<HTMLElement>('.material-contrast-pill')!;
}

export function contrastBadgeOf(card: HTMLElement, target: ContrastTarget): HTMLButtonElement {
	return card.querySelector<HTMLButtonElement>(`[data-target="${target}"]`)!;
}

export function contrastHintOf(card: HTMLElement): HTMLElement | null {
	return card.querySelector<HTMLElement>('[data-contrast-hint]');
}

export function shadesToggleOf(card: HTMLElement): HTMLButtonElement {
	return card.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
}

export function shadesViewOf(card: HTMLElement): HTMLElement {
	return card.querySelector<HTMLElement>('[data-shades-view]')!;
}

export function shadeRowsOf(card: HTMLElement): HTMLButtonElement[] {
	return Array.from(card.querySelectorAll<HTMLButtonElement>('[data-shade-row]'));
}

export function selectedShadeRowOf(card: HTMLElement): HTMLButtonElement {
	return card.querySelector<HTMLButtonElement>('[data-shade-row][data-selected="true"]')!;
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

export function dragStart(card: HTMLElement) {
	const button = contrastButtonOf(card);
	const transfer = new DataTransfer();
	button.dispatchEvent(
		new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: transfer })
	);
	return { button, transfer };
}
