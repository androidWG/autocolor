import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import NavigationHarness from './helpers/NavigationHarness.svelte';
import '../src/routes/layout.css';

describe('Navigation', () => {
	it('shows the mode label in interface style and no method dropdown in contrast mode', async () => {
		const screen = await render(NavigationHarness, { mode: 'contrast' });
		const label = screen.getByText('Contrast Check');
		await expect.element(label).toBeVisible();
		const style = getComputedStyle(label.element());
		expect(style.fontFamily.toLowerCase()).toContain('dm sans');
		expect(style.fontSize).toBe('14px');
		expect(style.fontWeight).toBe('400');
		expect(screen.container.querySelectorAll('header [aria-haspopup="menu"]')).toHaveLength(0);
	});

	it('shows bare colorblind option names', async () => {
		const screen = await render(NavigationHarness, {
			mode: 'colorblind',
			onColorblindTypeChange: vi.fn()
		});
		const trigger = screen.container.querySelector('header [aria-haspopup="menu"]') as HTMLElement;
		trigger.click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		const text = menu.element().textContent ?? '';
		expect(text).toContain('Protanopia');
		expect(text).not.toContain('Color blindness type');
	});

	it('lets the tweak palette sliders fill the available width', async () => {
		await page.viewport(1200, 400);
		try {
			const screen = await render(NavigationHarness, { mode: 'tweak' });
			const header = screen.container.querySelector<HTMLElement>('header')!;
			const adjustment = header.querySelector<HTMLElement>('.max-w-\\[800px\\]')!;
			expect(adjustment.getBoundingClientRect().width).toBeGreaterThan(600);
			const tracks = Array.from(header.querySelectorAll<HTMLElement>('[role="slider"]'));
			expect(tracks).toHaveLength(4);
			const roots = Array.from(header.querySelectorAll<HTMLElement>('.material-slider-track'));
			for (const track of roots) {
				expect(track.parentElement?.getBoundingClientRect().width).toBeGreaterThan(100);
			}
			expect(header.querySelectorAll('input[inputmode="numeric"]')).toHaveLength(4);
			const hue = screen.getByRole('textbox', { name: 'Edit Hue' });
			await hue.fill('-200');
			await userEvent.keyboard('{Enter}');
			await expect.element(hue).toHaveValue('-180');
		} finally {
			await page.viewport(414, 896);
		}
	});
});
