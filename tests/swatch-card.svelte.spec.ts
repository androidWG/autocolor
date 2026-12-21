import { describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { formatPickerColor } from '#lib/color';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import PaletteHarness from './helpers/PaletteHarness.svelte';
import '../src/routes/layout.css';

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

	it('renders the notch drag handle flat with grab cursors and keeps contrast a button', async () => {
		const onContrast = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onContrast });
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
		await contrast.click();
		expect(onContrast).toHaveBeenCalledOnce();
	});

	it('replaces the Controls copy button with a Shades toggle and tooltip', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(controls.querySelector('button[aria-label="Copy"]')).toBeNull();
		const shades = controls.querySelector<HTMLButtonElement>('button[aria-label="Shades"]')!;
		expect(shades).not.toBeNull();
		expect(shades.getAttribute('aria-pressed')).toBe('false');
		expect(shades.getAttribute('title')).toBeNull();
		await page.elementLocator(shades).hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Shades');
		await page.elementLocator(shades).click();
		await expect.poll(() => shades.getAttribute('aria-pressed')).toBe('true');
		expect(card.dataset.shadesOpen).toBe('true');
		await page.elementLocator(shades).click();
		await expect.poll(() => shades.getAttribute('aria-pressed')).toBe('false');
		expect(card.dataset.shadesOpen).toBeUndefined();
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
		expect(card.querySelector('svg path')!.getAttribute('d')).toContain('V 25');
	});

	it('collapses to a 62px lock-only pill when locking while active and expands on unlock', async () => {
		const onToggleLock = vi.fn();
		const screen = await render(SwatchCardHarness, { hex: '2274a5', onToggleLock });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(controls.dataset.controlsState).toBe('open');
		await screen.getByRole('button', { name: 'Lock' }).click();
		expect(onToggleLock).toHaveBeenLastCalledWith(true);
		await expect.poll(() => controls.dataset.controlsState).toBe('collapsed');
		await expect.poll(() => Math.round(controls.getBoundingClientRect().height)).toBe(62);
		for (const group of card.querySelectorAll<HTMLElement>('.material-swatch-controls-group')) {
			expect(group.inert).toBe(true);
		}
		const lockedButton = screen.getByRole('button', { name: 'Unlock' });
		expect(lockedButton.element().getAttribute('aria-pressed')).toBe('true');
		expect(controls.querySelector('[data-glyph="closed"]')).not.toBeNull();
		await lockedButton.click();
		expect(onToggleLock).toHaveBeenLastCalledWith(false);
		await expect.poll(() => controls.dataset.controlsState).toBe('open');
		await expect.poll(() => Math.round(controls.getBoundingClientRect().height)).toBe(212);
		for (const group of card.querySelectorAll<HTMLElement>('.material-swatch-controls-group')) {
			expect(group.inert).toBe(false);
		}
	});

	it('resets the collapse after leaving and re-hovering a locked card', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Lock' }).click();
		await expect.poll(() => controls.dataset.controlsState).toBe('collapsed');
		(document.activeElement as HTMLElement | null)?.blur();
		const stage = card.parentElement!;
		await page.elementLocator(stage).hover({ position: { x: 2, y: 2 } });
		await expect.poll(() => controls.dataset.controlsState).toBe('locked-rest');
		await page.elementLocator(card).hover();
		await expect.poll(() => controls.dataset.controlsState).toBe('open');
	});

	it('snaps the Controls collapse when reduced motion is preferred', async () => {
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
			expect(controls.dataset.controlsState).toBe('collapsed');
			expect(Math.round(controls.getBoundingClientRect().height)).toBe(62);
		} finally {
			await session.send('Emulation.setEmulatedMedia', { features: [] });
		}
	});

	it('opens the in-swatch picker frame at y52 with the four-button picker Controls layout', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		await page.elementLocator(card).hover();
		const edit = screen.getByRole('button', { name: 'Edit' });
		expect(edit.element().getAttribute('aria-expanded')).toBe('false');
		await edit.click();
		await expect.poll(() => edit.element().getAttribute('aria-expanded')).toBe('true');
		const dialog = page.getByRole('dialog', { name: 'Colour picker' });
		await expect.element(dialog).toBeVisible();
		const frame = card.querySelector<HTMLElement>('[data-picker-frame]')!;
		expect(edit.element().getAttribute('aria-controls')).toBe(frame.id);
		const cardBox = card.getBoundingClientRect();
		const frameBox = frame.getBoundingClientRect();
		expect(frameBox.width).toBe(250);
		expect(frameBox.height).toBe(292);
		expect(Math.round(frameBox.top - cardBox.top)).toBe(52);
		expect(
			Math.round(frameBox.left + frameBox.width / 2 - (cardBox.left + cardBox.width / 2))
		).toBe(0);
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		expect(controls.dataset.controlsLayout).toBe('picker');
		expect(controls.dataset.controlsState).toBe('open');
		expect(Math.round(controls.getBoundingClientRect().height)).toBe(212);
		for (const name of ['Close colour picker', 'Shades', 'Switch picker layout', 'Edit']) {
			expect(screen.getByRole('button', { name }).element()).toBeInstanceOf(HTMLButtonElement);
		}
		expect(screen.container.querySelector('[aria-label="Lock"]')).toBeNull();
		const picker = frame.querySelector<HTMLElement>('.material-picker-card')!;
		expect(picker.dataset.variant).toBe('sliders');
		expect(picker.getBoundingClientRect()).toMatchObject({ width: 200, height: 280 });
		const close = screen.getByRole('button', { name: 'Close colour picker' });
		await close.click();
		await expect.poll(() => edit.element().getAttribute('aria-expanded')).toBe('false');
		expect(card.querySelector('[data-picker-frame]')).toBeNull();
		expect(document.activeElement).toBe(edit.element());
		await edit.click();
		await expect.poll(() => edit.element().getAttribute('aria-expanded')).toBe('true');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => edit.element().getAttribute('aria-expanded')).toBe('false');
		await edit.click();
		await expect.poll(() => edit.element().getAttribute('aria-expanded')).toBe('true');
		await edit.click();
		await expect.poll(() => edit.element().getAttribute('aria-expanded')).toBe('false');
	});

	it('edits hex, pad and slider values and toggles format and variant through callbacks', async () => {
		const onHexChange = vi.fn();
		const onFormatChange = vi.fn();
		const onPickerVariantChange = vi.fn();
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			onHexChange,
			onFormatChange,
			onPickerVariantChange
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
		await screen.getByRole('button', { name: 'Colour format Hex' }).click();
		await page.getByRole('menuitemradio', { name: 'HSB' }).click();
		expect(onFormatChange).toHaveBeenCalledWith('hsb');
		const picker = card.querySelector<HTMLElement>('.material-picker-card')!;
		const slider = screen.getByRole('textbox', { name: 'Edit Hue' });
		await expect.element(slider).toBeVisible();
		const swap = screen.getByRole('button', { name: 'Switch picker layout' });
		expect(swap.element().getAttribute('aria-pressed')).toBe('true');
		await swap.click();
		expect(onPickerVariantChange).toHaveBeenCalledWith('hex');
		await expect.poll(() => swap.element().getAttribute('aria-pressed')).toBe('false');
		expect(picker.dataset.variant).toBe('hex');
		await expect.poll(() => picker.querySelector('[data-track="hue"]')).toBeNull();
		await swap.click();
		expect(onPickerVariantChange).toHaveBeenLastCalledWith('sliders');
		expect(picker.dataset.variant).toBe('sliders');
		await expect.element(screen.getByRole('textbox', { name: 'Edit Hue' })).toBeVisible();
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

	it('blocks removal at two colours with a min-slots status', async () => {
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
		expect(screen.container.querySelector('[aria-live="polite"]')!.textContent).toContain(
			'at least 2'
		);
	});

	it('caps adding at sixteen colours with a max-slots status', async () => {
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
		expect(screen.container.querySelector('[aria-live="polite"]')!.textContent).toContain('16');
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
});
