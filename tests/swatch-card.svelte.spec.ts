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

	it('opens the notch and shrinks top corners on hover', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('[role="listitem"]')!;
		const path = () => card.querySelector('svg path')!.getAttribute('d') ?? '';
		expect(path()).toContain('M 24 0');
		await page.elementLocator(card).hover();
		await expect.poll(() => path()).toContain('M 18 0');
		await expect.poll(() => path()).toContain('V 25');
	});
});
