import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { COLOR_FORMATS, hexToHsv, hexToRgb, hsvToHex } from '#lib/color/color';
import ColorPickerHarness from './helpers/ColorPickerHarness.svelte';
import '../src/routes/layout.css';

const label = { hex: 'Hex', hsb: 'HSB', hsl: 'HSL', rgb: 'RGB', cmyk: 'CMYK', lab: 'LAB' } as const;

describe('ColorPicker layout', () => {
	it('renders fixed card dimensions, always-dark card ink and the hex layout with its Hue slider', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'hex' });
		const card = screen.container.querySelector<HTMLElement>('.material-picker-card')!;
		expect(card.getBoundingClientRect()).toMatchObject({ width: 200, height: 213 });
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
		expect(screen.container.querySelectorAll('input[type="text"]')).toHaveLength(2);
		expect(card.querySelectorAll('[data-track="hue"]')).toHaveLength(1);
		const hueSlider = card.querySelector<HTMLElement>('[data-size="picker"]')!;
		expect(hueSlider.getBoundingClientRect()).toMatchObject({ width: 176, height: 31 });
		const hueDot = hueSlider.querySelector<HTMLElement>('span[aria-hidden="true"]')!;
		expect(getComputedStyle(hueDot).display).toBe('none');
		await expect.element(screen.getByRole('textbox', { name: 'Edit Hue' })).toHaveValue('202');
		expect(screen.getByLabelText('Hex value')).toHaveValue('2274A5');
	});

	it('uses Data/md 18/24 hex typography and puts Copy before the format dropdown', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const input = screen.getByLabelText('Hex value').element();
		const prefix = screen.getByText('#', { exact: true }).element();
		expect(getComputedStyle(prefix).color).toBe('rgba(255, 255, 255, 0.5)');
		for (const field of [prefix, input]) {
			const style = getComputedStyle(field);
			expect(style.fontFamily.toLowerCase()).toContain('space mono');
			expect(style.fontSize).toBe('18px');
			expect(style.lineHeight).toBe('24px');
		}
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
			expect(input.value, format).toBe('2274A5');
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

	it('shows an app-accent focus-visible ring on the pad without changing its geometry', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5', theme: 'light' });
		const pad = screen.getByRole('slider', { name: 'Saturation and brightness' }).element();
		expect(getComputedStyle(pad).outlineStyle).toBe('none');
		expect(pad.getBoundingClientRect()).toMatchObject({ width: 200, height: 130 });
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(pad);
		const style = getComputedStyle(pad);
		expect(style.outlineStyle).toBe('solid');
		expect(style.outlineWidth).toBe('2px');
		expect(style.outlineOffset).toBe('2px');
		expect(style.outlineColor).toBe('rgb(75, 83, 243)');
		expect(pad.getBoundingClientRect()).toMatchObject({ width: 200, height: 130 });
	});

	it('keeps the dropdown trigger light-ink while the list follows the supplied overlay tone', async () => {
		const screen = await render(ColorPickerHarness, { theme: 'dark', tone: 'light' });
		const trigger = screen.container.querySelector<HTMLElement>(
			'.material-dropdown-small-trigger'
		)!;
		expect(getComputedStyle(trigger).color).toBe('rgb(245, 245, 245)');
		expect(trigger.dataset.overlayTone).toBeUndefined();
		await screen.getByRole('button', { name: /Colour format/ }).click();
		const menu = page.getByRole('menu').element();
		expect(menu.dataset.overlayTone).toBe('light');
		expect(menu.dataset.theme).toBeUndefined();
		expect(getComputedStyle(menu).color).toBe('rgb(245, 245, 245)');
		await userEvent.keyboard('{Escape}');
		await screen.unmount();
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
