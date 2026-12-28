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

	it('renders a 46px bar with centered 31px Medium sliders and visible midpoint markers', async () => {
		const screen = await render(PaletteAdjustmentHarness, {});
		const group = screen.getByRole('group', { name: 'Palette adjustment' }).element();
		const groupBox = group.getBoundingClientRect();
		expect(groupBox.height).toBe(46);
		const sliders = Array.from(group.querySelectorAll<HTMLElement>('[data-size="md"]'));
		expect(sliders).toHaveLength(4);
		for (const slider of sliders) {
			const box = slider.getBoundingClientRect();
			expect(box.height).toBe(31);
			expect(box.top - groupBox.top).toBeCloseTo((46 - 31) / 2, 1);
			expect(slider.firstElementChild!.getBoundingClientRect().height).toBe(9);
			const rail = slider.querySelector<HTMLElement>('.material-slider-track')!.parentElement!;
			expect(rail.getBoundingClientRect().top - box.top).toBe(13);
			expect(rail.getBoundingClientRect().height).toBe(18);
			const dot = rail.querySelector<HTMLElement>('span[aria-hidden="true"]')!;
			expect(getComputedStyle(dot).display).not.toBe('none');
			expect(dot.getBoundingClientRect()).toMatchObject({ width: 3, height: 3 });
		}
	});

	it('accepts signed integers, clamps each slider range on commit and reverts invalid drafts on blur', async () => {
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
		(hue.element() as HTMLInputElement).blur();
		await expect.element(hue).toHaveValue('-150');
		expect(onValueChange).toHaveBeenLastCalledWith({
			hue: -150,
			saturation: -100,
			brightness: 100,
			temperature: -100
		});
	});

	it('snaps pointer drags near zero while keeping keyboard stepping and exact entry', async () => {
		const { innerWidth, innerHeight } = window;
		await page.viewport(1200, 400);
		try {
			const onValueChange = vi.fn();
			await render(PaletteAdjustmentHarness, {
				initial: { hue: 50, saturation: 0, brightness: 0, temperature: 0 },
				onValueChange
			});
			const hue = page.getByRole('slider', { name: 'Hue' }).element();
			const box = hue.closest<HTMLElement>('[data-slider-root]')!.getBoundingClientRect();
			const center = box.left + box.width / 2;
			const y = box.top + box.height / 2;
			const inside = center + Math.max(1, box.width * 0.02 * 0.5);

			hue.dispatchEvent(
				new PointerEvent('pointerdown', {
					bubbles: true,
					pointerId: 1,
					button: 0,
					clientX: inside,
					clientY: y
				})
			);
			expect(onValueChange.mock.calls).toEqual([
				[{ hue: 0, saturation: 0, brightness: 0, temperature: 0 }]
			]);
			const field = page.getByRole('textbox', { name: 'Edit Hue' });
			await expect.element(field).toHaveValue('0');

			document.dispatchEvent(
				new PointerEvent('pointermove', {
					bubbles: true,
					pointerId: 1,
					clientX: center + box.width * 0.2,
					clientY: y
				})
			);
			const released = (onValueChange.mock.calls.at(-1)?.[0] as { hue: number }).hue;
			expect(released).toBeGreaterThan(0);
			await expect.element(field).toHaveValue(`+${released}`);

			document.dispatchEvent(
				new PointerEvent('pointermove', {
					bubbles: true,
					pointerId: 1,
					clientX: inside,
					clientY: y
				})
			);
			expect((onValueChange.mock.calls.at(-1)?.[0] as { hue: number }).hue).toBe(0);
			document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
			await expect.element(field).toHaveValue('0');

			hue.focus();
			await userEvent.keyboard('{ArrowRight}');
			await expect.element(field).toHaveValue('+1');
			expect((onValueChange.mock.calls.at(-1)?.[0] as { hue: number }).hue).toBe(1);

			await field.click();
			await field.fill('2');
			await userEvent.keyboard('{Enter}');
			expect((onValueChange.mock.calls.at(-1)?.[0] as { hue: number }).hue).toBe(2);
			(field.element() as HTMLInputElement).blur();
			await expect.element(field).toHaveValue('+2');
		} finally {
			await page.viewport(innerWidth, innerHeight);
		}
	});

	it('suppresses surrounding shortcuts and discards pending text on Escape', async () => {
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
			await userEvent.keyboard('4');
			await userEvent.keyboard('l');
			expect(action).not.toHaveBeenCalled();
			await userEvent.keyboard('{Escape}');
			expect(document.activeElement).not.toBe(input);
			await expect.element(field).toHaveValue('+15');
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

	it('resets each signed channel to zero on middle-click without changing the others', async () => {
		for (const [index, name] of ['Hue', 'Saturation', 'Brightness', 'Temperature'].entries()) {
			const onValueChange = vi.fn();
			const screen = await render(PaletteAdjustmentHarness, {
				initial: { hue: 30, saturation: -20, brightness: 15, temperature: -10 },
				onValueChange
			});
			const thumb = page.getByRole('slider', { name }).element();
			const down = new PointerEvent('pointerdown', {
				bubbles: true,
				cancelable: true,
				pointerId: 1,
				button: 1,
				clientX: 0,
				clientY: 0
			});
			expect(thumb.dispatchEvent(down)).toBe(false);
			expect(down.defaultPrevented).toBe(true);
			const expected = [30, -20, 15, -10];
			expected[index] = 0;
			expect(onValueChange).toHaveBeenLastCalledWith({
				hue: expected[0],
				saturation: expected[1],
				brightness: expected[2],
				temperature: expected[3]
			});
			await expect.element(page.getByRole('textbox', { name: `Edit ${name}` })).toHaveValue('0');
			await screen.unmount();
		}
	});
});
