import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { COLOR_FORMATS, hexToHsv, hexToRgb, hsvToHex } from '#lib/color/color';
import { hexToPickerChannels, pickerChannelsToHex } from '#lib/color/picker';
import ColorPickerHarness from './helpers/ColorPickerHarness.svelte';
import '../src/routes/layout.css';

const label = { hex: 'Hex', hsb: 'HSB', hsl: 'HSL', rgb: 'RGB', cmyk: 'CMYK', lab: 'LAB' } as const;

describe('ColorPicker', () => {
	it('renders fixed card dimensions, always-dark card ink and the hex layout without sliders', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'hex' });
		const card = screen.container.querySelector<HTMLElement>('.material-picker-card')!;
		expect(card.getBoundingClientRect()).toMatchObject({ width: 200, height: 174 });
		expect(card.dataset.overlayTone).toBe('light');
		expect(getComputedStyle(card).color).toBe('rgb(245, 245, 245)');
		expect(getComputedStyle(card).backgroundColor).toBe('rgb(0, 0, 0)');
		expect(getComputedStyle(card).backgroundImage).toBe('none');
		const rim = getComputedStyle(card, '::before');
		expect(rim.mixBlendMode).toBe('overlay');
		expect(rim.zIndex).toBe('2');
		expect(rim.backgroundImage).toContain('conic-gradient');
		expect(card.querySelector('.material-picker-pad')!.getBoundingClientRect()).toMatchObject({
			width: 200,
			height: 130
		});
		expect(screen.container.querySelectorAll('input[type="text"]')).toHaveLength(1);
		expect(screen.container.querySelectorAll('[data-track="hue"]')).toHaveLength(0);
		expect(screen.getByLabelText('Hex value')).toHaveValue('2274A5');
	});

	it('uses Data/md 18/24 hex typography and puts Copy before the format dropdown', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const input = screen.getByLabelText('Hex value').element();
		const prefix = input.previousElementSibling as HTMLElement;
		expect(prefix.textContent?.trim()).toBe('#');
		expect(getComputedStyle(prefix).color).toBe('rgba(255, 255, 255, 0.5)');
		for (const field of [prefix, input]) {
			const style = getComputedStyle(field);
			expect(style.fontFamily.toLowerCase()).toContain('space mono');
			expect(style.fontSize).toBe('18px');
			expect(style.lineHeight).toBe('24px');
		}
		const row = input.parentElement!.parentElement!;
		const rowStyle = getComputedStyle(row);
		expect(row.getBoundingClientRect().height).toBe(24);
		expect(rowStyle.paddingLeft).toBe('12px');
		expect(rowStyle.paddingRight).toBe('12px');
		expect(rowStyle.justifyContent).toBe('space-between');
		const copy = screen.getByRole('button', { name: 'Copy Hex' });
		const format = screen.getByRole('button', { name: 'Colour format Hex' });
		const copyEl = copy.element();
		const formatEl = format.element();
		expect(
			copyEl.compareDocumentPosition(formatEl) & Node.DOCUMENT_POSITION_FOLLOWING
		).toBeTruthy();
		const copyBox = copyEl.getBoundingClientRect();
		const formatBox = formatEl.getBoundingClientRect();
		expect(copyBox).toMatchObject({ width: 24, height: 24 });
		expect(copyBox.right).toBeLessThan(formatBox.left);
		expect(formatBox.left - copyBox.right).toBeCloseTo(2, 1);
		const triggerStyle = getComputedStyle(formatEl);
		expect(triggerStyle.fontFamily.toLowerCase()).toContain('dm sans');
		expect(triggerStyle.fontSize).toBe('13px');
		expect(triggerStyle.lineHeight).toBe('18px');
		expect(formatBox.height).toBe(23);
		expect(formatBox.width).toBe(67);
		input.focus();
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(copyEl);
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(formatEl);
	});

	it('shows the complete six-digit hex value in the code row for every format', async () => {
		for (const format of COLOR_FORMATS) {
			const screen = await render(ColorPickerHarness, { value: '2274a5', format });
			const input = screen.getByLabelText('Hex value').element() as HTMLInputElement;
			const row = input.parentElement!.parentElement!;
			expect(row.getBoundingClientRect()).toMatchObject({ width: 200, height: 24 });
			const style = getComputedStyle(input);
			const available =
				input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
			const probe = document.createElement('span');
			probe.textContent = '2274A5';
			probe.style.cssText =
				'position: absolute; visibility: hidden; white-space: pre;' +
				`font-family: ${style.fontFamily}; font-size: ${style.fontSize}; font-weight: ${style.fontWeight};` +
				`letter-spacing: ${style.letterSpacing}; text-transform: uppercase;`;
			document.body.append(probe);
			const needed = probe.getBoundingClientRect().width;
			probe.remove();
			expect(needed, `${format} text width`).toBeGreaterThan(0);
			expect(available, `${format} input width`).toBeGreaterThanOrEqual(needed);
			expect(input.scrollWidth, `${format} input overflow`).toBeLessThanOrEqual(input.clientWidth);
			const copy = screen.getByRole('button', { name: `Copy ${label[format]}` }).element();
			expect(input.getBoundingClientRect().right, format).toBeLessThanOrEqual(
				copy.getBoundingClientRect().left
			);
			await screen.unmount();
		}
	});

	it('updates saturation and brightness from pointer capture and keyboard, with Shift steps', async () => {
		const onchange = vi.fn();
		const screen = await render(ColorPickerHarness, { value: '808080', onchange });
		const pad = screen.getByRole('slider', { name: 'Saturation and brightness' });
		const box = pad.element().getBoundingClientRect();
		pad.element().dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				pointerId: 1,
				clientX: box.left + box.width * 0.75,
				clientY: box.top + box.height * 0.25
			})
		);
		expect(onchange).toHaveBeenCalledWith(hsvToHex({ h: 0, s: 75, v: 75 }));
		await expect.element(pad).toHaveAttribute('aria-valuetext', 'Saturation 75%, brightness 75%');
		pad.element().dispatchEvent(
			new PointerEvent('pointermove', {
				bubbles: true,
				pointerId: 1,
				clientX: box.left + box.width * 0.5,
				clientY: box.top
			})
		);
		expect(onchange).toHaveBeenLastCalledWith('ff8080');
		pad.element().dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
		pad.element().dispatchEvent(
			new PointerEvent('pointermove', {
				bubbles: true,
				pointerId: 1,
				clientX: box.left,
				clientY: box.top
			})
		);
		expect(onchange).toHaveBeenLastCalledWith('ff8080');
		pad.element().focus();
		await userEvent.keyboard('{ArrowLeft}{ArrowDown}');
		expect(onchange).toHaveBeenLastCalledWith('fc8181');
		await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}');
		expect(onchange).toHaveBeenLastCalledWith(hsvToHex({ h: 0, s: 49, v: 89 }));
		const handle = screen.container.querySelector<HTMLElement>('.material-picker-handle')!;
		expect(handle.getBoundingClientRect()).toMatchObject({ width: 16, height: 16 });
		expect(handle.style.left).toBe('49%');
		expect(handle.style.top).toBe('11%');
	});

	it('keeps partial hex drafts, normalises #, shorthand and alpha, and reverts invalid input', async () => {
		const onchange = vi.fn();
		const screen = await render(ColorPickerHarness, { value: '2274a5', onchange });
		const field = screen.getByLabelText('Hex value');
		await field.click();
		await field.fill('12');
		expect(field.element().getAttribute('aria-invalid')).toBe('true');
		expect(onchange).not.toHaveBeenCalled();

		await field.fill('#aBc');
		expect((field.element() as HTMLInputElement).value).toBe('aBc');
		expect(onchange).not.toHaveBeenCalled();
		await userEvent.keyboard('{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('aabbcc');
		expect((field.element() as HTMLInputElement).value).toBe('AABBCC');

		await field.fill('#12345678');
		expect(onchange).toHaveBeenLastCalledWith('123456');
		await field.fill('zzzzzz');
		await userEvent.keyboard('{Enter}');
		expect(field.element().getAttribute('aria-invalid')).toBe('false');
		expect((field.element() as HTMLInputElement).value).toBe('123456');
		await field.fill('12');
		(field.element() as HTMLInputElement).blur();
		await expect.element(field).toHaveValue('123456');

		await field.click();
		await field.fill('ABCDEF');
		expect(onchange).toHaveBeenLastCalledWith('abcdef');
		await userEvent.keyboard('{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('abcdef');
		expect((field.element() as HTMLInputElement).value).toBe('ABCDEF');
		expect(document.activeElement).toBe(field.element());
	});

	it('applies pasted shorthand hex immediately and keeps prior live edits on Escape', async () => {
		const onchange = vi.fn();
		const screen = await render(ColorPickerHarness, { value: '2274a5', onchange });
		const field = screen.getByLabelText('Hex value');
		const input = field.element() as HTMLInputElement;
		await field.click();
		input.value = 'abc';
		input.dispatchEvent(
			new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste', data: 'abc' })
		);
		await tick();
		expect(onchange).toHaveBeenLastCalledWith('aabbcc');
		expect(input.value).toBe('abc');

		await field.fill('123456');
		expect(onchange).toHaveBeenLastCalledWith('123456');
		await userEvent.keyboard('{Escape}');
		expect(onchange).toHaveBeenLastCalledWith('123456');
		expect(document.activeElement).not.toBe(input);
	});

	it('preserves focused hex drafts across own echoes and clears them on external updates', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const field = screen.getByLabelText('Hex value');
		const input = field.element() as HTMLInputElement;
		await field.click();
		await field.fill('abcdef');
		await tick();
		expect(input.value).toBe('abcdef');
		expect(document.activeElement).toBe(input);

		await field.fill('12');
		expect(input.getAttribute('aria-invalid')).toBe('true');
		window.dispatchEvent(new CustomEvent('autocolor:test-external', { detail: '00ff00' }));
		await tick();
		expect(input.value).toBe('00FF00');
		expect(input.getAttribute('aria-invalid')).toBe('false');
		expect(document.activeElement).toBe(input);
	});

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

	it('keeps the dropdown trigger light-ink while the list follows the supplied overlay tone', async () => {
		for (const theme of ['light', 'dark'] as const) {
			for (const tone of ['dark', 'light'] as const) {
				const screen = await render(ColorPickerHarness, { theme, tone });
				const trigger = screen.container.querySelector<HTMLElement>(
					'.material-dropdown-small-trigger'
				)!;
				expect(getComputedStyle(trigger).color).toBe('rgb(245, 245, 245)');
				expect(trigger.dataset.overlayTone).toBeUndefined();
				await screen.getByRole('button', { name: /Colour format/ }).click();
				const menu = page.getByRole('menu').element();
				expect(menu.dataset.overlayTone).toBe(tone);
				expect(menu.dataset.theme).toBeUndefined();
				await userEvent.keyboard('{Escape}');
				await screen.unmount();
			}
		}
	});

	it('derives sliders from the selected format with accurate channel gradients', async () => {
		const onchange = vi.fn();
		const screen = await render(ColorPickerHarness, {
			value: '2274a5',
			format: 'hsb',
			onchange
		});
		const card = screen.container.querySelector<HTMLElement>('.material-picker-card')!;
		expect(card.getBoundingClientRect()).toMatchObject({ width: 200, height: 292 });
		const sliderRoots = card.querySelectorAll<HTMLElement>('[data-size="picker"]');
		expect(sliderRoots).toHaveLength(3);
		for (const root of sliderRoots) {
			expect(root.getBoundingClientRect()).toMatchObject({ width: 176, height: 34 });
			const labelStyle = getComputedStyle(root.querySelector('span')!);
			expect(labelStyle.fontFamily.toLowerCase()).toContain('space grotesk');
			expect(labelStyle.fontSize).toBe('11px');
			expect(labelStyle.lineHeight).toBe('12px');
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
		expect(tracks[0].style.getPropertyValue('--slider-stops').split(',').length).toBe(13);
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

	it('applies live numeric edits while keeping incomplete drafts and committing clamped values', async () => {
		const onchange = vi.fn();
		const screen = await render(ColorPickerHarness, {
			value: '2274a5',
			format: 'hsl',
			onchange
		});
		const lightness = screen.getByRole('textbox', { name: 'Edit Lightness' });
		const input = lightness.element() as HTMLInputElement;
		await lightness.click();
		await lightness.fill('50');
		expect(onchange).toHaveBeenLastCalledWith('2c95d3');
		expect(input.value).toBe('50');
		expect(document.activeElement).toBe(input);

		await lightness.fill('');
		expect(onchange).toHaveBeenCalledTimes(1);
		await userEvent.keyboard('{Escape}');
		expect(onchange).toHaveBeenCalledTimes(1);
		expect(document.activeElement).not.toBe(input);
		expect(input.value).toBe('50');

		await lightness.click();
		await lightness.fill('150');
		expect(onchange).toHaveBeenCalledTimes(1);
		expect(input.value).toBe('150');
		await userEvent.keyboard('{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('ffffff');
		expect(input.value).toBe('100');
	});

	it('resets a focused numeric draft on external colour updates but keeps own echoes', async () => {
		const onchange = vi.fn();
		const screen = await render(ColorPickerHarness, {
			value: '2274a5',
			format: 'hsl',
			onchange
		});
		const lightness = screen.getByRole('textbox', { name: 'Edit Lightness' });
		const input = lightness.element() as HTMLInputElement;
		await lightness.click();
		await lightness.fill('50');
		expect(onchange).toHaveBeenLastCalledWith('2c95d3');
		expect(document.activeElement).toBe(input);

		window.dispatchEvent(new CustomEvent('autocolor:test-external', { detail: '000000' }));
		await tick();
		expect(onchange).toHaveBeenCalledTimes(1);
		expect(input.value).toBe('0');
		expect(document.activeElement).toBe(input);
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
		const hueStops = tracks[0].style
			.getPropertyValue('--slider-stops')
			.split(',')
			.map((stop) => stop.trim());
		expect(hueStops).toHaveLength(13);
		expect(hueStops[0]).toBe('#ff0000');
		expect(hueStops[4]).toBe('#00ff00');
		expect(hueStops[8]).toBe('#0000ff');
		expect(hueStops[12]).toBe('#ff0000');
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
				expect(card.getBoundingClientRect().height).toBe(330);
			} else {
				expect(card.getBoundingClientRect().height).toBe(292);
			}
			await screen.unmount();
		}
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
			const box = thumb.parentElement!.getBoundingClientRect();
			thumb.dispatchEvent(
				new PointerEvent('pointerdown', {
					bubbles: true,
					pointerId: 1,
					button: 0,
					clientX: box.left + box.width / 2 + 1,
					clientY: box.top + box.height / 2
				})
			);
			await expect.poll(() => (field.element() as HTMLInputElement).value).toBe('0');
			document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
			await screen.unmount();
		}

		const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'lab' });
		const lightness = screen.getByRole('textbox', { name: 'Edit L' });
		const thumb = screen.getByRole('slider', { name: 'L' }).element();
		const box = thumb.parentElement!.getBoundingClientRect();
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

	it('scrolls only the sliders section when height-constrained', async () => {
		const screen = await render(ColorPickerHarness, {
			value: '2274a5',
			format: 'cmyk',
			height: '220px'
		});
		const card = screen.container.querySelector<HTMLElement>('.material-picker-card')!;
		const pad = card.querySelector<HTMLElement>('.material-picker-pad')!;
		const sliders = card.querySelector<HTMLElement>('.material-picker-sliders')!;
		expect(pad.getBoundingClientRect().height).toBe(130);
		expect(sliders.scrollHeight).toBeGreaterThan(sliders.clientHeight);
		expect(getComputedStyle(sliders).overflowY).toBe('auto');
		expect(getComputedStyle(sliders).scrollbarColor).toContain('rgba(255, 255, 255, 0.35)');
		expect(card.getBoundingClientRect().height).toBeLessThanOrEqual(220);
	});

	it('paints the complete pad handle above the pad, card rim and picker content at every corner', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const card = screen.container.querySelector<HTMLElement>('.material-picker-card')!;
		const pad = screen.getByRole('slider', { name: 'Saturation and brightness' }).element();
		const handle = screen.container.querySelector<HTMLElement>('.material-picker-handle')!;
		const padBox = pad.getBoundingClientRect();
		expect(pad.contains(handle)).toBe(false);
		expect(handle.previousElementSibling).toBe(pad);
		const cardStyle = getComputedStyle(card);
		expect(cardStyle.overflowX).toBe('visible');
		expect(cardStyle.overflowY).toBe('visible');
		const padStyle = getComputedStyle(pad);
		expect(padStyle.overflowX).toBe('hidden');
		expect(padStyle.overflowY).toBe('hidden');
		expect(padStyle.borderTopLeftRadius).toBe('12px');
		expect(padStyle.borderTopRightRadius).toBe('12px');
		expect(padStyle.borderBottomLeftRadius).toBe('0px');
		expect(padStyle.borderBottomRightRadius).toBe('0px');
		const rimStyle = getComputedStyle(card, '::before');
		expect(rimStyle.mixBlendMode).toBe('overlay');
		expect(rimStyle.zIndex).toBe('2');
		const handleStyle = getComputedStyle(handle);
		expect(Number(handleStyle.zIndex)).toBe(10);
		expect(Number(handleStyle.zIndex)).toBeGreaterThan(Number(rimStyle.zIndex));
		expect(handleStyle.pointerEvents).toBe('none');
		expect(handleStyle.borderTopWidth).toBe('2px');
		expect(handleStyle.borderTopColor).toBe('rgba(255, 255, 255, 0.6)');
		const baseHue = hexToHsv('2274a5').h;
		const corners = [
			{ x: 1, y: 0, left: '100%', top: '0%' },
			{ x: 0, y: 0, left: '0%', top: '0%' },
			{ x: 0, y: 1, left: '0%', top: '100%' },
			{ x: 1, y: 1, left: '100%', top: '100%' }
		];
		for (const corner of corners) {
			pad.dispatchEvent(
				new PointerEvent('pointerdown', {
					bubbles: true,
					pointerId: 1,
					clientX: padBox.left + padBox.width * corner.x,
					clientY: padBox.top + padBox.height * corner.y
				})
			);
			pad.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
			await tick();
			expect(handle.style.left).toBe(corner.left);
			expect(handle.style.top).toBe(corner.top);
			const selected = hsvToHex({ h: baseHue, s: corner.x * 100, v: (1 - corner.y) * 100 });
			const rgb = hexToRgb(selected);
			expect(getComputedStyle(handle).backgroundColor).toBe(
				`rgb(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)})`
			);
			const rect = handle.getBoundingClientRect();
			expect(rect.width).toBe(16);
			expect(rect.height).toBe(16);
			const centerX = padBox.left + padBox.width * corner.x;
			const centerY = padBox.top + padBox.height * corner.y;
			expect(Math.abs(rect.left + rect.width / 2 - centerX)).toBeLessThanOrEqual(0.5);
			expect(Math.abs(rect.top + rect.height / 2 - centerY)).toBeLessThanOrEqual(0.5);
			if (corner.x === 0) expect(rect.left).toBeLessThan(padBox.left);
			else expect(rect.right).toBeGreaterThan(padBox.right);
			if (corner.y === 0) {
				expect(rect.top).toBeLessThan(card.getBoundingClientRect().top);
			} else {
				expect(rect.bottom).toBeGreaterThan(padBox.bottom);
			}
		}
	});
});
