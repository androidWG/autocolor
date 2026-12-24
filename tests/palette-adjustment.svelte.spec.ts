import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { handleShortcutEvent } from '#lib/browser/shortcuts';
import PaletteAdjustmentHarness from './helpers/PaletteAdjustmentHarness.svelte';
import '../src/routes/layout.css';

describe('PaletteAdjustment', () => {
	it('names the adjustment group and exposes four ranged sliders with editable values', async () => {
		const onValueChange = vi.fn();
		const screen = await render(PaletteAdjustmentHarness, { onValueChange });
		const group = page.getByRole('group', { name: 'Palette adjustment' });
		await expect.element(group).toBeVisible();
		expect(screen.container.querySelectorAll('button')).toHaveLength(0);

		const expected = [
			['Hue', '-180', '180'],
			['Saturation', '-100', '100'],
			['Brightness', '-100', '100'],
			['Temperature', '-100', '100']
		] as const;
		for (const [label, min, max] of expected) {
			const slider = page.getByRole('slider', { name: label });
			await expect.element(slider).toBeVisible();
			expect(slider.element().getAttribute('aria-valuemin')).toBe(min);
			expect(slider.element().getAttribute('aria-valuemax')).toBe(max);
			expect(slider.element().getAttribute('aria-valuenow')).toBe('0');
			const field = page.getByRole('textbox', { name: `Edit ${label}` });
			await expect.element(field).toHaveValue('0');
			expect((field.element() as HTMLInputElement).inputMode).toBe('numeric');
			expect(field.element().getAttribute('autocomplete')).toBe('off');
			expect(field.element().getAttribute('spellcheck')).toBe('false');
		}

		const hue = page.getByRole('slider', { name: 'Hue' });
		await hue.click();
		await userEvent.keyboard('{ArrowRight}');
		await expect.element(page.getByRole('textbox', { name: 'Edit Hue' })).toHaveValue('+1');
		expect(onValueChange).toHaveBeenLastCalledWith({
			hue: 1,
			saturation: 0,
			brightness: 0,
			temperature: 0
		});
	});

	it('accepts signed integers, clamps on commit and reverts invalid drafts on blur', async () => {
		const onValueChange = vi.fn();
		await render(PaletteAdjustmentHarness, { onValueChange });
		const hue = page.getByRole('textbox', { name: 'Edit Hue' });
		const saturation = page.getByRole('textbox', { name: 'Edit Saturation' });
		const brightness = page.getByRole('textbox', { name: 'Edit Brightness' });
		const temperature = page.getByRole('textbox', { name: 'Edit Temperature' });

		await hue.click();
		await userEvent.keyboard('-150{Enter}');
		await expect.element(hue).toHaveValue('-150');
		expect(onValueChange).toHaveBeenLastCalledWith({
			hue: -150,
			saturation: 0,
			brightness: 0,
			temperature: 0
		});

		await saturation.fill('-150');
		await userEvent.keyboard('{Enter}');
		await expect.element(saturation).toHaveValue('-100');
		await brightness.fill('200');
		await userEvent.keyboard('{Enter}');
		await expect.element(brightness).toHaveValue('100');
		await expect.element(brightness).toHaveAttribute('aria-invalid', 'false');
		await temperature.fill('-999');
		await userEvent.keyboard('{Enter}');
		await expect.element(temperature).toHaveValue('-100');

		await hue.fill('-');
		await expect.element(hue).toHaveValue('-');
		await expect.element(hue).toHaveAttribute('aria-invalid', 'true');
		await hue.fill('12.5');
		await expect.element(hue).toHaveValue('');
		await expect.element(hue).toHaveAttribute('aria-invalid', 'true');
		(hue.element() as HTMLInputElement).blur();
		await expect.element(hue).toHaveValue('-150');
		await expect.element(brightness).toHaveValue('+100');
		expect(onValueChange).toHaveBeenLastCalledWith({
			hue: -150,
			saturation: -100,
			brightness: 100,
			temperature: -100
		});
	});

	it('rejects malformed input as a whole and discards pending text on Escape without shortcuts', async () => {
		const onValueChange = vi.fn();
		const action = vi.fn();
		await render(PaletteAdjustmentHarness, { onValueChange });
		const field = page.getByRole('textbox', { name: 'Edit Hue' });
		const input = field.element() as HTMLInputElement;
		await field.click();
		await userEvent.keyboard('15');
		input.blur();
		expect(onValueChange).toHaveBeenLastCalledWith({
			hue: 15,
			saturation: 0,
			brightness: 0,
			temperature: 0
		});

		function keydown(event: KeyboardEvent) {
			handleShortcutEvent(event, 4, action, null, true);
		}
		window.addEventListener('keydown', keydown);
		try {
			await field.click();
			await userEvent.keyboard('4.2');
			expect(input.value).toBe('');
			await expect.element(field).toHaveAttribute('aria-invalid', 'true');
			await userEvent.keyboard('l');
			expect(input.value).toBe('');
			await userEvent.keyboard('{Escape}');
			expect(document.activeElement).not.toBe(input);
			await expect.element(field).toHaveValue('+15');
			expect(action).not.toHaveBeenCalled();
			expect(onValueChange).toHaveBeenLastCalledWith({
				hue: 15,
				saturation: 0,
				brightness: 0,
				temperature: 0
			});
		} finally {
			window.removeEventListener('keydown', keydown);
		}
	});
});
