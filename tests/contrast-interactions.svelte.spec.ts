import { describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { CONTRAST_DRAG_MIME } from '#lib/palette/contrast-selection';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import PaletteHarness from './helpers/PaletteHarness.svelte';
import '../src/routes/layout.css';

function cards(container: HTMLElement): HTMLElement[] {
	return Array.from(container.querySelectorAll<HTMLElement>('[role="listitem"]'));
}

function pathOf(card: HTMLElement): string {
	return card.querySelector('svg[viewBox] path')?.getAttribute('d') ?? '';
}

function contrastTransfer(source: number): DataTransfer {
	const transfer = new DataTransfer();
	transfer.setData('text/plain', String(source));
	transfer.setData(CONTRAST_DRAG_MIME, String(source));
	return transfer;
}

function dragStart(card: HTMLElement) {
	const button = card.querySelector<HTMLButtonElement>('button[aria-label="Check contrast"]')!;
	const transfer = new DataTransfer();
	button.dispatchEvent(
		new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: transfer })
	);
	return { button, transfer };
}

describe('SwatchCard contrast drag states', () => {
	it('renders the source Drag Out state with a narrow notch, pill, cancel and no hover chrome', async () => {
		const onContrastCancel = vi.fn();
		const onContrastTarget = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: 'e7eb90',
			contrastDrag: 'out',
			onContrastCancel,
			onContrastTarget
		});
		const card = cards(screen.container)[0];
		expect(card.dataset.view).toBe('contrast-drag-out');
		expect(card.dataset.contrastDrag).toBe('out');
		expect(card.getAttribute('aria-disabled')).toBeNull();
		expect(card.querySelector('svg[viewBox] path')!.getAttribute('d')).toContain('V 25');
		const hiddenControls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(hiddenControls).not.toBeNull();
		expect(hiddenControls.dataset.controlsState).toBe('hidden');
		expect(hiddenControls.dataset.controlsInactive).toBe('true');
		expect(hiddenControls.inert).toBe(true);
		expect(hiddenControls.getAttribute('aria-hidden')).toBe('true');
		expect(getComputedStyle(hiddenControls).opacity).toBe('0');
		expect(getComputedStyle(hiddenControls).pointerEvents).toBe('none');
		expect(getComputedStyle(hiddenControls).transitionDuration).toContain('0.24s');

		const hiddenActions = card.querySelector<HTMLElement>(
			'[aria-label="Check contrast"]'
		)!.parentElement!;
		expect(hiddenActions.classList.contains('material-swatch-actions')).toBe(true);
		expect(hiddenActions.dataset.actionsState).toBe('out');
		expect(hiddenActions.getAttribute('aria-hidden')).toBe('true');
		expect(hiddenActions.inert).toBe(true);
		expect(getComputedStyle(hiddenActions).opacity).toBe('0');
		expect(getComputedStyle(hiddenActions).pointerEvents).toBe('none');
		expect(getComputedStyle(hiddenActions).transitionProperty).toContain('opacity');
		expect(getComputedStyle(hiddenActions).transitionProperty).toContain('transform');
		const gripMotion = hiddenActions.querySelector<HTMLElement>('.material-swatch-actions-grip')!;
		expect(getComputedStyle(gripMotion).opacity).toBe('0');
		expect(getComputedStyle(gripMotion).transform).toBe('matrix(1, 0, 0, 1, -12, -36)');
		const contrastMotion = hiddenActions.querySelector<HTMLElement>(
			'.material-swatch-actions-contrast'
		)!;
		expect(getComputedStyle(contrastMotion).opacity).toBe('0');
		expect(getComputedStyle(contrastMotion).transform).toBe('matrix(1, 0, 0, 1, 24, 37)');
		const cancelArrow = card.querySelector<HTMLElement>('.motion-contrast-arrow-in')!;
		expect(cancelArrow).not.toBeNull();
		expect(getComputedStyle(cancelArrow).animationName).toBe('motion-rise-in');
		expect(getComputedStyle(cancelArrow).animationDuration).toBe('0.4s');
		expect(
			card.querySelector('button[aria-label="Add colour between these two colours"]')
		).toBeNull();
		expect(card.querySelector('[data-picker-frame]')).toBeNull();
		expect(card.querySelector('button[aria-label^="Copy #"]')).toBeNull();

		await expect.element(screen.getByRole('group', { name: 'Basic contrast check' })).toBeVisible();
		const blackBadge = screen.getByRole('button', { name: 'Compare with pure black, Pass' });
		const whiteBadge = screen.getByRole('button', { name: 'Compare with pure white, Fail' });
		await expect.element(blackBadge).toBeVisible();
		await expect.element(whiteBadge).toBeVisible();
		expect(blackBadge.element().dataset.target).toBe('black');
		expect(blackBadge.element().dataset.result).toBe('pass');
		expect(whiteBadge.element().dataset.target).toBe('white');
		expect(whiteBadge.element().dataset.result).toBe('fail');
		expect(blackBadge.element().getAttribute('aria-keyshortcuts')).toBe('B');
		expect(whiteBadge.element().getAttribute('aria-keyshortcuts')).toBe('W');
		expect(blackBadge.element().tabIndex).toBe(0);
		expect(whiteBadge.element().tabIndex).toBe(0);
		expect(blackBadge.element().getBoundingClientRect().width).toBe(36);
		expect(blackBadge.element().getBoundingClientRect().height).toBe(36);
		expect(getComputedStyle(blackBadge.element()).backgroundColor).toBe('rgba(0, 0, 0, 0.9)');
		expect(getComputedStyle(whiteBadge.element()).backgroundColor).toBe('rgba(255, 255, 255, 0.9)');
		expect(getComputedStyle(blackBadge.element()).cursor).toBe('copy');
		expect(getComputedStyle(whiteBadge.element()).cursor).toBe('copy');
		expect(blackBadge.element().getAttribute('title')).toBeNull();
		expect(whiteBadge.element().getAttribute('title')).toBeNull();
		expect(card.querySelectorAll('[title]')).toHaveLength(0);

		await page.elementLocator(blackBadge.element()).hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Compare with pure black');
		await page.elementLocator(whiteBadge.element()).hover();
		await expect.element(tooltip).toHaveTextContent('Compare with pure white');

		const pill = card.querySelector<HTMLElement>('.material-contrast-pill')!;
		expect(Math.round(pill.getBoundingClientRect().width)).toBe(146);
		expect(Math.round(pill.getBoundingClientRect().height)).toBe(54);
		expect(Math.round(pill.getBoundingClientRect().top - card.getBoundingClientRect().top)).toBe(
			76
		);
		const pillCenter = pill.getBoundingClientRect().left + pill.getBoundingClientRect().width / 2;
		const cardCenter = card.getBoundingClientRect().left + card.getBoundingClientRect().width / 2;
		expect(Math.abs(pillCenter - cardCenter)).toBeLessThan(1);
		expect(getComputedStyle(pill).backdropFilter).toContain('blur(16px)');
		expect(getComputedStyle(blackBadge.element()).backdropFilter).toBe('none');

		await blackBadge.click();
		expect(onContrastTarget).toHaveBeenLastCalledWith('black');
		await whiteBadge.click();
		expect(onContrastTarget).toHaveBeenLastCalledWith('white');

		const cancel = screen.getByRole('button', { name: 'Cancel' });
		await cancel.click();
		expect(onContrastCancel).toHaveBeenCalledOnce();
	});

	it('disables pill badges at the palette cap', async () => {
		const onContrastTarget = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: 'e7eb90',
			contrastDrag: 'out',
			contrastTargetDisabled: true,
			onContrastTarget
		});
		const blackBadge = screen.getByRole('button', { name: 'Compare with pure black, Pass' });
		const whiteBadge = screen.getByRole('button', { name: 'Compare with pure white, Fail' });
		expect(blackBadge.element().getAttribute('aria-disabled')).toBe('true');
		expect(whiteBadge.element().getAttribute('aria-disabled')).toBe('true');
		expect(getComputedStyle(blackBadge.element()).cursor).toBe('not-allowed');
		expect(getComputedStyle(whiteBadge.element()).cursor).toBe('not-allowed');
		(blackBadge.element() as HTMLButtonElement).click();
		(whiteBadge.element() as HTMLButtonElement).click();
		expect(onContrastTarget).not.toHaveBeenCalled();
	});

	it('accepts contrast drop events on pill badges without bubbling to the card', async () => {
		const onContrastTarget = vi.fn();
		const onContrastDrop = vi.fn();
		const onContrastDragOver = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: 'e7eb90',
			contrastDrag: 'out',
			onContrastTarget,
			onContrastDrop,
			onContrastDragOver
		});
		const card = cards(screen.container)[0];
		const badge = screen.getByRole('button', { name: 'Compare with pure black, Pass' }).element();
		const transfer = contrastTransfer(0);
		const over = new DragEvent('dragover', {
			bubbles: true,
			cancelable: true,
			dataTransfer: transfer
		});
		badge.dispatchEvent(over);
		expect(over.defaultPrevented).toBe(true);
		expect(onContrastDragOver).not.toHaveBeenCalled();
		const drop = new DragEvent('drop', {
			bubbles: true,
			cancelable: true,
			dataTransfer: transfer
		});
		badge.dispatchEvent(drop);
		expect(drop.defaultPrevented).toBe(true);
		expect(onContrastTarget).toHaveBeenCalledWith('black');
		expect(onContrastDrop).not.toHaveBeenCalled();
		expect(card.dataset.view).toBe('contrast-drag-out');
	});

	it('renders the target Drag In state with a down arrow and no pill, controls or buttons', async () => {
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			contrastDrag: 'in'
		});
		const card = cards(screen.container)[0];
		expect(card.dataset.view).toBe('contrast-drag-in');
		expect(card.dataset.contrastDrag).toBe('in');
		expect(card.querySelector('svg[viewBox] path')!.getAttribute('d')).toContain('V 25');
		expect(card.querySelector('.material-contrast-pill')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('[aria-label="Drag"]')).toBeNull();
		expect(card.querySelector('[aria-label="Check contrast"]')).toBeNull();
		expect(card.querySelector('button')).toBeNull();
		expect(card.textContent).toContain('2274A5');
		const arrow = card.querySelector<HTMLElement>('.motion-contrast-arrow-in')!;
		expect(arrow).not.toBeNull();
		expect(getComputedStyle(arrow).animationName).toBe('motion-rise-in');
		expect(getComputedStyle(arrow).animationDuration).toBe('0.4s');
	});

	it('forwards contrast drag over/leave/drop on the card root', async () => {
		const onContrastDragOver = vi.fn();
		const onContrastDragLeave = vi.fn();
		const onContrastDrop = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			contrastDrag: 'in',
			onContrastDragOver,
			onContrastDragLeave,
			onContrastDrop
		});
		const card = cards(screen.container)[0];
		const transfer = contrastTransfer(0);
		const over = new DragEvent('dragover', {
			bubbles: true,
			cancelable: true,
			dataTransfer: transfer
		});
		card.dispatchEvent(over);
		expect(over.defaultPrevented).toBe(true);
		expect(onContrastDragOver).toHaveBeenCalledOnce();
		const drop = new DragEvent('drop', {
			bubbles: true,
			cancelable: true,
			dataTransfer: transfer
		});
		card.dispatchEvent(drop);
		expect(drop.defaultPrevented).toBe(true);
		expect(onContrastDrop).toHaveBeenCalledOnce();
		card.dispatchEvent(
			new DragEvent('dragleave', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		expect(onContrastDragLeave).toHaveBeenCalledOnce();
	});
});

describe('contrast selection flow', () => {
	it('selects by keyboard, ignores invalid/same picks, cancels with Escape, and disables non-compared swatches', async () => {
		const colours = ['e7eb90', '632b30', '8fd0c0'];
		const locked = [true, false, true];
		const screen = await render(PaletteHarness, { colours, locked });
		const all = () => cards(screen.container);
		expect(all()).toHaveLength(3);

		await userEvent.keyboard('{Shift>}C{/Shift}');
		expect(all().every((card) => card.dataset.view === 'default')).toBe(true);
		await userEvent.keyboard('b');
		await userEvent.keyboard('9');
		await userEvent.keyboard('0');
		expect(all().every((card) => card.dataset.view === 'default')).toBe(true);

		await userEvent.keyboard('1');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		expect(all()[1].dataset.view).toBe('default');
		expect(all()[2].dataset.view).toBe('default');
		expect(all()[0].dataset.locked).toBe('true');
		expect(all()[0].style.backgroundColor).toBe('rgb(231, 235, 144)');
		expect(
			all()[0].querySelector<HTMLElement>('.material-swatch-controls')!.dataset.controlsState
		).toBe('hidden');

		await userEvent.keyboard('1');
		await userEvent.keyboard(' ');
		await userEvent.keyboard('l');
		await userEvent.keyboard('u');
		expect(all()[0].dataset.view).toBe('contrast-drag-out');
		expect(all()[0].dataset.locked).toBe('true');
		expect(all()[1].dataset.locked).toBe('false');
		expect(all()[2].dataset.locked).toBe('true');

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => all()[0].dataset.view).toBe('default');
		expect(all()[0].querySelector('.material-contrast-pill')).toBeNull();
		expect(all().every((card) => card.dataset.view === 'default')).toBe(true);

		await userEvent.keyboard('{Shift>}C{/Shift}');
		await userEvent.keyboard('1');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		await userEvent.keyboard('1');
		expect(all()[0].dataset.view).toBe('contrast-drag-out');
		await userEvent.keyboard('3');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast');
		expect(all()[1].dataset.view).toBe('disabled');
		expect(all()[1].getAttribute('aria-disabled')).toBe('true');
		expect(all()[1].querySelectorAll('button, [role="button"], [tabindex]')).toHaveLength(0);
		expect(all()[2].dataset.view).toBe('contrast');
		expect(all()[0].dataset.locked).toBe('true');
		expect(all()[2].dataset.locked).toBe('true');
		expect(all()[0].style.backgroundColor).toBe('rgb(231, 235, 144)');
		expect(all()[1].style.backgroundColor).toBe('rgb(99, 43, 48)');
		expect(all()[2].style.backgroundColor).toBe('rgb(143, 208, 192)');
		expect(
			all()[0].querySelector('[role="group"][aria-label="Contrast check results"]')
		).not.toBeNull();
		expect(
			all()[2].querySelector('[role="group"][aria-label="Contrast check results"]')
		).not.toBeNull();
		expect(all()[0].querySelectorAll('.material-swatch-controls')).toHaveLength(0);
	});

	it('adds a white target with W after the source and preserves colours, order and locks', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [false, true, false]
		});
		await userEvent.keyboard('{Shift>}C{/Shift}');
		await userEvent.keyboard('2');
		await expect.poll(() => cards(screen.container)[1].dataset.view).toBe('contrast-drag-out');
		await userEvent.keyboard('w');
		await expect
			.poll(() => cards(screen.container).map((card) => card.dataset.view))
			.toEqual(['disabled', 'contrast', 'contrast', 'disabled']);
		const list = cards(screen.container);
		expect(list).toHaveLength(4);
		expect(list[1].style.backgroundColor).toBe('rgb(47, 111, 106)');
		expect(list[1].dataset.locked).toBe('true');
		expect(list[2].style.backgroundColor).toBe('rgb(255, 255, 255)');
		expect(list[2].dataset.locked).toBe('false');
		expect(list[3].style.backgroundColor).toBe('rgb(143, 208, 192)');
		expect(list[3].dataset.locked).toBe('false');
		expect(list[0].style.backgroundColor).toBe('rgb(29, 43, 42)');
	});

	it('adds a black target with B to the left when the source is the last swatch', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [true, false, true]
		});
		await userEvent.keyboard('{Shift>}C{/Shift}');
		await userEvent.keyboard('3');
		await expect.poll(() => cards(screen.container)[2].dataset.view).toBe('contrast-drag-out');
		await userEvent.keyboard('b');
		await expect
			.poll(() => cards(screen.container).map((card) => card.dataset.view))
			.toEqual(['disabled', 'disabled', 'contrast', 'contrast']);
		const list = cards(screen.container);
		expect(list).toHaveLength(4);
		expect(list[2].style.backgroundColor).toBe('rgb(0, 0, 0)');
		expect(list[2].dataset.locked).toBe('false');
		expect(list[3].style.backgroundColor).toBe('rgb(143, 208, 192)');
		expect(list[3].dataset.locked).toBe('true');
		expect(list[0].style.backgroundColor).toBe('rgb(29, 43, 42)');
		expect(list[1].style.backgroundColor).toBe('rgb(47, 111, 106)');
	});

	it('starts selection from Enter or Space on a focused contrast button', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [false, false, false]
		});
		const all = () => cards(screen.container);
		await page.elementLocator(all()[0]).hover();
		const firstButton = all()[0].querySelector<HTMLButtonElement>(
			'button[aria-label="Check contrast"]'
		)!;
		firstButton.focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		expect(all()[1].dataset.view).toBe('default');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => all()[0].dataset.view).toBe('default');

		await page.elementLocator(all()[0]).hover();
		const secondButton = all()[0].querySelector<HTMLButtonElement>(
			'button[aria-label="Check contrast"]'
		)!;
		secondButton.focus();
		await userEvent.keyboard(' ');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		await userEvent.keyboard('b');
		await expect
			.poll(() => all().map((card) => card.dataset.view))
			.toEqual(['contrast', 'contrast', 'disabled', 'disabled']);
		expect(all()).toHaveLength(4);
		expect(all()[1].style.backgroundColor).toBe('rgb(0, 0, 0)');
	});

	it('drags from the source contrast button onto a target swatch and disables non-compared swatches', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [true, false, true]
		});
		const all = () => cards(screen.container);
		const { button, transfer } = dragStart(all()[0]);
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		expect(all()[1].dataset.view).toBe('default');
		expect(all()[2].dataset.view).toBe('default');
		expect(all()[0].querySelector('.material-contrast-pill')).not.toBeNull();

		const over = new DragEvent('dragover', {
			bubbles: true,
			cancelable: true,
			dataTransfer: transfer
		});
		all()[1].dispatchEvent(over);
		expect(over.defaultPrevented).toBe(true);
		await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-in');
		expect(all()[0].dataset.view).toBe('contrast-drag-out');

		all()[1].dispatchEvent(
			new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		await expect.poll(() => all()[0].dataset.view).toBe('contrast');
		expect(all()[1].dataset.view).toBe('contrast');
		expect(all()[2].dataset.view).toBe('disabled');
		expect(all()[2].getAttribute('aria-disabled')).toBe('true');
		expect(all()[0].dataset.locked).toBe('true');
		expect(all()[1].dataset.locked).toBe('false');
		expect(all()[2].dataset.locked).toBe('true');
		expect(all()[0].style.backgroundColor).toBe('rgb(29, 43, 42)');
		expect(all()[1].style.backgroundColor).toBe('rgb(47, 111, 106)');
		expect(all()[2].style.backgroundColor).toBe('rgb(143, 208, 192)');
		button.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		expect(all()[0].dataset.view).toBe('contrast');
	});

	it('cancels a pointer drag on release outside a valid target without mutating the palette', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [true, false, true]
		});
		const all = () => cards(screen.container);
		const { button, transfer } = dragStart(all()[0]);
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		all()[1].dispatchEvent(
			new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-in');
		button.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		await expect.poll(() => all()[0].dataset.view).toBe('default');
		expect(all()[1].dataset.view).toBe('default');
		expect(all()[2].dataset.view).toBe('default');
		expect(all().map((card) => card.style.backgroundColor)).toEqual([
			'rgb(29, 43, 42)',
			'rgb(47, 111, 106)',
			'rgb(143, 208, 192)'
		]);
		expect(all().map((card) => card.dataset.locked)).toEqual(['true', 'false', 'true']);
	});

	it('drops onto a black pill badge to add the pure black target beside the source', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [false, true, false]
		});
		const all = () => cards(screen.container);
		const { transfer } = dragStart(all()[1]);
		await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-out');
		const pill = screen.container.querySelector<HTMLElement>('.material-contrast-pill')!;
		const badge = pill.querySelector<HTMLButtonElement>('[data-target="black"]')!;
		badge.dispatchEvent(
			new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		badge.dispatchEvent(
			new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		await expect
			.poll(() => cards(screen.container).map((card) => card.dataset.view))
			.toEqual(['disabled', 'contrast', 'contrast', 'disabled']);
		const list = cards(screen.container);
		expect(list).toHaveLength(4);
		expect(list[1].style.backgroundColor).toBe('rgb(47, 111, 106)');
		expect(list[1].dataset.locked).toBe('true');
		expect(list[2].style.backgroundColor).toBe('rgb(0, 0, 0)');
		expect(list[2].dataset.locked).toBe('false');
		expect(list[3].style.backgroundColor).toBe('rgb(143, 208, 192)');
		expect(list[3].dataset.locked).toBe('false');
		expect(list[0].style.backgroundColor).toBe('rgb(29, 43, 42)');
	});

	it('fades Controls and slides Actions out to Contrast Drag Out, then restores them on Escape', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [false, false, false]
		});
		const card = cards(screen.container)[0];
		await page.elementLocator(card).hover();
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		const actions = card.querySelector<HTMLElement>('.material-swatch-actions')!;
		await expect.poll(() => actions.dataset.actionsState).toBe('open');
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('1');
		expect(controls.dataset.controlsState).toBe('open');
		expect(getComputedStyle(controls).transitionDuration).toContain('0.24s');
		expect(getComputedStyle(actions).transitionDuration).toBe('0.36s, 0.4s');
		const contrastButton = actions.querySelector<HTMLElement>('.material-swatch-actions-contrast')!;
		expect(getComputedStyle(contrastButton).transitionDelay).toBe('0.06s');

		await userEvent.keyboard('{Shift>}C{/Shift}');
		await userEvent.keyboard('1');
		await expect.poll(() => card.dataset.view).toBe('contrast-drag-out');
		expect(controls.dataset.controlsState).toBe('hidden');
		expect(controls.inert).toBe(true);
		expect(actions.dataset.actionsState).toBe('out');
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('0');
		await expect.poll(() => getComputedStyle(controls).opacity).toBe('0');
		expect(card.querySelector('.motion-contrast-arrow-in')).not.toBeNull();

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => card.dataset.view).toBe('default');
		expect(card.querySelector('.motion-contrast-arrow-in')).toBeNull();
		expect(controls.dataset.controlsState).toBe('open');
		expect(actions.dataset.actionsState).toBe('open');
		await expect.poll(() => getComputedStyle(controls).opacity).toBe('1');
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('1');
	});

	it('reverses target hover notch and down arrow as the pointer moves on and off', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [true, false, true]
		});
		const all = () => cards(screen.container);
		const path = (card: HTMLElement) =>
			card.querySelector('svg[viewBox] path')!.getAttribute('d') ?? '';
		const { button, transfer } = dragStart(all()[0]);
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		all()[1].dispatchEvent(
			new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-in');
		await expect.poll(() => path(all()[1])).toContain('V 25');
		const arrow = all()[1].querySelector<HTMLElement>('.motion-contrast-arrow-in')!;
		expect(arrow).not.toBeNull();
		expect(getComputedStyle(arrow).animationName).toBe('motion-rise-in');

		all()[1].dispatchEvent(
			new DragEvent('dragleave', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		await expect.poll(() => all()[1].dataset.view).toBe('default');
		await expect.poll(() => path(all()[1])).not.toContain('V 25');
		expect(all()[1].querySelector('.motion-contrast-arrow-in')).toBeNull();
		expect(all()[0].dataset.view).toBe('contrast-drag-out');

		all()[1].dispatchEvent(
			new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-in');
		await expect.poll(() => path(all()[1])).toContain('V 25');
		expect(all()[1].querySelector('.motion-contrast-arrow-in')).not.toBeNull();

		button.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		await expect.poll(() => all()[0].dataset.view).toBe('default');
		expect(all()[1].dataset.view).toBe('default');
		expect(all()[2].dataset.view).toBe('default');
		expect(all()[0].querySelector('.material-contrast-pill')).toBeNull();
		expect(all().map((card) => card.dataset.locked)).toEqual(['true', 'false', 'true']);
	});

	it('snaps Contrast Drag motion when reduced motion is preferred', async () => {
		// Coverage below uses the existing drag helper and CDP media emulation.
		const session = cdp();
		await session.send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
		});
		try {
			const screen = await render(PaletteHarness, {
				colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
				locked: [false, false, false]
			});
			const all = () => cards(screen.container);
			const { transfer } = dragStart(all()[0]);
			await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
			const arrow = all()[0].querySelector<HTMLElement>('.motion-contrast-arrow-in')!;
			expect(getComputedStyle(arrow).animationName).toBe('none');
			const actions = all()[0].querySelector<HTMLElement>('.material-swatch-actions')!;
			expect(getComputedStyle(actions).opacity).toBe('0');
			expect(
				getComputedStyle(actions)
					.transitionDuration.split(',')
					.every((part) => part.trim() === '0s')
			).toBe(true);
			const controls = all()[0].querySelector<HTMLElement>('.material-swatch-controls')!;
			expect(getComputedStyle(controls).opacity).toBe('0');
			expect(
				getComputedStyle(controls)
					.transitionDuration.split(',')
					.every((part) => part.trim() === '0s')
			).toBe(true);

			all()[1].dispatchEvent(
				new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
			);
			await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-in');
			expect(pathOf(all()[1])).toContain('V 25');
			expect(
				getComputedStyle(all()[1].querySelector<HTMLElement>('.motion-contrast-arrow-in')!)
					.animationName
			).toBe('none');
		} finally {
			await session.send('Emulation.setEmulatedMedia', { features: [] });
		}
	});

	it('keeps selection active when a pill target is unavailable at the 16-swatch cap', async () => {
		const full = Array.from({ length: 16 }, (_, index) => {
			const channel = Math.round((index / 15) * 255)
				.toString(16)
				.padStart(2, '0');
			return `${channel}3366`;
		});
		const screen = await render(PaletteHarness, {
			colours: full,
			locked: full.map(() => false)
		});
		const all = () => cards(screen.container);
		const { button, transfer } = dragStart(all()[0]);
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		const badge = all()[0].querySelector<HTMLButtonElement>('[data-target="white"]')!;
		expect(badge.getAttribute('aria-disabled')).toBe('true');
		badge.dispatchEvent(
			new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		badge.dispatchEvent(
			new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		button.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		expect(all()).toHaveLength(16);
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
	});
});
