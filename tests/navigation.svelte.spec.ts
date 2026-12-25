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
		for (const name of ['Protanopia', 'Deuteranopia', 'Tritanopia', 'Achromatopsia']) {
			await expect.element(page.getByRole('menuitemradio', { name, exact: true })).toBeVisible();
		}
		expect(menu.element().textContent).not.toContain('Color blindness type');
	});

	it('lets the tweak palette sliders fill the available width', async () => {
		const { innerWidth, innerHeight } = window;
		await page.viewport(1200, 400);
		try {
			const screen = await render(NavigationHarness, { mode: 'tweak' });
			const header = screen.container.querySelector<HTMLElement>('header')!;
			const adjustment = screen.getByRole('group', { name: 'Palette adjustment' }).element();
			expect(adjustment.getBoundingClientRect().width).toBeGreaterThan(600);
			expect(header.querySelectorAll('[role="slider"]')).toHaveLength(4);
			const sliders = Array.from(header.querySelectorAll<HTMLElement>('[data-fluid="true"]'));
			expect(sliders).toHaveLength(4);
			for (const slider of sliders) {
				expect(slider.getBoundingClientRect().width).toBeGreaterThan(100);
			}
			expect(header.querySelectorAll('input[inputmode="numeric"]')).toHaveLength(4);
			const hue = screen.getByRole('textbox', { name: 'Edit Hue' });
			await hue.fill('-200');
			await userEvent.keyboard('{Enter}');
			await expect.element(hue).toHaveValue('-180');
		} finally {
			await page.viewport(innerWidth, innerHeight);
		}
	});
});
