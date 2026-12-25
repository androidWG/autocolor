import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import {
	actionsOf,
	cardOf,
	controlsOf,
	dragHandleOf,
	hasTooltipText,
	pathOf,
	selectedShadeRowOf,
	shadeRowsOf,
	shadesToggleOf,
	shadesViewOf
} from './helpers/swatch';
import '../src/routes/layout.css';

describe('SwatchCard Shades', () => {
	it('replaces the Controls copy button with a Shades toggle, opens the ladder and exits via the base row without pointer refocus', async () => {
		const onShadeSelect = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onShadeSelect });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const controls = controlsOf(card);
		expect(controls.querySelector('button[aria-label="Copy"]')).toBeNull();
		const shades = shadesToggleOf(card);
		expect(shades.getAttribute('aria-pressed')).toBe('false');
		expect(shades.getAttribute('title')).toBeNull();
		const ladderId = shades.getAttribute('aria-controls');
		expect(ladderId).toBeTruthy();
		await page.elementLocator(shades).hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Shades');

		await page.elementLocator(shades).click();
		await expect.poll(() => card.dataset.shadesOpen).toBe('true');
		await expect.poll(() => card.dataset.view).toBe('shades');
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('button[aria-label="Shades"]')).toBeNull();
		const ladder = shadesViewOf(card);
		expect(ladder.id).toBe(ladderId);
		const selectedRow = selectedShadeRowOf(card);
		await expect.poll(() => document.activeElement).toBe(selectedRow);
		expect(selectedRow.getAttribute('aria-label')).toBe('Close shades — base 2274A5');

		await page.elementLocator(selectedRow).click();
		await expect.poll(() => card.dataset.shadesOpen).toBeUndefined();
		await expect.poll(() => card.dataset.view).toBe('default');
		const returnedToggle = shadesToggleOf(card);
		expect(returnedToggle.getAttribute('aria-pressed')).toBe('false');
		expect(returnedToggle.getAttribute('data-state')).toBe('closed');
		expect(document.activeElement).not.toBe(returnedToggle);
		expect(hasTooltipText('Shades')).toBe(false);
		expect(onShadeSelect).not.toHaveBeenCalled();
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).not.toBeNull();
	});

	it('suppresses notch and top actions in Shades during hover, keyboard focus and drag', async () => {
		const onContrastSelect = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onContrastSelect });
		const card = cardOf(screen.container);
		const restPath = pathOf(card);
		const grip = dragHandleOf(card);
		const actions = actionsOf(card);
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Shades' }).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		expect(card.querySelector('.motion-swatch-surface')).toBeNull();
		expect(actions.inert).toBe(true);
		expect(actions.dataset.actionsState).toBe('closed');
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('0');
		grip.focus();
		expect(document.activeElement).not.toBe(grip);
		await userEvent.keyboard('{Tab}');
		expect(actions.contains(document.activeElement)).toBe(false);
		expect(onContrastSelect).not.toHaveBeenCalled();
		await page.elementLocator(card.querySelector<HTMLElement>('[data-shade-row]')!).hover();
		expect(actions.dataset.actionsState).toBe('closed');
		expect(actions.inert).toBe(true);
		grip.dispatchEvent(
			new DragEvent('dragstart', { bubbles: true, dataTransfer: new DataTransfer() })
		);
		await expect.poll(() => grip.dataset.dragging).toBe('true');
		expect(card.querySelector('.motion-swatch-surface')).toBeNull();
		expect(actions.inert).toBe(true);
		grip.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		const base = selectedShadeRowOf(card);
		await page.elementLocator(base).click();
		await expect.poll(() => card.dataset.view).toBe('default');
		await page.elementLocator(card).hover();
		await expect.poll(() => pathOf(card)).not.toBe(restPath);
		expect(actions.inert).toBe(false);
	});

	it('removes Controls and swatch chrome in Shades and keeps Actions hidden and unfocusable', async () => {
		const onShadeSelect = vi.fn();
		const onToggleLock = vi.fn();
		const onHexChange = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			onShadeSelect,
			onToggleLock,
			onHexChange
		});
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const toggle = shadesToggleOf(card);
		const ladderId = toggle.getAttribute('aria-controls');
		await page.elementLocator(toggle).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		expect(card.dataset.shadesOpen).toBe('true');

		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		for (const label of ['Remove', 'Shades', 'Lock', 'Unlock', 'Edit']) {
			expect(card.querySelector(`button[aria-label="${label}"]`)).toBeNull();
		}
		expect(card.querySelector('.motion-swatch-surface')).toBeNull();
		expect(card.querySelector('.material-color-code')).toBeNull();
		expect(
			card.querySelector('button[aria-label="Add colour between these two colours"]')
		).toBeNull();
		expect(card.querySelector('[data-split-part]')).toBeNull();
		const ladder = shadesViewOf(card);
		expect(ladder.id).toBe(ladderId);
		const selectedRow = selectedShadeRowOf(card);
		await expect.poll(() => document.activeElement).toBe(selectedRow);

		const actions = actionsOf(card);
		expect(actions.inert).toBe(true);
		expect(actions.dataset.actionsState).toBe('closed');
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('0');
		const grip = dragHandleOf(card);
		grip.focus();
		expect(document.activeElement).not.toBe(grip);
		const contrast = actions.querySelector<HTMLButtonElement>(
			'button[aria-label="Check contrast"]'
		)!;
		contrast.focus();
		expect(document.activeElement).not.toBe(contrast);
		await userEvent.keyboard('{Tab}');
		expect(actions.contains(document.activeElement)).toBe(false);

		await page.elementLocator(selectedRow).click();
		await expect.poll(() => card.dataset.view).toBe('default');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(onShadeSelect).not.toHaveBeenCalled();
		expect(onToggleLock).not.toHaveBeenCalled();
		expect(onHexChange).not.toHaveBeenCalled();
		expect(card.dataset.locked).toBe('false');
		const returned = shadesToggleOf(card);
		expect(returned.getAttribute('aria-pressed')).toBe('false');
		expect(returned.getAttribute('data-state')).toBe('closed');
		expect(document.activeElement).not.toBe(returned);
		expect(hasTooltipText('Shades')).toBe(false);
	});

	it('commits a non-base shade once, closes Shades, keeps locks and avoids pointer refocus/tooltip', async () => {
		const onShadeSelect = vi.fn();
		const onToggleLock = vi.fn();
		const onHexChange = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			onShadeSelect,
			onToggleLock,
			onHexChange
		});
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		shadesToggleOf(card).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		const lighter = shadeRowsOf(card).find((row) =>
			row.getAttribute('aria-label')?.includes('2684BA')
		)!;
		await page.elementLocator(lighter).click();
		await expect.poll(() => card.dataset.view).toBe('default');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(onShadeSelect).toHaveBeenCalledTimes(1);
		expect(onShadeSelect).toHaveBeenCalledWith('2684ba');
		expect(onToggleLock).not.toHaveBeenCalled();
		expect(onHexChange).not.toHaveBeenCalled();
		expect(card.dataset.locked).toBe('false');
		await expect.poll(() => card.style.backgroundColor).toBe('rgb(38, 132, 186)');
		const returned = shadesToggleOf(card);
		expect(returned.getAttribute('aria-pressed')).toBe('false');
		expect(returned.getAttribute('data-state')).toBe('closed');
		expect(document.activeElement).not.toBe(returned);
		expect(hasTooltipText('Shades')).toBe(false);
	});

	it('returns focus to the toggle on keyboard base-row exit after a pointer open', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		shadesToggleOf(card).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		const selectedRow = selectedShadeRowOf(card);
		await expect.poll(() => document.activeElement).toBe(selectedRow);

		await userEvent.keyboard('{Enter}');
		await expect.poll(() => card.dataset.view).toBe('default');
		expect(card.dataset.shadesOpen).toBeUndefined();
		const returned = shadesToggleOf(card);
		await expect.poll(() => document.activeElement).toBe(returned);
	});

	it('closes Shades on Escape only while focus is inside the card and returns focus to the toggle', async () => {
		const onShadeSelect = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onShadeSelect });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		shadesToggleOf(card).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		const selectedRow = selectedShadeRowOf(card);
		await expect.poll(() => document.activeElement).toBe(selectedRow);

		const seen: KeyboardEvent[] = [];
		const listener = (event: KeyboardEvent) => seen.push(event);
		window.addEventListener('keydown', listener);
		const outside = document.createElement('button');
		outside.type = 'button';
		document.body.append(outside);
		try {
			const insideEscape = new KeyboardEvent('keydown', {
				key: 'Escape',
				code: 'Escape',
				bubbles: true,
				cancelable: true
			});
			selectedRow.dispatchEvent(insideEscape);
			expect(insideEscape.defaultPrevented).toBe(true);
			expect(seen).toHaveLength(0);
			await expect.poll(() => card.dataset.view).toBe('default');
			expect(card.dataset.shadesOpen).toBeUndefined();
			const returned = shadesToggleOf(card);
			await expect.poll(() => document.activeElement).toBe(returned);
			expect(onShadeSelect).not.toHaveBeenCalled();

			await page.elementLocator(card).hover();
			await page.elementLocator(returned).click();
			await expect.poll(() => card.dataset.view).toBe('shades');
			const reopenedRow = selectedShadeRowOf(card);
			await expect.poll(() => document.activeElement).toBe(reopenedRow);
			outside.focus();
			const outsideEscape = new KeyboardEvent('keydown', {
				key: 'Escape',
				code: 'Escape',
				bubbles: true,
				cancelable: true
			});
			outside.dispatchEvent(outsideEscape);
			expect(outsideEscape.defaultPrevented).toBe(false);
			expect(seen).toHaveLength(1);
			expect(card.dataset.view).toBe('shades');
			expect(card.dataset.shadesOpen).toBe('true');
		} finally {
			window.removeEventListener('keydown', listener);
			outside.remove();
		}
	});

	it('restores keyboard focus to the Shades toggle on Escape for a locked swatch with pointer outside', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5', locked: true });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		shadesToggleOf(card).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		const selectedRow = selectedShadeRowOf(card);
		await expect.poll(() => document.activeElement).toBe(selectedRow);
		card.dispatchEvent(new PointerEvent('pointerleave', { relatedTarget: null }));

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => card.dataset.view).toBe('default');
		expect(card.dataset.shadesOpen).toBeUndefined();
		const returned = shadesToggleOf(card);
		const controls = controlsOf(card);
		expect(controls.dataset.controlsState).toBe('open');
		expect(returned.closest('[inert]')).toBeNull();
		await expect.poll(() => document.activeElement).toBe(returned);
	});

	it('keeps focused shade-row Space/Enter from reaching window shortcuts while digits and L/U still do', async () => {
		const onShadeSelect = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onShadeSelect });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		shadesToggleOf(card).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		const seen: string[] = [];
		const listener = (event: KeyboardEvent) => seen.push(event.key);
		window.addEventListener('keydown', listener);
		try {
			const nonBase = shadeRowsOf(card).find((row) =>
				row.getAttribute('aria-label')?.includes('2684BA')
			)!;
			nonBase.focus();
			await userEvent.keyboard('{Enter}');
			expect(onShadeSelect).toHaveBeenCalledTimes(1);
			expect(onShadeSelect).toHaveBeenCalledWith('2684ba');
			expect(seen).toEqual([]);
			await expect.poll(() => card.dataset.view).toBe('default');

			await page.elementLocator(card).hover();
			shadesToggleOf(card).click();
			await expect.poll(() => card.dataset.view).toBe('shades');
			const base = selectedShadeRowOf(card);
			await expect.poll(() => document.activeElement).toBe(base);
			await userEvent.keyboard(' ');
			expect(seen).toEqual([]);
			expect(onShadeSelect).toHaveBeenCalledTimes(1);
			await expect.poll(() => card.dataset.view).toBe('default');

			await page.elementLocator(card).hover();
			shadesToggleOf(card).click();
			await expect.poll(() => card.dataset.view).toBe('shades');
			const focusedRow = selectedShadeRowOf(card);
			await expect.poll(() => document.activeElement).toBe(focusedRow);
			for (const key of ['2', 'l', 'u']) {
				focusedRow.dispatchEvent(
					new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
				);
			}
			expect(seen).toEqual(['2', 'l', 'u']);
		} finally {
			window.removeEventListener('keydown', listener);
		}
	});
});
