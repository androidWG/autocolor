import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import PaletteHarness from './helpers/PaletteHarness.svelte';
import {
	actionsOf,
	cardOf,
	cards,
	contrastBadgeOf,
	contrastTransfer,
	controlsOf,
	dragStart,
	pathOf,
	pillOf
} from './helpers/swatch';
import '../src/routes/layout.css';

describe('SwatchCard contrast drag states', () => {
	it('renders the source Drag Out state with pill, badges, cancel and no hover chrome', async () => {
		const onContrastCancel = vi.fn();
		const onContrastTarget = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: 'e7eb90',
			contrastDrag: 'out',
			onContrastCancel,
			onContrastTarget
		});
		const card = cardOf(screen.container);
		expect(card.dataset.view).toBe('contrast-drag-out');
		expect(card.dataset.contrastDrag).toBe('out');
		expect(card.getAttribute('aria-disabled')).toBeNull();

		const hiddenControls = controlsOf(card);
		expect(hiddenControls.dataset.controlsState).toBe('hidden');
		expect(hiddenControls.dataset.controlsInactive).toBe('true');
		expect(hiddenControls.inert).toBe(true);
		expect(hiddenControls.getAttribute('aria-hidden')).toBe('true');
		expect(getComputedStyle(hiddenControls).opacity).toBe('0');
		expect(getComputedStyle(hiddenControls).pointerEvents).toBe('none');

		const hiddenActions = actionsOf(card);
		expect(hiddenActions.dataset.actionsState).toBe('out');
		expect(hiddenActions.getAttribute('aria-hidden')).toBe('true');
		expect(hiddenActions.inert).toBe(true);
		expect(getComputedStyle(hiddenActions).opacity).toBe('0');
		expect(getComputedStyle(hiddenActions).pointerEvents).toBe('none');
		expect(
			getComputedStyle(hiddenActions.querySelector<HTMLElement>('.material-swatch-actions-grip')!)
				.opacity
		).toBe('0');
		expect(
			getComputedStyle(
				hiddenActions.querySelector<HTMLElement>('.material-swatch-actions-contrast')!
			).opacity
		).toBe('0');

		expect(card.querySelector('.motion-contrast-arrow-in')).not.toBeNull();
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

		const pill = pillOf(card);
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
		await expect.element(cancel).toBeVisible();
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
		const card = cardOf(screen.container);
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
		const card = cardOf(screen.container);
		expect(card.dataset.view).toBe('contrast-drag-in');
		expect(card.dataset.contrastDrag).toBe('in');
		expect(card.querySelector('.material-contrast-pill')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('[aria-label="Drag"]')).toBeNull();
		expect(card.querySelector('[aria-label="Check contrast"]')).toBeNull();
		expect(card.querySelector('button')).toBeNull();
		expect(card.textContent).toContain('2274A5');
		expect(card.querySelector('.motion-contrast-arrow-in')).not.toBeNull();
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
		const card = cardOf(screen.container);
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
		expect(pillOf(all()[0])).not.toBeNull();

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

	it.each([
		{ target: 'black', expectedRgb: 'rgb(0, 0, 0)' },
		{ target: 'white', expectedRgb: 'rgb(255, 255, 255)' }
	] as const)(
		'drops onto a $target pill badge to add the pure $target target beside the source',
		async ({ target, expectedRgb }) => {
			const screen = await render(PaletteHarness, {
				colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
				locked: [false, true, false]
			});
			const all = () => cards(screen.container);
			const { transfer } = dragStart(all()[1]);
			await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-out');
			const badge = contrastBadgeOf(all()[1], target);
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
			expect(list[2].style.backgroundColor).toBe(expectedRgb);
			expect(list[2].dataset.locked).toBe('false');
			expect(list[3].style.backgroundColor).toBe('rgb(143, 208, 192)');
			expect(list[3].dataset.locked).toBe('false');
			expect(list[0].style.backgroundColor).toBe('rgb(29, 43, 42)');
		}
	);

	it('fades Controls and slides Actions out to Contrast Drag Out, then restores them on Escape', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [false, false, false]
		});
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const controls = controlsOf(card);
		const actions = actionsOf(card);
		await expect.poll(() => actions.dataset.actionsState).toBe('open');
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('1');
		expect(controls.dataset.controlsState).toBe('open');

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
		const { button, transfer } = dragStart(all()[0]);
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		const restPath = pathOf(all()[1]);
		all()[1].dispatchEvent(
			new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-in');
		await expect.poll(() => pathOf(all()[1])).not.toBe(restPath);
		expect(all()[1].querySelector('.motion-contrast-arrow-in')).not.toBeNull();

		all()[1].dispatchEvent(
			new DragEvent('dragleave', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		await expect.poll(() => all()[1].dataset.view).toBe('default');
		await expect.poll(() => pathOf(all()[1])).toBe(restPath);
		expect(all()[1].querySelector('.motion-contrast-arrow-in')).toBeNull();
		expect(all()[0].dataset.view).toBe('contrast-drag-out');

		all()[1].dispatchEvent(
			new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-in');
		await expect.poll(() => pathOf(all()[1])).not.toBe(restPath);
		expect(all()[1].querySelector('.motion-contrast-arrow-in')).not.toBeNull();

		button.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		await expect.poll(() => all()[0].dataset.view).toBe('default');
		expect(all()[1].dataset.view).toBe('default');
		expect(all()[2].dataset.view).toBe('default');
		expect(all()[0].querySelector('.material-contrast-pill')).toBeNull();
		expect(all().map((card) => card.dataset.locked)).toEqual(['true', 'false', 'true']);
	});
});
