import { describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { formatPickerColor } from '#lib/color/color';
import { contrastViewFor } from '#lib/palette/contrast';
import { colorblindSplitPalette } from '#lib/palette/colorblind';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import PaletteHarness from './helpers/PaletteHarness.svelte';
import '../src/routes/layout.css';

function hasShadesTooltip(): boolean {
	return Array.from(document.querySelectorAll('[role="tooltip"]')).some(
		(tooltip) => tooltip.textContent?.trim() === 'Shades'
	);
}

describe('SwatchCard', () => {
	it('renders the hex chip and nearest colour name over a dark swatch with light overlay tone', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		expect(screen.container.textContent).toContain('2274A5');
		expect(screen.container.textContent).toContain('Cloisonné');
		const overlay = screen.container.querySelector<HTMLElement>('[data-overlay-tone]')!;
		expect(overlay.dataset.overlayTone).toBe('light');
		const chipButton = screen.container.querySelector<HTMLElement>(
			'button[aria-label="Copy #2274a5"]'
		)!;
		const code = chipButton.querySelector<HTMLElement>('.material-color-code')!;
		expect(getComputedStyle(code).color).toBe('rgb(245, 245, 245)');
	});

	it('derives dark overlay tone from a light swatch regardless of app theme', async () => {
		const screen = await render(SwatchCardHarness, { hex: 'e7eb90' });
		const overlay = screen.container.querySelector<HTMLElement>('[data-overlay-tone]')!;
		expect(overlay.dataset.overlayTone).toBe('dark');
		expect(screen.container.textContent).toContain('Sassy Lime');
		const chipButton = screen.container.querySelector<HTMLElement>(
			'button[aria-label="Copy #e7eb90"]'
		)!;
		const code = chipButton.querySelector<HTMLElement>('.material-color-code')!;
		expect(getComputedStyle(code).color).toBe('rgb(25, 25, 25)');
	});

	it('shows hover controls with custom tooltips and toggles lock state', async () => {
		const onToggleLock = vi.fn();
		const onCopyHex = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			onToggleLock,
			onCopyHex
		});
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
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
		await expect.element(tooltip).toHaveTextContent('Copy color Hex Code');
		await page.elementLocator(chip).click();
		expect(onCopyHex).toHaveBeenCalledWith('#2274a5');
	});

	it('opens the notch while keeping 24px top corners on hover', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		const path = () => card.querySelector('svg path')!.getAttribute('d') ?? '';
		expect(path()).toContain('M 24 0');
		await page.elementLocator(card).hover();
		await expect.poll(() => path()).toContain('M 24 0');
		await expect.poll(() => path()).toContain('V 25');
	});

	it('keeps the notch actions on the app theme while the overlay keeps the swatch tone', async () => {
		const screen = await render(SwatchCardHarness, { hex: '1d2b2a', theme: 'light' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const overlay = screen.container.querySelector<HTMLElement>('[data-overlay-tone]')!;
		expect(overlay.dataset.overlayTone).toBe('light');
		const dragHandle = screen.container.querySelector<HTMLElement>('[aria-label="Drag"]')!;
		const contrast = screen.getByRole('button', { name: 'Check contrast' });
		expect(getComputedStyle(dragHandle).color).toBe('rgb(25, 25, 25)');
		expect(getComputedStyle(contrast.element()).color).toBe('rgb(25, 25, 25)');
		const code = screen.container.querySelector<HTMLElement>('.material-color-code')!;
		expect(getComputedStyle(code).color).toBe('rgb(245, 245, 245)');
	});

	it('keeps the notch actions light in the dark app theme on a light swatch', async () => {
		const screen = await render(SwatchCardHarness, { hex: 'e7eb90', theme: 'dark' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const overlay = screen.container.querySelector<HTMLElement>('[data-overlay-tone]')!;
		expect(overlay.dataset.overlayTone).toBe('dark');
		const dragHandle = screen.container.querySelector<HTMLElement>('[aria-label="Drag"]')!;
		const contrast = screen.getByRole('button', { name: 'Check contrast' });
		expect(getComputedStyle(dragHandle).color).toBe('rgb(245, 245, 245)');
		expect(getComputedStyle(contrast.element()).color).toBe('rgb(245, 245, 245)');
		const code = screen.container.querySelector<HTMLElement>('.material-color-code')!;
		expect(getComputedStyle(code).color).toBe('rgb(25, 25, 25)');
	});

	it('opens only the dragged card while a drag is in progress', async () => {
		const screen = await render(SwatchCardHarness, { pair: true });
		const cards = screen.container.querySelectorAll<HTMLElement>('[role="listitem"]');
		expect(cards).toHaveLength(2);
		const [first, second] = cards;
		const firstHandle = first.querySelector<HTMLElement>('[aria-label="Drag"]')!;
		const path = (card: HTMLElement) => card.querySelector('svg path')!.getAttribute('d') ?? '';
		expect(path(first)).toContain('M 24 0');
		expect(path(second)).toContain('M 24 0');

		firstHandle.dispatchEvent(
			new DragEvent('dragstart', {
				bubbles: true,
				cancelable: true,
				dataTransfer: new DataTransfer()
			})
		);
		await expect.poll(() => path(first)).toContain('M 24 0');
		expect(path(second)).toContain('M 24 0');
		const secondControls = second.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(getComputedStyle(secondControls).opacity).toBe('0');

		firstHandle.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		await expect.poll(() => path(first)).toContain('M 24 0');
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
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const handle = screen.container.querySelector<HTMLElement>('[aria-label="Drag"]')!;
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

	it('replaces the Controls copy button with a Shades toggle, opens the ladder and exits via the base row without pointer refocus', async () => {
		const onShadeSelect = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onShadeSelect });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(controls.querySelector('button[aria-label="Copy"]')).toBeNull();
		const shades = controls.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
		expect(shades).not.toBeNull();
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
		const ladder = card.querySelector<HTMLElement>('[data-shades-view]')!;
		expect(ladder).not.toBeNull();
		expect(ladder.id).toBe(ladderId);
		const selectedRow = card.querySelector<HTMLButtonElement>(
			'[data-shade-row][data-selected="true"]'
		)!;
		await expect.poll(() => document.activeElement).toBe(selectedRow);
		expect(selectedRow.getAttribute('aria-label')).toBe('Close shades — base 2274A5');

		await page.elementLocator(selectedRow).click();
		await expect.poll(() => card.dataset.shadesOpen).toBeUndefined();
		await expect.poll(() => card.dataset.view).toBe('default');
		const returnedToggle = card.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
		expect(returnedToggle).not.toBeNull();
		expect(returnedToggle.getAttribute('aria-pressed')).toBe('false');
		expect(returnedToggle.getAttribute('data-state')).toBe('closed');
		expect(document.activeElement).not.toBe(returnedToggle);
		expect(hasShadesTooltip()).toBe(false);
		expect(onShadeSelect).not.toHaveBeenCalled();
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).not.toBeNull();
	});

	it('keeps the hex chip and picker copy paths working', async () => {
		const onCopyHex = vi.fn();
		const onCopyText = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onCopyHex, onCopyText });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Copy #2274a5' }).click();
		expect(onCopyHex).toHaveBeenCalledWith('#2274a5');
		await screen.getByRole('button', { name: 'Edit' }).click();
		const dialog = page.getByRole('dialog');
		await expect.element(dialog).toBeVisible();
		await screen.getByRole('button', { name: 'Copy Hex' }).click();
		expect(onCopyText).toHaveBeenCalledWith(formatPickerColor('2274a5', 'hex'));
	});

	it('shows the locked resting 44x44 circle with a closed lock and no notch', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5', locked: true });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(controls.dataset.controlsState).toBe('locked-rest');
		const box = controls.getBoundingClientRect();
		expect(Math.round(box.width)).toBe(44);
		expect(Math.round(box.height)).toBe(44);
		const lock = screen.getByRole('button', { name: 'Unlock' });
		expect(lock.element().getAttribute('aria-pressed')).toBe('true');
		expect(card.querySelector('svg path')!.getAttribute('d')).not.toContain('V 25');
		const nonLock = card.querySelectorAll<HTMLElement>('.material-swatch-controls-group');
		expect(nonLock.length).toBe(2);
		for (const group of nonLock) expect(group.inert).toBe(true);
	});

	it('opens the full Controls stack on hover when locked with an active lock highlight', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5', locked: true });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(controls.dataset.controlsState).toBe('open');
		await expect.poll(() => Math.round(controls.getBoundingClientRect().width)).toBe(58);
		await expect.poll(() => Math.round(controls.getBoundingClientRect().height)).toBe(212);
		const lock = screen.getByRole('button', { name: 'Unlock' });
		expect(lock.element().getAttribute('aria-pressed')).toBe('true');
		await expect
			.poll(() => getComputedStyle(lock.element()).backgroundColor)
			.not.toBe('rgba(0, 0, 0, 0)');
		await expect.poll(() => card.querySelector('svg path')!.getAttribute('d')).toContain('V 25');
	});

	it('keeps the full open stack with a closed lock while active and rests at 44×44 after leaving', async () => {
		const onToggleLock = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onToggleLock });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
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
		const stage = card.parentElement!;
		await page.elementLocator(stage).hover({ position: { x: 2, y: 2 } });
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
			const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
			await page.elementLocator(card).hover();
			const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
			expect(
				getComputedStyle(controls)
					.transitionDuration.split(',')
					.every((part) => part.trim() === '0s')
			).toBe(true);
			await screen.getByRole('button', { name: 'Lock' }).click();
			expect(controls.dataset.controlsState).toBe('open');
			expect(Math.round(controls.getBoundingClientRect().height)).toBe(212);
			(document.activeElement as HTMLElement | null)?.blur();
			const stage = card.parentElement!;
			await page.elementLocator(stage).hover({ position: { x: 2, y: 2 } });
			await expect.poll(() => controls.dataset.controlsState).toBe('locked-rest');
			expect(Math.round(controls.getBoundingClientRect().width)).toBe(44);
			expect(Math.round(controls.getBoundingClientRect().height)).toBe(44);
		} finally {
			await session.send('Emulation.setEmulatedMedia', { features: [] });
		}
	});

	it('keeps swatch controls on overlay glass while nested buttons do not blur themselves', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(getComputedStyle(controls).backdropFilter).toContain('blur(16px)');
		const remove = screen.getByRole('button', { name: 'Remove' });
		await remove.hover();
		expect(getComputedStyle(remove.element()).backdropFilter).toBe('none');
		for (const button of card.querySelectorAll<HTMLElement>('.material-swatch-button')) {
			expect(getComputedStyle(button).backdropFilter).toBe('none');
		}
	});

	it('hides the add-swatch bubble while the picker is open and restores it on close', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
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
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const edit = screen.getByRole('button', { name: 'Edit' });
		expect(edit.element().getAttribute('aria-expanded')).toBe('false');
		const frameId = edit.element().getAttribute('aria-controls');
		await edit.click();
		const dialog = page.getByRole('dialog', { name: 'Colour picker' });
		await expect.element(dialog).toBeVisible();
		const frame = card.querySelector<HTMLElement>('[data-picker-frame]')!;
		expect(frameId).toBe(frame.id);
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(getComputedStyle(frame).position).toBe('static');
		const frameBox = frame.getBoundingClientRect();
		const picker = frame.querySelector<HTMLElement>('.material-picker-card')!;
		const close = screen.getByRole('button', { name: 'Close colour picker' });
		const closeBox = close.element().getBoundingClientRect();
		const chip = card.querySelector<HTMLElement>('button[aria-label="Copy #2274a5"]')!;
		const chipBox = chip.getBoundingClientRect();
		expect(picker.getBoundingClientRect()).toMatchObject({ width: 200, height: 174 });
		expect(Math.round(closeBox.width)).toBe(46);
		expect(Math.round(closeBox.height)).toBe(46);
		expect(Math.round(closeBox.top - picker.getBoundingClientRect().bottom)).toBe(10);
		expect(Math.round(closeBox.left + closeBox.width / 2)).toBe(
			Math.round(frameBox.left + frameBox.width / 2)
		);
		expect(Math.round(chipBox.top - closeBox.bottom)).toBe(64);
		expect(Math.round(card.getBoundingClientRect().bottom - chipBox.bottom)).toBeGreaterThan(40);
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
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		const path = () => card.querySelector('svg path')!.getAttribute('d') ?? '';
		const actions = card.querySelector<HTMLElement>('[aria-label="Drag"]')!.parentElement!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Edit' }).click();
		const input = screen.getByLabelText('Hex value');
		await input.click();
		expect(document.activeElement).toBe(input.element());
		await page.elementLocator(card.parentElement!).hover({ position: { x: 2, y: 2 } });
		await expect.poll(() => path()).not.toContain('V 25');
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('0');
		expect(document.activeElement).toBe(input.element());
		await expect.element(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
		await userEvent.keyboard('{ArrowLeft}');
		await expect.poll(() => path()).toContain('V 25');
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('1');
		await page.elementLocator(card).hover();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		await screen.getByRole('button', { name: 'Close colour picker' }).click();
		await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
		await expect
			.poll(() =>
				card.querySelector('.material-swatch-controls')?.getAttribute('data-controls-state')
			)
			.toBe('open');
		await screen.getByRole('button', { name: 'Edit' }).click();
		await expect.element(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
	});

	it('suppresses notch and top actions in Shades during hover, keyboard focus and drag', async () => {
		const onContrastSelect = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onContrastSelect });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		const grip = card.querySelector<HTMLElement>('[aria-label="Drag"]')!;
		const actions = grip.parentElement!;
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
		const base = card.querySelector<HTMLButtonElement>('[data-shade-row][data-selected="true"]')!;
		await page.elementLocator(base).click();
		await expect.poll(() => card.dataset.view).toBe('default');
		await page.elementLocator(card).hover();
		await expect
			.poll(() => card.querySelector('.motion-swatch-surface path')?.getAttribute('d') ?? '')
			.toContain('V 25');
		expect(actions.inert).toBe(false);
	});

	it('edits hex, pad and slider values and switches format-driven sliders through callbacks', async () => {
		const onHexChange = vi.fn();
		const onFormatChange = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			onHexChange,
			onFormatChange
		});
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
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
		expect(picker.querySelectorAll('.material-slider-track')).toHaveLength(0);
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
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Edit' }).click();
		await expect.element(page.getByRole('dialog')).toBeVisible();
		const grip = card.querySelector<HTMLElement>('[aria-label="Drag"]')!;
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

	it('reorders by keyboard on the focusable grip and clamps at the ends', async () => {
		const onMove = vi.fn();
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [true, false, false]
		});
		await page.elementLocator(document.body).hover();
		const cards = () => screen.container.querySelectorAll<HTMLElement>('[role="listitem"]');
		expect(cards()).toHaveLength(3);
		const firstGrip = cards()[0].querySelector<HTMLElement>('[aria-label="Drag"]')!;
		firstGrip.focus();
		await userEvent.keyboard('{ArrowLeft}');
		expect(cards()).toHaveLength(3);
		await userEvent.keyboard('{ArrowRight}');
		await expect.poll(() => cards().length).toBe(3);
		expect(cards()[0].style.backgroundColor).toBe('rgb(47, 111, 106)');
		expect(cards()[0].dataset.locked).toBe('false');
		expect(cards()[1].style.backgroundColor).toBe('rgb(29, 43, 42)');
		expect(cards()[1].dataset.locked).toBe('true');
		expect(onMove).not.toHaveBeenCalled();
	});

	it('reorders by DataTransfer drag and moves locks with the colour', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [true, false, false]
		});
		const cards = () => screen.container.querySelectorAll<HTMLElement>('[role="listitem"]');
		const first = cards()[0];
		const second = cards()[1];
		await page.elementLocator(first).hover();
		const grip = first.querySelector<HTMLElement>('[aria-label="Drag"]')!;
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
		await expect.poll(() => cards()[0].style.backgroundColor).toBe('rgb(47, 111, 106)');
		expect(cards()[1].style.backgroundColor).toBe('rgb(29, 43, 42)');
		expect(cards()[1].dataset.locked).toBe('true');
	});

	it('blocks removal at two colours', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '8fd0c0'],
			locked: [false, false]
		});
		const cards = () => screen.container.querySelectorAll<HTMLElement>('[role="listitem"]');
		await page.elementLocator(cards()[0]).hover();
		await page
			.elementLocator(cards()[0].querySelector<HTMLElement>('button[aria-label="Remove"]')!)
			.click();
		await expect.poll(() => cards().length).toBe(2);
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
		const cards = () => screen.container.querySelectorAll<HTMLElement>('[role="listitem"]');
		expect(cards()).toHaveLength(16);
		const addButton = cards()[0].querySelector<HTMLElement>(
			'button[aria-label="Add colour between these two colours"]'
		)!;
		addButton.focus();
		addButton.click();
		await expect.poll(() => cards().length).toBe(16);
	});

	it('suppresses global shortcuts while typing in the picker dialog', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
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

	it('renders Figma Disabled read-only with dimmed swatch fill, full-opacity info, and no interactive children', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5', disabled: true });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		expect(card.dataset.view).toBe('disabled');
		expect(card.getAttribute('aria-disabled')).toBe('true');
		expect(getComputedStyle(card).opacity).toBe('1');

		const surface = card.querySelector<SVGElement>('svg[viewBox]')!;
		expect(getComputedStyle(surface).opacity).toBe('0.4');
		const code = card.querySelector<HTMLElement>('.material-color-code')!;
		expect(code.textContent?.trim()).toBe('2274A5');
		expect(getComputedStyle(code).color).toBe('rgb(245, 245, 245)');
		expect(getComputedStyle(code).backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
		expect(card.textContent).toContain('Cloisonné');
		expect(
			card.querySelectorAll('button, input, a, [role="button"], [tabindex], [draggable="true"]')
		).toHaveLength(0);
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('[data-picker-frame]')).toBeNull();

		const path = () => card.querySelector('svg[viewBox] path')!.getAttribute('d') ?? '';
		await page.elementLocator(card).hover();
		expect(path()).toContain('M 24 0');
		expect(path()).not.toContain('V 25');
		expect(card.querySelectorAll('button')).toHaveLength(0);
	});

	it('lets Disabled take precedence over a provided contrast model', async () => {
		const model = contrastViewFor(0, ['2274a5', 'e7eb90'], [0, 1])!;
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			disabled: true,
			contrast: model
		});
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		expect(card.dataset.view).toBe('disabled');
		expect(card.getAttribute('aria-disabled')).toBe('true');
		expect(card.textContent).not.toContain('Contrast ratio');
		expect(card.querySelector('[role="group"][aria-label="Contrast check results"]')).toBeNull();
		expect(card.querySelector('button')).toBeNull();
	});

	it('renders the Contrast Check view while suppressing hover chrome, actions, add, picker, and drag paths', async () => {
		const onCopyHex = vi.fn();
		const model = contrastViewFor(0, ['e7eb90', '632b30'], [0, 1])!;
		const screen = await render(SwatchCardHarness, {
			hex: 'e7eb90',
			locked: false,
			contrast: model,
			onCopyHex
		});
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		expect(card.dataset.view).toBe('contrast');
		expect(card.getAttribute('aria-disabled')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('[aria-label="Drag"]')).toBeNull();
		expect(card.querySelector('[aria-label="Check contrast"]')).toBeNull();
		expect(
			card.querySelector('button[aria-label="Add colour between these two colours"]')
		).toBeNull();
		expect(card.querySelector('[data-picker-frame]')).toBeNull();

		const buttons = card.querySelectorAll<HTMLButtonElement>('button');
		expect(buttons).toHaveLength(1);
		expect(buttons[0].getAttribute('aria-label')).toBe('Copy #e7eb90');
		expect(card.querySelector('[data-view="contrast"]')).toBeNull();
		expect(
			card.querySelector('[role="group"][aria-label="Contrast check results"]')
		).not.toBeNull();
		expect(
			card.querySelector(
				'[role="group"][aria-label="Large text preview: AA Pass, AAA Pass. Contrast ratio 8.69:1."]'
			)
		).not.toBeNull();

		const path = () => card.querySelector('svg[viewBox] path')!.getAttribute('d') ?? '';
		await page.elementLocator(card).hover();
		expect(path()).toContain('M 24 0');
		expect(path()).not.toContain('V 25');
		expect(card.querySelector('.material-swatch-controls')).toBeNull();

		buttons[0].click();
		expect(onCopyHex).toHaveBeenCalledWith('#e7eb90');
	});

	it('keeps the Contrast Check view static for locked swatches and closes local states on entry', async () => {
		const model = contrastViewFor(0, ['e7eb90', '632b30'], [0, 1])!;
		const screen = await render(SwatchCardHarness, { hex: 'e7eb90', locked: true });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Shades' }).click();
		expect(card.dataset.shadesOpen).toBe('true');

		await screen.rerender({ hex: 'e7eb90', locked: true, contrast: model });
		await expect.poll(() => card.dataset.view).toBe('contrast');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(card.dataset.pickerOpen).toBeUndefined();
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('button[aria-label="Unlock"]')).toBeNull();
		expect(card.querySelector('[data-glyph="closed"]')).toBeNull();
		const path = () => card.querySelector('svg[viewBox] path')!.getAttribute('d') ?? '';
		await page.elementLocator(card).hover();
		expect(path()).not.toContain('V 25');

		await screen.rerender({ hex: 'e7eb90', locked: true, contrast: null });
		await expect.poll(() => card.dataset.view).toBe('default');
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Edit' }).click();
		await expect.element(page.getByRole('dialog', { name: 'Colour picker' })).toBeVisible();
		expect(card.dataset.pickerOpen).toBe('true');

		await screen.rerender({ hex: 'e7eb90', locked: true, contrast: model });
		await expect.poll(() => card.dataset.view).toBe('contrast');
		expect(card.dataset.pickerOpen).toBeUndefined();
		await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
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
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		const toggle = controls.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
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
		expect(card.querySelector('svg[viewBox="0 0 16 36"]')).toBeNull();
		const ladder = card.querySelector<HTMLElement>('[data-shades-view]')!;
		expect(ladder.id).toBe(ladderId);
		expect(ladder.querySelectorAll('[data-shade-row]')).toHaveLength(25);
		const selectedRow = card.querySelector<HTMLButtonElement>(
			'[data-shade-row][data-selected="true"]'
		)!;
		await expect.poll(() => document.activeElement).toBe(selectedRow);

		const actions = card.querySelector<HTMLElement>('.material-swatch-actions')!;
		expect(actions.inert).toBe(true);
		expect(actions.dataset.actionsState).toBe('closed');
		await expect.poll(() => getComputedStyle(actions).opacity).toBe('0');
		const grip = actions.querySelector<HTMLElement>('[aria-label="Drag"]')!;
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
		const returned = card.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
		expect(returned.getAttribute('aria-pressed')).toBe('false');
		expect(returned.getAttribute('data-state')).toBe('closed');
		expect(document.activeElement).not.toBe(returned);
		expect(hasShadesTooltip()).toBe(false);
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
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Shades' }).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		const rows = Array.from(card.querySelectorAll<HTMLButtonElement>('[data-shade-row]'));
		const lighter = rows.find((row) => row.getAttribute('aria-label')?.includes('2684BA'))!;
		expect(lighter.getAttribute('aria-label')).toBe('Use 2684BA (ΔL +0.060)');
		await page.elementLocator(lighter).click();
		await expect.poll(() => card.dataset.view).toBe('default');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(onShadeSelect).toHaveBeenCalledTimes(1);
		expect(onShadeSelect).toHaveBeenCalledWith('2684ba');
		expect(onToggleLock).not.toHaveBeenCalled();
		expect(onHexChange).not.toHaveBeenCalled();
		expect(card.dataset.locked).toBe('false');
		await expect.poll(() => card.style.backgroundColor).toBe('rgb(38, 132, 186)');
		const returned = card.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
		expect(returned.getAttribute('aria-pressed')).toBe('false');
		expect(returned.getAttribute('data-state')).toBe('closed');
		expect(document.activeElement).not.toBe(returned);
		expect(hasShadesTooltip()).toBe(false);
	});

	it('returns focus to the toggle on keyboard base-row exit after a pointer open', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Shades' }).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		const selectedRow = card.querySelector<HTMLButtonElement>(
			'[data-shade-row][data-selected="true"]'
		)!;
		await expect.poll(() => document.activeElement).toBe(selectedRow);

		await userEvent.keyboard('{Enter}');
		await expect.poll(() => card.dataset.view).toBe('default');
		expect(card.dataset.shadesOpen).toBeUndefined();
		const returned = card.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
		await expect.poll(() => document.activeElement).toBe(returned);
	});

	it('closes Shades on Escape only while focus is inside the card and returns focus to the toggle', async () => {
		const onShadeSelect = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onShadeSelect });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Shades' }).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		const selectedRow = card.querySelector<HTMLButtonElement>(
			'[data-shade-row][data-selected="true"]'
		)!;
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
			const returned = card.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
			await expect.poll(() => document.activeElement).toBe(returned);
			expect(onShadeSelect).not.toHaveBeenCalled();

			await page.elementLocator(card).hover();
			await page.elementLocator(returned).click();
			await expect.poll(() => card.dataset.view).toBe('shades');
			const reopenedRow = card.querySelector<HTMLButtonElement>(
				'[data-shade-row][data-selected="true"]'
			)!;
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
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Shades' }).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		const selectedRow = card.querySelector<HTMLButtonElement>(
			'[data-shade-row][data-selected="true"]'
		)!;
		await expect.poll(() => document.activeElement).toBe(selectedRow);
		card.dispatchEvent(new PointerEvent('pointerleave', { relatedTarget: null }));

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => card.dataset.view).toBe('default');
		expect(card.dataset.shadesOpen).toBeUndefined();
		const returned = card.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(controls.dataset.controlsState).toBe('open');
		expect(returned.closest('[inert]')).toBeNull();
		await expect.poll(() => document.activeElement).toBe(returned);
	});

	it('closes Shades when entering split mode and returns to split after exiting Shades opened from split', async () => {
		const splitModel = colorblindSplitPalette(['2274a5', 'e7eb90'], 'protanopia')[0];
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Shades' }).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		expect(card.querySelector('[data-shades-view]')).not.toBeNull();

		await screen.rerender({ hex: '2274a5', split: splitModel });
		await expect.poll(() => card.dataset.view).toBe('split');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).not.toBeNull();
		expect(card.querySelector('[data-split-part="original"]')).not.toBeNull();

		await page.elementLocator(card).hover();
		await expect
			.poll(() =>
				card.querySelector('.material-swatch-controls')?.getAttribute('data-controls-state')
			)
			.toBe('open');
		const splitToggle = card.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
		await page.elementLocator(splitToggle).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		expect(card.dataset.shadesOpen).toBe('true');
		expect(card.querySelector('[data-shades-view]')).not.toBeNull();
		expect(card.querySelector('[data-split-part]')).toBeNull();
		expect(card.querySelector('svg[viewBox="0 0 16 36"]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		const actions = card.querySelector<HTMLElement>('.material-swatch-actions')!;
		expect(actions.inert).toBe(true);
		expect(actions.dataset.actionsState).toBe('closed');

		const baseRow = card.querySelector<HTMLButtonElement>(
			'[data-shade-row][data-selected="true"]'
		)!;
		await page.elementLocator(baseRow).click();
		await expect.poll(() => card.dataset.view).toBe('split');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('[data-split-part="original"]')).not.toBeNull();
		expect(card.querySelector('svg[viewBox="0 0 16 36"]')).not.toBeNull();
		const returnedToggle = card.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
		expect(returnedToggle.getAttribute('data-state')).toBe('closed');
		expect(document.activeElement).not.toBe(returnedToggle);
		expect(hasShadesTooltip()).toBe(false);
	});

	it('closes Shades on Disabled entry without stealing focus', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Shades' }).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		await screen.rerender({ hex: '2274a5', disabled: true });
		await expect.poll(() => card.dataset.view).toBe('disabled');
		expect(card.dataset.shadesOpen).toBeUndefined();
		expect(card.querySelector('[data-shades-view]')).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBeNull();
		expect(card.querySelector('button')).toBeNull();
	});

	it('keeps focused shade-row Space/Enter from reaching window shortcuts while digits and L/U still do', async () => {
		const onShadeSelect = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onShadeSelect });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Shades' }).click();
		await expect.poll(() => card.dataset.view).toBe('shades');
		const seen: string[] = [];
		const listener = (event: KeyboardEvent) => seen.push(event.key);
		window.addEventListener('keydown', listener);
		try {
			const rows = Array.from(card.querySelectorAll<HTMLButtonElement>('[data-shade-row]'));
			const nonBase = rows.find((row) => row.getAttribute('aria-label')?.includes('2684BA'))!;
			nonBase.focus();
			await userEvent.keyboard('{Enter}');
			expect(onShadeSelect).toHaveBeenCalledTimes(1);
			expect(onShadeSelect).toHaveBeenCalledWith('2684ba');
			expect(seen).toEqual([]);
			await expect.poll(() => card.dataset.view).toBe('default');

			await page.elementLocator(card).hover();
			await screen.getByRole('button', { name: 'Shades' }).click();
			await expect.poll(() => card.dataset.view).toBe('shades');
			const base = card.querySelector<HTMLButtonElement>('[data-shade-row][data-selected="true"]')!;
			await expect.poll(() => document.activeElement).toBe(base);
			await userEvent.keyboard(' ');
			expect(seen).toEqual([]);
			expect(onShadeSelect).toHaveBeenCalledTimes(1);
			await expect.poll(() => card.dataset.view).toBe('default');

			await page.elementLocator(card).hover();
			await screen.getByRole('button', { name: 'Shades' }).click();
			await expect.poll(() => card.dataset.view).toBe('shades');
			const focusedRow = card.querySelector<HTMLButtonElement>(
				'[data-shade-row][data-selected="true"]'
			)!;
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
