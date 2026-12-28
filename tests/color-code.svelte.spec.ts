import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ColorCodeHarness from './helpers/ColorCodeHarness.svelte';
import '../src/routes/layout.css';

const TONE_CASES = [
	{
		overlayTone: 'dark',
		ink: 'rgb(25, 25, 25)',
		fill: 'rgba(255, 255, 255, 0.35)',
		stroke: 'rgba(255, 255, 255, 0.2)'
	},
	{
		overlayTone: 'light',
		ink: 'rgb(245, 245, 245)',
		fill: 'rgba(0, 0, 0, 0.25)',
		stroke: 'rgba(0, 0, 0, 0.2)'
	}
] as const;

describe('ColorCode', () => {
	it('renders glass and transparent variants over both overlay tones', async () => {
		for (const context of TONE_CASES) {
			for (const variant of ['glass', 'transparent'] as const) {
				const screen = await render(ColorCodeHarness, {
					hex: '2274a5',
					variant,
					theme: 'light',
					overlayTone: context.overlayTone
				});
				const chip = screen.container.querySelector<HTMLElement>('.material-color-code')!;
				const label = `${variant}/${context.overlayTone}`;
				expect(chip.textContent?.trim(), label).toBe('2274A5');
				expect(chip.getBoundingClientRect().height, label).toBe(38);
				const style = getComputedStyle(chip);
				expect(style.color, label).toBe(context.ink);
				expect(style.borderRadius, label).toBe('12px');
				expect(style.fontFamily.toLowerCase(), label).toContain('space mono');
				expect(style.fontSize, label).toBe('24px');
				expect(style.lineHeight, label).toBe('28px');
				expect(style.fontWeight, label).toBe('700');
				expect(style.padding, label).toBe('10px 12px');
				expect(style.textTransform, label).toBe('uppercase');
				const rim = getComputedStyle(chip, '::before');
				if (variant === 'glass') {
					expect(style.backgroundColor, label).toBe(context.fill);
					expect(style.boxShadow, label).not.toBe('none');
					expect(parseFloat(style.borderTopWidth), label).toBeGreaterThan(0);
					expect(rim.backgroundImage, label).toContain('conic-gradient');
					expect(rim.backgroundColor, label).toBe(context.stroke);
				} else {
					expect(style.backgroundColor, label).toBe('rgba(0, 0, 0, 0)');
					expect(style.boxShadow, label).toBe('none');
					expect(style.borderTopWidth, label).toBe('0px');
					expect(rim.backgroundImage, label).toBe('none');
					expect(rim.backgroundColor, label).toBe('rgba(0, 0, 0, 0)');
				}
				await screen.unmount();
			}
		}
	});

	it('keeps the transparent variant transparent on hover outside split chrome', async () => {
		document.documentElement.dataset.reduceMotion = 'true';
		try {
			const screen = await render(ColorCodeHarness, {
				hex: '2274a5',
				variant: 'transparent',
				theme: 'light',
				overlayTone: 'light'
			});
			const chip = screen.container.querySelector<HTMLElement>('.material-color-code')!;
			await page.elementLocator(chip).hover();
			const style = getComputedStyle(chip);
			expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
			expect(style.boxShadow).toBe('none');
			expect(getComputedStyle(chip, '::after').backgroundImage).toBe('none');
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}
	});
});
