import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Slider from '#lib/components/kit/Slider.svelte';
import '../src/routes/layout.css';

describe('Slider', () => {
	it('exposes ARIA and changes value with arrow keys', async () => {
		const onValueChange = vi.fn();
		await render(Slider, {
			label: 'Hue',
			value: 0,
			track: 'hue',
			min: -180,
			max: 180,
			onValueChange
		});
		const thumb = page.getByRole('slider', { name: 'Hue' });
		await expect.element(thumb).toBeVisible();
		expect(thumb.element().getAttribute('aria-valuenow')).toBe('0');
		expect(thumb.element().getAttribute('aria-valuemin')).toBe('-180');
		expect(thumb.element().getAttribute('aria-valuemax')).toBe('180');
		expect(document.querySelector('[data-track="hue"]')).not.toBeNull();
		await thumb.click();
		await userEvent.keyboard('{ArrowRight}');
		expect(onValueChange).toHaveBeenCalled();
		const value: unknown = onValueChange.mock.calls.at(-1)?.[0];
		expect(typeof value).toBe('number');
		expect(value as number).toBeGreaterThan(0);
	});

	it('renders the formatted value label', async () => {
		await render(Slider, { label: 'Saturation', value: -21, track: 'saturation' });
		await expect.element(page.getByText('Saturation')).toBeVisible();
		await expect.element(page.getByText('-21')).toBeVisible();
	});
});
