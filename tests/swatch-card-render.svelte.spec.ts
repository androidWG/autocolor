import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import { cardOf, pathOf } from './helpers/swatch';
import '../src/routes/layout.css';

describe('SwatchCard render', () => {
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

	it('opens the notch on hover', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		const restPath = pathOf(card);
		await page.elementLocator(card).hover();
		await expect.poll(() => pathOf(card)).not.toBe(restPath);
	});

	it('keeps the notch actions on the app theme while the overlay keeps the swatch tone', async () => {
		const screen = await render(SwatchCardHarness, { hex: '1d2b2a', theme: 'light' });
		const card = cardOf(screen.container);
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
		const card = cardOf(screen.container);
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
});
