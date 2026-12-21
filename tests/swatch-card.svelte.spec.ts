import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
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
		await lockButton.click();
		expect(onToggleLock).toHaveBeenCalledOnce();

		const remove = screen.getByRole('button', { name: 'Remove' });
		await remove.hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Remove');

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
});
