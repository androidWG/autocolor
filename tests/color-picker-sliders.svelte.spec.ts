import { describe, expect, it, vi } from 'vitest';
import { tick } from 'svelte';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { COLOR_FORMATS } from '#lib/color/color';
import { hexToPickerChannels, pickerChannelsToHex } from '#lib/color/picker';
import ColorPickerHarness from './helpers/ColorPickerHarness.svelte';
import '../src/routes/layout.css';

const label = { hex: 'Hex', hsb: 'HSB', hsl: 'HSL', rgb: 'RGB', cmyk: 'CMYK', lab: 'LAB' } as const;

describe('ColorPicker sliders and format', () => {
	it('changes the copied format without changing the hex field and shows a format-specific tooltip', async () => {
		const oncopy = vi.fn();
		const onformatchange = vi.fn();
		const screen = await render(ColorPickerHarness, {
			value: '2274a5',
			oncopy,
			onformatchange
		});
		const expected = {
			hex: '#2274A5',
			hsb: 'HSB(202, 79%, 65%)',
			hsl: 'HSL(202, 66%, 39%)',
			rgb: 'RGB(34, 116, 165)',
			cmyk: 'CMYK(79%, 30%, 0%, 35%)',
			lab: 'LAB(46, -11, -34)'
		} as const;
		const hex = screen.getByLabelText('Hex value');
		await screen.getByRole('button', { name: 'Colour format Hex' }).click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		const rows = menu.element().querySelectorAll('[role="menuitemradio"]');
		expect(rows).toHaveLength(COLOR_FORMATS.length - 1);
		expect(menu.element().querySelector('[aria-checked="true"]')).toBeNull();
		await expect
			.element(page.getByRole('menuitemradio', { name: label.hex }))
			.not.toBeInTheDocument();
		expect(menu.element().querySelector('.material-option-list-fade')).not.toBeNull();
		await page.getByRole('menuitemradio', { name: label.hsb }).click();
		expect(onformatchange).toHaveBeenCalledWith('hsb');
		await expect.element(hex).toHaveValue('2274A5');
		const copy = screen.getByRole('button', { name: 'Copy HSB' });
		await copy.hover();
		await expect.element(page.getByRole('tooltip')).toHaveTextContent('Copy HSB');
		await copy.click();
		expect(oncopy).toHaveBeenCalledWith(expected.hsb);
		for (const format of ['rgb', 'cmyk', 'lab'] as const) {
			await screen.getByRole('button', { name: /Colour format/ }).click();
			await page.getByRole('menuitemradio', { name: label[format] }).click();
			await screen.getByRole('button', { name: `Copy ${label[format]}` }).click();
			expect(oncopy).toHaveBeenLastCalledWith(expected[format]);
		}
		await expect.element(hex).toHaveValue('2274A5');
	});

	it('derives sliders from the selected format with accurate channel gradients', async () => {
		const onchange = vi.fn();
		const screen = await render(ColorPickerHarness, {
			value: '2274a5',
			format: 'hsb',
			onchange
		});
		const card = screen.container.querySelector<HTMLElement>('.material-picker-card')!;
		expect(card.getBoundingClientRect()).toMatchObject({ width: 200, height: 283 });
		const sliderRoots = card.querySelectorAll<HTMLElement>('[data-size="picker"]');
		expect(sliderRoots).toHaveLength(3);
		for (const root of sliderRoots) {
			expect(root.getBoundingClientRect()).toMatchObject({ width: 176, height: 31 });
			expect(root.firstElementChild!.getBoundingClientRect().height).toBe(9);
			const rail = root.querySelector('.material-slider-track')!.parentElement!;
			expect(rail.getBoundingClientRect().top - root.getBoundingClientRect().top).toBe(13);
		}
		const hueValue = getComputedStyle(screen.getByRole('textbox', { name: 'Edit Hue' }).element());
		expect(hueValue.fontFamily.toLowerCase()).toContain('space mono');
		expect(hueValue.fontSize).toBe('12px');
		expect(hueValue.lineHeight).toBe('16px');
		const hue = screen.getByRole('textbox', { name: 'Edit Hue' });
		const saturation = screen.getByRole('textbox', { name: 'Edit Saturation' });
		const brightness = screen.getByRole('textbox', { name: 'Edit Brightness' });
		expect(hue).toHaveValue('202');
		expect(saturation).toHaveValue('79');
		expect(brightness).toHaveValue('65');
		await hue.click();
		await userEvent.keyboard('120{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('22a522');
		await saturation.click();
		await userEvent.keyboard('0{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('a5a5a5');
		await brightness.click();
		await userEvent.keyboard('100{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('ffffff');
		expect(hue).toHaveValue('120');
		expect(saturation).toHaveValue('0');
		expect(brightness).toHaveValue('100');
		const tracks = card.querySelectorAll<HTMLElement>('.material-slider-track');
		expect(tracks).toHaveLength(3);
		for (const track of tracks) {
			expect(track.dataset.variant).toBe('picker');
			expect(track.style.getPropertyValue('--slider-stops')).toContain('#');
		}
		const stopsOf = (track: HTMLElement) =>
			track.style
				.getPropertyValue('--slider-stops')
				.split(',')
				.map((stop) => stop.trim());
		expect(stopsOf(tracks[0])).toEqual([
			'#ff0000',
			'#ff8000',
			'#ffff00',
			'#80ff00',
			'#00ff00',
			'#00ff80',
			'#00ffff',
			'#0080ff',
			'#0000ff',
			'#8000ff',
			'#ff00ff',
			'#ff0080',
			'#ff0000'
		]);
		const saturationStops = stopsOf(tracks[1]);
		expect(saturationStops).toHaveLength(11);
		expect(saturationStops[0]).toBe('#ffffff');
		expect(saturationStops[5]).toBe('#80ff80');
		expect(saturationStops[5]).not.toBe('#ff8080');
		expect(saturationStops[10]).toBe('#00ff00');
		const brightnessStops = stopsOf(tracks[2]);
		expect(brightnessStops).toHaveLength(11);
		expect(brightnessStops[0]).toBe('#000000');
		expect(brightnessStops[5]).toBe('#808080');
		expect(brightnessStops[10]).toBe('#ffffff');
	});

	it('uses a Hue-only slider for Hex and preserves saturation and brightness when hue changes', async () => {
		const onchange = vi.fn();
		const oncopy = vi.fn();
		const screen = await render(ColorPickerHarness, {
			value: '2274a5',
			format: 'hex',
			onchange,
			oncopy
		});
		const card = screen.container.querySelector<HTMLElement>('.material-picker-card')!;
		expect(card.getBoundingClientRect()).toMatchObject({ width: 200, height: 213 });
		const tracks = card.querySelectorAll<HTMLElement>('.material-slider-track');
		expect(tracks).toHaveLength(1);
		expect(tracks[0].dataset.variant).toBe('picker');
		const stops = tracks[0].style
			.getPropertyValue('--slider-stops')
			.split(',')
			.map((stop) => stop.trim());
		expect(stops).toHaveLength(13);
		expect(stops[0]).toBe('#ff0000');
		expect(stops[6]).toBe('#00ffff');
		expect(stops[12]).toBe('#ff0000');
		const hueSlider = screen.getByRole('slider', { name: 'Hue' });
		expect(hueSlider.element().getAttribute('aria-valuemin')).toBe('0');
		expect(hueSlider.element().getAttribute('aria-valuemax')).toBe('360');
		expect(hueSlider.element().getAttribute('aria-valuenow')).toBe('202');
		expect(card.querySelector('[data-center-marker]')).toBeNull();
		const hueField = screen.getByRole('textbox', { name: 'Edit Hue' });
		await expect.element(hueField).toHaveValue('202');
		const hexField = screen.getByLabelText('Hex value');
		await hueField.click();
		await userEvent.keyboard('120{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('22a522');
		await expect.element(hueField).toHaveValue('120');
		await expect.element(hexField).toHaveValue('22A522');
		await screen.getByRole('button', { name: 'Copy Hex' }).click();
		expect(oncopy).toHaveBeenLastCalledWith('#22A522');

		await hexField.click();
		await hexField.fill('0000ff');
		expect(onchange).toHaveBeenLastCalledWith('0000ff');
		await expect.element(hueField).toHaveValue('240');
	});

	it('updates the picker copy from displayed working CMYK values', async () => {
		const oncopy = vi.fn();
		const screen = await render(ColorPickerHarness, {
			value: 'ff0000',
			format: 'cmyk',
			oncopy
		});
		const black = screen.getByRole('textbox', { name: 'Edit Black' });
		await black.click();
		await black.fill('100');
		await expect.element(screen.getByLabelText('Hex value')).toHaveValue('000000');
		await screen.getByRole('button', { name: 'Copy CMYK' }).click();
		expect(oncopy).toHaveBeenLastCalledWith('CMYK(0%, 100%, 100%, 100%)');
	});

	it('renders an 11-stop HSL lightness gradient with the exact chromatic midpoint', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'hsl' });
		const tracks = screen.container.querySelectorAll<HTMLElement>('.material-slider-track');
		const lightness = tracks[2];
		const stops = lightness.style
			.getPropertyValue('--slider-stops')
			.split(',')
			.map((stop) => stop.trim());
		const base = hexToPickerChannels('2274a5', 'hsl');
		const midpoint = `#${pickerChannelsToHex('hsl', { ...base, l: 50 })}`;
		expect(stops).toHaveLength(11);
		expect(stops[0]).toBe('#000000');
		expect(stops[5]).toBe(midpoint);
		expect(stops[5]).toBe('#2c95d3');
		expect(stops[5]).not.toBe('#808080');
		expect(stops[10]).toBe('#ffffff');
		const rendered = getComputedStyle(lightness).backgroundImage;
		expect(rendered).toContain('linear-gradient');
		expect(rendered).toContain('rgb(44, 149, 211)');
	});

	it('shows format-specific channels for HSL, RGB, CMYK and LAB', async () => {
		const expectations = [
			['hsl', ['Edit Hue', 'Edit Saturation', 'Edit Lightness']],
			['rgb', ['Edit Red', 'Edit Green', 'Edit Blue']],
			['cmyk', ['Edit Cyan', 'Edit Magenta', 'Edit Yellow', 'Edit Black']],
			['lab', ['Edit L', 'Edit a', 'Edit b']]
		] as const;
		for (const [format, names] of expectations) {
			const screen = await render(ColorPickerHarness, { value: '2274a5', format });
			const card = screen.container.querySelector<HTMLElement>('.material-picker-card')!;
			expect(card.querySelectorAll('.material-slider-track')).toHaveLength(names.length);
			for (const name of names) {
				await expect.element(screen.getByRole('textbox', { name })).toBeVisible();
			}
			if (format === 'cmyk') {
				expect(card.getBoundingClientRect().height).toBe(318);
			} else {
				expect(card.getBoundingClientRect().height).toBe(283);
			}
			await screen.unmount();
		}
	});

	it('shows centre markers on signed LAB channels only', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'lab' });
		const card = screen.container.querySelector<HTMLElement>('.material-picker-card')!;
		const sliders = card.querySelectorAll<HTMLElement>('[data-size="picker"]');
		expect(sliders).toHaveLength(3);
		const lightness = sliders[0];
		const a = sliders[1];
		const b = sliders[2];
		expect(lightness.querySelector('[data-center-marker]')).toBeNull();
		for (const slider of [a, b]) {
			const marker = slider.querySelector<HTMLElement>('[data-center-marker]')!;
			expect(marker).not.toBeNull();
			expect(getComputedStyle(marker).display).not.toBe('none');
			expect(marker.getBoundingClientRect()).toMatchObject({ width: 3, height: 3 });
		}
	});

	it('resets signed LAB channels to zero on middle-click without affecting L', async () => {
		for (const channel of ['a', 'b'] as const) {
			const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'lab' });
			const field = screen.getByRole('textbox', { name: `Edit ${channel}` });
			await field.click();
			await field.fill('20');
			await userEvent.keyboard('{Enter}');
			(field.element() as HTMLInputElement).blur();
			await expect.element(field).toHaveValue('+20');

			const thumb = screen.getByRole('slider', { name: channel }).element();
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
			await expect.element(field).toHaveValue('0');
			await screen.unmount();
		}

		const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'lab' });
		const lightness = screen.getByRole('textbox', { name: 'Edit L' });
		const initial = (lightness.element() as HTMLInputElement).value;
		const thumb = screen.getByRole('slider', { name: 'L' }).element();
		const down = new PointerEvent('pointerdown', {
			bubbles: true,
			cancelable: true,
			pointerId: 1,
			button: 1,
			clientX: 0,
			clientY: 0
		});
		expect(thumb.dispatchEvent(down)).toBe(true);
		expect(down.defaultPrevented).toBe(false);
		await expect.element(lightness).toHaveValue(initial);
	});

	it('snaps signed LAB channels to the neutral centre without snapping unsigned L', async () => {
		for (const channel of ['a', 'b'] as const) {
			const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'lab' });
			const field = screen.getByRole('textbox', { name: `Edit ${channel}` });
			await field.click();
			await field.fill('20');
			await userEvent.keyboard('{Enter}');
			(field.element() as HTMLInputElement).blur();
			await expect.element(field).toHaveValue('+20');

			const thumb = screen.getByRole('slider', { name: channel }).element();
			const box = thumb.closest<HTMLElement>('[data-slider-root]')!.getBoundingClientRect();
			const center = box.left + box.width * (128 / 255);
			const at = (units: number) => center + (units / 255) * box.width;
			const y = box.top + box.height / 2;
			thumb.dispatchEvent(
				new PointerEvent('pointerdown', {
					bubbles: true,
					pointerId: 1,
					button: 0,
					clientX: at(5),
					clientY: y
				})
			);
			await expect.poll(() => (field.element() as HTMLInputElement).value).toBe('0');

			document.dispatchEvent(
				new PointerEvent('pointermove', {
					bubbles: true,
					pointerId: 1,
					clientX: at(7),
					clientY: y
				})
			);
			await tick();
			expect((field.element() as HTMLInputElement).value).toBe('0');

			document.dispatchEvent(
				new PointerEvent('pointermove', {
					bubbles: true,
					pointerId: 1,
					clientX: at(8),
					clientY: y
				})
			);
			await expect
				.poll(() => Number((field.element() as HTMLInputElement).value))
				.toBeGreaterThan(7.65);
			document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
			await screen.unmount();
		}

		const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'lab' });
		const lightness = screen.getByRole('textbox', { name: 'Edit L' });
		const thumb = screen.getByRole('slider', { name: 'L' }).element();
		const box = thumb.closest<HTMLElement>('[data-slider-root]')!.getBoundingClientRect();
		thumb.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				pointerId: 1,
				button: 0,
				clientX: box.left + box.width * 0.02,
				clientY: box.top + box.height / 2
			})
		);
		await expect
			.poll(() => Number((lightness.element() as HTMLInputElement).value))
			.toBeGreaterThan(0);
		expect(Number((lightness.element() as HTMLInputElement).value)).toBeLessThan(10);
		document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
	});
});
