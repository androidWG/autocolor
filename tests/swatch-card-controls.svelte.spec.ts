import { describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import PaletteHarness from './helpers/PaletteHarness.svelte';
import { cardOf, cards, controlsOf, dragHandleOf, pathOf } from './helpers/swatch';
import '../src/routes/layout.css';

describe('SwatchCard controls', () => {
	it('shows hover controls with custom tooltips and toggles lock state', async () => {
		const onToggleLock = vi.fn();
		const onCopyHex = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			onToggleLock,
			onCopyHex
		});
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const lockButton = screen.getByRole('button', { name: 'Lock' });
		await expect.element(lockButton).toBeVisible();
		expect(lockButton.element().getAttribute('title')).toBeNull();

		const remove = screen.getByRole('button', { name: 'Remove' });
		await remove.hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Remove');

		await lockButton.click();
		expect(onToggleLock).toHaveBeenCalledOnce();

		screen.container.querySelector<HTMLElement>('button[aria-label="Copy #2274a5"]')!.click();
		expect(onCopyHex).toHaveBeenCalledWith('#2274a5');
	});

	it('shows the hex chip tooltip and copies on click', async () => {
		const onCopyHex = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onCopyHex });
		const chip = screen.container.querySelector<HTMLElement>('button[aria-label="Copy #2274a5"]')!;
		await page.elementLocator(chip).hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Copy color HEX code');
		await page.elementLocator(chip).click();
		expect(onCopyHex).toHaveBeenCalledWith('#2274a5');
	});

	it('opens only the dragged card while a drag is in progress', async () => {
		const screen = await render(SwatchCardHarness, { pair: true });
		const [first, second] = cards(screen.container);
		expect(cards(screen.container)).toHaveLength(2);
		const firstRest = pathOf(first);
		const secondRest = pathOf(second);
		const firstHandle = dragHandleOf(first);

		firstHandle.dispatchEvent(
			new DragEvent('dragstart', {
				bubbles: true,
				cancelable: true,
				dataTransfer: new DataTransfer()
			})
		);
		await expect.poll(() => pathOf(first)).not.toBe(firstRest);
		expect(pathOf(second)).toBe(secondRest);
		expect(getComputedStyle(controlsOf(second)).opacity).toBe('0');

		firstHandle.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		await expect.poll(() => pathOf(first)).toBe(firstRest);
	});

	it('renders the notch drag handle flat with grab cursors and starts contrast from button drag or keyboard', async () => {
		const onContrastSelect = vi.fn();
		const onContrastDragStart = vi.fn();
		const onContrastDragEnd = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			onContrastSelect,
			onContrastDragStart,
			onContrastDragEnd
		});
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const handle = dragHandleOf(card);
		expect(handle.tagName).toBe('DIV');
		expect(screen.container.querySelector('button[aria-label="Drag"]')).toBeNull();
		expect(handle.getAttribute('role')).toBe('button');
		expect(handle.getAttribute('tabindex')).toBe('0');
		expect(handle.getAttribute('aria-keyshortcuts')).toBe('ArrowLeft ArrowRight');
		expect(handle.getAttribute('title')).toBeNull();
		expect(getComputedStyle(handle).cursor).toBe('grab');
		expect(getComputedStyle(handle).opacity).toBe('0.3');
		expect(getComputedStyle(handle).backgroundColor).toBe('rgba(0, 0, 0, 0)');
		await page.elementLocator(handle).hover();
		expect(getComputedStyle(handle).opacity).toBe('0.3');
		expect(getComputedStyle(handle).backgroundColor).toBe('rgba(0, 0, 0, 0)');
		handle.dispatchEvent(
			new DragEvent('dragstart', {
				bubbles: true,
				cancelable: true,
				dataTransfer: new DataTransfer()
			})
		);
		await expect.poll(() => getComputedStyle(handle).cursor).toBe('grabbing');
		handle.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		await expect.poll(() => getComputedStyle(handle).cursor).toBe('grab');

		const contrast = screen.getByRole('button', { name: 'Check contrast' });
		expect(contrast.element().tagName).toBe('BUTTON');
		expect(contrast.element().getAttribute('aria-keyshortcuts')).toBe('Shift+C');
		await contrast.click();
		expect(onContrastSelect).not.toHaveBeenCalled();
		contrast.element().focus();
		await userEvent.keyboard('{Enter}');
		expect(onContrastSelect).toHaveBeenCalledTimes(1);
		contrast.element().focus();
		await userEvent.keyboard(' ');
		expect(onContrastSelect).toHaveBeenCalledTimes(2);
		const transfer = new DataTransfer();
		contrast
			.element()
			.dispatchEvent(
				new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: transfer })
			);
		expect(onContrastDragStart).toHaveBeenCalledOnce();
		expect(transfer.getData('text/plain')).toBe('0');
		expect(transfer.getData('application/x-autocolor-contrast')).toBe('0');
		contrast.element().dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		expect(onContrastDragEnd).toHaveBeenCalledOnce();
	});

	it('shows the locked resting 44x44 circle with a closed lock and inert controls', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5', locked: true });
		const card = cardOf(screen.container);
		const controls = controlsOf(card);
		expect(controls.dataset.controlsState).toBe('locked-rest');
		const box = controls.getBoundingClientRect();
		expect(Math.round(box.width)).toBe(44);
		expect(Math.round(box.height)).toBe(44);
		const lock = screen.getByRole('button', { name: 'Unlock' });
		expect(lock.element().getAttribute('aria-pressed')).toBe('true');
		const nonLock = card.querySelectorAll<HTMLElement>('.material-swatch-controls-group');
		expect(nonLock.length).toBe(2);
		for (const group of nonLock) expect(group.inert).toBe(true);
	});

	it('opens the full Controls stack on hover when locked with an active lock highlight', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5', locked: true });
		const card = cardOf(screen.container);
		const restPath = pathOf(card);
		await page.elementLocator(card).hover();
		const controls = controlsOf(card);
		expect(controls.dataset.controlsState).toBe('open');
		await expect.poll(() => Math.round(controls.getBoundingClientRect().width)).toBe(58);
		await expect.poll(() => Math.round(controls.getBoundingClientRect().height)).toBe(212);
		const lock = screen.getByRole('button', { name: 'Unlock' });
		expect(lock.element().getAttribute('aria-pressed')).toBe('true');
		await expect
			.poll(() => getComputedStyle(lock.element()).backgroundColor)
			.not.toBe('rgba(0, 0, 0, 0)');
		await expect.poll(() => pathOf(card)).not.toBe(restPath);
	});

	it('keeps the full open stack with a closed lock while active and rests at 44×44 after leaving', async () => {
		const onToggleLock = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onToggleLock });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const controls = controlsOf(card);
		expect(controls.dataset.controlsState).toBe('open');
		await screen.getByRole('button', { name: 'Lock' }).click();
		expect(onToggleLock).toHaveBeenLastCalledWith(true);
		await expect.poll(() => controls.dataset.controlsState).toBe('open');
		expect(Math.round(controls.getBoundingClientRect().width)).toBe(58);
		expect(Math.round(controls.getBoundingClientRect().height)).toBe(212);
		for (const group of card.querySelectorAll<HTMLElement>('.material-swatch-controls-group')) {
			expect(group.inert).toBe(false);
		}
		const lockedButton = screen.getByRole('button', { name: 'Unlock' });
		expect(lockedButton.element().getAttribute('aria-pressed')).toBe('true');
		const closedGlyph = controls.querySelector<HTMLElement>('[data-glyph="closed"]')!;
		expect(closedGlyph).not.toBeNull();
		await expect.poll(() => getComputedStyle(closedGlyph).opacity).toBe('1');

		(document.activeElement as HTMLElement | null)?.blur();
		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		await expect.poll(() => controls.dataset.controlsState).toBe('locked-rest');
		await expect.poll(() => Math.round(controls.getBoundingClientRect().width)).toBe(44);
		await expect.poll(() => Math.round(controls.getBoundingClientRect().height)).toBe(44);
		for (const group of card.querySelectorAll<HTMLElement>('.material-swatch-controls-group')) {
			expect(group.inert).toBe(true);
		}

		await page.elementLocator(card).hover();
		await expect.poll(() => controls.dataset.controlsState).toBe('open');
		await expect.poll(() => Math.round(controls.getBoundingClientRect().width)).toBe(58);
		await expect.poll(() => Math.round(controls.getBoundingClientRect().height)).toBe(212);
		await screen.getByRole('button', { name: 'Unlock' }).click();
		expect(onToggleLock).toHaveBeenLastCalledWith(false);
		await expect.poll(() => controls.dataset.controlsState).toBe('open');
		expect(Math.round(controls.getBoundingClientRect().height)).toBe(212);
		for (const group of card.querySelectorAll<HTMLElement>('.material-swatch-controls-group')) {
			expect(group.inert).toBe(false);
		}
	});

	it('snaps from open to locked-rest when reduced motion is preferred', async () => {
		const session = cdp();
		await session.send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
		});
		try {
			const screen = await render(SwatchCardHarness, { hex: '2274a5' });
			const card = cardOf(screen.container);
			await page.elementLocator(card).hover();
			const controls = controlsOf(card);
			expect(
				getComputedStyle(controls)
					.transitionDuration.split(',')
					.every((part) => part.trim() === '0s')
			).toBe(true);
			await screen.getByRole('button', { name: 'Lock' }).click();
			expect(controls.dataset.controlsState).toBe('open');
			expect(Math.round(controls.getBoundingClientRect().height)).toBe(212);
			(document.activeElement as HTMLElement | null)?.blur();
			await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
			await expect.poll(() => controls.dataset.controlsState).toBe('locked-rest');
			expect(Math.round(controls.getBoundingClientRect().width)).toBe(44);
			expect(Math.round(controls.getBoundingClientRect().height)).toBe(44);
		} finally {
			await session.send('Emulation.setEmulatedMedia', { features: [] });
		}
	});

	it('keeps swatch controls on overlay glass while nested buttons do not blur themselves', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const controls = controlsOf(card);
		expect(getComputedStyle(controls).backdropFilter).toContain('blur(16px)');
		const remove = screen.getByRole('button', { name: 'Remove' });
		await remove.hover();
		expect(getComputedStyle(remove.element()).backdropFilter).toBe('none');
		for (const button of card.querySelectorAll<HTMLElement>('.material-swatch-button')) {
			expect(getComputedStyle(button).backdropFilter).toBe('none');
		}
	});

	it('reorders by keyboard on the focusable grip and clamps at the ends', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [true, false, false]
		});
		await page.elementLocator(document.body).hover();
		expect(cards(screen.container)).toHaveLength(3);
		const firstGrip = dragHandleOf(cards(screen.container)[0]);
		firstGrip.focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(cards(screen.container).map((card) => card.style.backgroundColor)).toEqual([
			'rgb(29, 43, 42)',
			'rgb(47, 111, 106)',
			'rgb(143, 208, 192)'
		]);
		expect(cards(screen.container).map((card) => card.dataset.locked)).toEqual([
			'true',
			'false',
			'false'
		]);
		await userEvent.keyboard('{ArrowRight}');
		await expect
			.poll(() => cards(screen.container)[0].style.backgroundColor)
			.toBe('rgb(47, 111, 106)');
		expect(cards(screen.container)[0].dataset.locked).toBe('false');
		expect(cards(screen.container)[1].style.backgroundColor).toBe('rgb(29, 43, 42)');
		expect(cards(screen.container)[1].dataset.locked).toBe('true');
	});

	it('reorders by DataTransfer drag and moves locks with the colour', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [true, false, false]
		});
		const [first, second] = cards(screen.container);
		await page.elementLocator(first).hover();
		const grip = dragHandleOf(first);
		const dataTransfer = new DataTransfer();
		grip.dispatchEvent(
			new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer })
		);
		expect(dataTransfer.getData('text/plain')).toBe('0');
		const box = second.getBoundingClientRect();
		second.dispatchEvent(
			new DragEvent('dragover', {
				bubbles: true,
				cancelable: true,
				dataTransfer,
				clientX: box.left + box.width * 0.8,
				clientY: box.top + box.height / 2
			})
		);
		second.dispatchEvent(
			new DragEvent('drop', {
				bubbles: true,
				cancelable: true,
				dataTransfer,
				clientX: box.left + box.width * 0.8,
				clientY: box.top + box.height / 2
			})
		);
		await expect
			.poll(() => cards(screen.container)[0].style.backgroundColor)
			.toBe('rgb(47, 111, 106)');
		expect(cards(screen.container)[1].style.backgroundColor).toBe('rgb(29, 43, 42)');
		expect(cards(screen.container)[1].dataset.locked).toBe('true');
	});

	it('blocks removal at two colours', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '8fd0c0'],
			locked: [false, false]
		});
		await page.elementLocator(cards(screen.container)[0]).hover();
		await page
			.elementLocator(
				cards(screen.container)[0].querySelector<HTMLElement>('button[aria-label="Remove"]')!
			)
			.click();
		await expect.poll(() => cards(screen.container).length).toBe(2);
	});

	it('shows the add-bubble tooltip on hover and focus without a native title and preserves add actions', async () => {
		const onAdd = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onAdd });
		const card = cardOf(screen.container);
		const addButton = () =>
			screen.container.querySelector<HTMLButtonElement>(
				'button[aria-label="Add colour between these two colours"]'
			)!;
		const addBubble = () => addButton().closest<HTMLElement>('.material-add-bubble')!;
		const addPlus = () => addBubble().querySelector<HTMLElement>('.material-add-bubble-plus')!;
		expect(addBubble().dataset.addState).toBe('closed');
		await page.elementLocator(card).hover();
		const button = addButton();
		await expect.poll(() => addBubble().dataset.addState).toBe('open');
		await expect.poll(() => getComputedStyle(addPlus()).opacity).toBe('1');
		expect(button.getAttribute('title')).toBeNull();
		expect(document.querySelector('[title]')).toBeNull();

		await page.elementLocator(button).hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Add colour between these two colours');
		expect(button.getAttribute('aria-describedby')).toBe(tooltip.element().id);

		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
		await expect.poll(() => addBubble().dataset.addState).toBe('closed');
		addButton().focus();
		await expect.poll(() => addBubble().dataset.addState).toBe('open');
		await expect.poll(() => getComputedStyle(addPlus()).opacity).toBe('1');
		await expect.element(page.getByRole('tooltip')).toBeVisible();
		await expect
			.element(page.getByRole('tooltip'))
			.toHaveTextContent('Add colour between these two colours');
		addButton().click();
		expect(onAdd).toHaveBeenCalledTimes(1);
		await userEvent.keyboard('{Enter}');
		expect(onAdd).toHaveBeenCalledTimes(2);
	});

	it('caps adding at sixteen colours', async () => {
		const full = Array.from({ length: 16 }, (_, i) => {
			const channel = Math.round((i / 15) * 255)
				.toString(16)
				.padStart(2, '0');
			return `${channel}3366`;
		});
		const screen = await render(PaletteHarness, {
			colours: full,
			locked: full.map(() => false)
		});
		expect(cards(screen.container)).toHaveLength(16);
		const addButton = cards(screen.container)[0].querySelector<HTMLElement>(
			'button[aria-label="Add colour between these two colours"]'
		)!;
		addButton.focus();
		addButton.click();
		await expect.poll(() => cards(screen.container).length).toBe(16);
	});
});
