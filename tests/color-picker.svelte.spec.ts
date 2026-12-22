import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { COLOR_FORMATS, formatPickerColor, hsvToHex } from '#lib/color';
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
		expect(card.querySelector('.material-picker-pad')!.getBoundingClientRect()).toMatchObject({
			width: 200,
			height: 130
		});
		expect(screen.container.querySelectorAll('input[type="text"]')).toHaveLength(1);
		expect(screen.container.querySelectorAll('[data-track="hue"]')).toHaveLength(0);
		expect(screen.getByLabelText('Hex value')).toHaveValue('2274A5');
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
		expect(onchange).toHaveBeenLastCalledWith('aabbcc');
		await field.fill('#12345678');
		expect(onchange).toHaveBeenLastCalledWith('123456');
		await field.fill('zzzzzz');
		await userEvent.keyboard('{Enter}');
		expect(field.element().getAttribute('aria-invalid')).toBe('false');
		expect((field.element() as HTMLInputElement).value).toBe('123456');
		await field.fill('a1');
		(field.element() as HTMLInputElement).blur();
		await expect.element(field).toHaveValue('123456');
		await field.click();
		await field.fill('ABCDEF');
		await userEvent.keyboard('{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('abcdef');
		expect((field.element() as HTMLInputElement).value).toBe('ABCDEF');
		expect(document.activeElement).toBe(field.element());
	});

	it('changes the copied format without changing the hex field and shows a format-specific tooltip', async () => {
		const oncopy = vi.fn();
		const onformatchange = vi.fn();
		const screen = await render(ColorPickerHarness, {
			value: '2274a5',
			oncopy,
			onformatchange
		});
		const hex = screen.getByLabelText('Hex value');
		await screen.getByRole('button', { name: 'Colour format Hex' }).click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		const rows = menu.element().querySelectorAll('[role="menuitemradio"]');
		expect(rows).toHaveLength(COLOR_FORMATS.length);
		expect(menu.element().querySelector('.material-option-list-fade')).not.toBeNull();
		await page.getByRole('menuitemradio', { name: label.hsb }).click();
		expect(onformatchange).toHaveBeenCalledWith('hsb');
		await expect.element(hex).toHaveValue('2274A5');
		const copy = screen.getByRole('button', { name: 'Copy HSB' });
		await copy.hover();
		await expect.element(page.getByRole('tooltip')).toHaveTextContent('Copy HSB');
		await copy.click();
		expect(oncopy).toHaveBeenCalledWith(formatPickerColor('2274a5', 'hsb'));
		for (const format of ['rgb', 'cmyk', 'lab'] as const) {
			await screen.getByRole('button', { name: /Colour format/ }).click();
			await page.getByRole('menuitemradio', { name: label[format] }).click();
			await screen.getByRole('button', { name: `Copy ${label[format]}` }).click();
			expect(oncopy).toHaveBeenLastCalledWith(formatPickerColor('2274a5', format));
		}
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
		expect(card.getBoundingClientRect()).toMatchObject({ width: 200, height: 280 });
		const hue = screen.getByRole('textbox', { name: 'Edit Hue' });
		const saturation = screen.getByRole('textbox', { name: 'Edit Saturation' });
		const brightness = screen.getByRole('textbox', { name: 'Edit Brightness' });
		expect(hue).toHaveValue('202');
		expect(saturation).toHaveValue('79');
		expect(brightness).toHaveValue('65');
		await hue.click();
		await userEvent.keyboard('120{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('23a623');
		await saturation.click();
		await userEvent.keyboard('0{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('a6a6a6');
		await brightness.click();
		await userEvent.keyboard('100{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('ffffff');
		const tracks = card.querySelectorAll<HTMLElement>('.material-slider-track');
		expect(tracks).toHaveLength(3);
		for (const track of tracks) {
			expect(track.dataset.variant).toBe('picker');
			expect(track.style.getPropertyValue('--slider-stops')).toContain('#');
		}
		expect(tracks[0].style.getPropertyValue('--slider-stops').split(',').length).toBe(13);
		expect(tracks[1].style.getPropertyValue('--slider-stops').trim()).toBe('#ffffff, #ff0000');
		expect(tracks[2].style.getPropertyValue('--slider-stops').trim()).toBe('#000000, #ffffff');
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
				expect(card.getBoundingClientRect().height).toBe(314);
			} else {
				expect(card.getBoundingClientRect().height).toBe(280);
			}
			await screen.unmount();
		}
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
});
