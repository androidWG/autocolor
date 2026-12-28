import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Slider from '#lib/components/kit/Slider.svelte';
import SliderHarness from './helpers/SliderHarness.svelte';
import { handleShortcutEvent } from '#lib/browser/shortcuts';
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
		await expect.element(page.getByRole('textbox', { name: 'Edit Saturation' })).toHaveValue('-21');
	});

	it('edits a raw signed integer and commits once on Enter or blur', async () => {
		const onValueChange = vi.fn();
		await render(Slider, { label: 'Hue', value: 45, onValueChange });
		const field = page.getByRole('textbox', { name: 'Edit Hue' });
		const input = field.element() as HTMLInputElement;
		expect(input.value).toBe('+45');
		expect(input.inputMode).toBe('numeric');
		expect(document.getElementById(input.getAttribute('aria-describedby')!)?.textContent).toContain(
			'Enter a whole number from -180 to 180'
		);
		await field.click();
		expect(input.value).toBe('45');
		await userEvent.keyboard('-222');
		expect(onValueChange).not.toHaveBeenCalled();
		await userEvent.keyboard('{Enter}');
		expect(input.value).toBe('-180');
		expect(document.activeElement).toBe(input);
		expect(onValueChange).toHaveBeenCalledWith(-180);
		input.blur();
		expect(onValueChange).toHaveBeenCalledTimes(1);
		await field.fill('27');
		input.blur();
		expect(onValueChange).toHaveBeenLastCalledWith(27);
	});

	it('rejects malformed edits as a whole, including decimal pastes', async () => {
		const onValueChange = vi.fn();
		await render(Slider, { label: 'Hue', value: 12, onValueChange });
		const field = page.getByRole('textbox', { name: 'Edit Hue' });
		for (const text of ['12.7', '-4a', '+7', '4-5', '--1', '-', '']) {
			await field.fill(text);
			expect((field.element() as HTMLInputElement).value).toBe(text === '-' ? '-' : '');
			await expect.element(field).toHaveAttribute('aria-invalid', 'true');
			(field.element() as HTMLInputElement).blur();
			await expect.element(field).toHaveValue('+12');
		}
		await field.click();
		await userEvent.keyboard('3.7{Enter}');
		await expect.element(field).toHaveValue('12');
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it('clears a rejected edit immediately and ignores its suffix until explicit replacement', async () => {
		const onValueChange = vi.fn();
		await render(Slider, { label: 'Hue', value: 12, onValueChange });
		const field = page.getByRole('textbox', { name: 'Edit Hue' });
		const input = field.element() as HTMLInputElement;
		await field.click();
		await userEvent.keyboard('3.');
		expect(input.value).toBe('');
		await userEvent.keyboard('7');
		expect(input.value).toBe('');
		expect(input.getAttribute('aria-invalid')).toBe('true');
		await userEvent.keyboard('{Backspace}-25{Enter}');
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith(-25);
	});

	it('keeps shortcuts and Escape out of the surrounding picker', async () => {
		const onValueChange = vi.fn();
		const action = vi.fn();
		const escape = vi.fn();
		await render(Slider, { label: 'Hue', value: 1, onValueChange });
		const field = page.getByRole('textbox', { name: 'Edit Hue' });
		function keydown(event: KeyboardEvent) {
			handleShortcutEvent(event, 5, action);
			if (event.key === 'Escape') escape();
		}
		window.addEventListener('keydown', keydown);
		try {
			await field.click();
			await userEvent.keyboard('23{Escape}');
			expect(document.activeElement).not.toBe(field.element());
			await expect.element(field).toHaveValue('+1');
			expect(action).not.toHaveBeenCalled();
			expect(escape).not.toHaveBeenCalled();
			expect(onValueChange).not.toHaveBeenCalled();
		} finally {
			window.removeEventListener('keydown', keydown);
		}
	});

	it('applies live picker integers, retaining incomplete and out-of-range drafts until commit', async () => {
		const onValueChange = vi.fn();
		const screen = await render(Slider, {
			label: 'Channel',
			value: 12,
			min: -100,
			max: 100,
			inputPolicy: 'live',
			onValueChange
		});
		const field = page.getByRole('textbox', { name: 'Edit Channel' });
		const input = field.element() as HTMLInputElement;
		await field.fill('45');
		expect(onValueChange).toHaveBeenLastCalledWith(45);
		await screen.rerender({ value: 45 });
		input.setSelectionRange(1, 1);
		await screen.rerender({ value: 45 });
		expect(input.selectionStart).toBe(1);
		await field.fill('-');
		await expect.element(field).toHaveValue('-');
		expect(onValueChange).toHaveBeenCalledTimes(1);
		await field.fill('150');
		await expect.element(field).toHaveValue('150');
		expect(onValueChange).toHaveBeenCalledTimes(1);
		await userEvent.keyboard('{Enter}');
		expect(onValueChange).toHaveBeenLastCalledWith(100);
		await screen.rerender({ value: 100 });
		input.blur();
		expect(onValueChange).toHaveBeenCalledTimes(2);
		await screen.rerender({ value: 33 });
		await expect.element(field).toHaveValue('+33');
	});

	it('discards only the pending live text on Escape and resets stale drafts for external changes', async () => {
		const onValueChange = vi.fn();
		const screen = await render(Slider, {
			label: 'Channel',
			value: 12,
			min: -100,
			max: 100,
			inputPolicy: 'live',
			draftResetKey: 0,
			onValueChange
		});
		const field = page.getByRole('textbox', { name: 'Edit Channel' });
		await field.fill('45');
		await screen.rerender({ value: 45 });
		await field.fill('-');
		await userEvent.keyboard('{Escape}');
		await expect.element(field).toHaveValue('+45');
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith(45);
		await field.fill('-');
		await screen.rerender({ value: -30, draftResetKey: 1 });
		await expect.element(field).toHaveValue('-30');
		(field.element() as HTMLInputElement).blur();
		await expect.element(field).toHaveValue('-30');
		expect(onValueChange).toHaveBeenCalledTimes(1);
	});

	it('keeps live input safeguards and clamps an out-of-range draft on blur', async () => {
		const onValueChange = vi.fn();
		const screen = await render(Slider, {
			label: 'Channel',
			value: 12,
			min: 0,
			max: 100,
			inputPolicy: 'live',
			onValueChange
		});
		const field = page.getByRole('textbox', { name: 'Edit Channel' });
		await field.click();
		await userEvent.keyboard('3.7');
		await expect.element(field).toHaveValue('');
		expect(onValueChange).toHaveBeenCalledExactlyOnceWith(3);
		await screen.rerender({ value: 3 });
		(field.element() as HTMLInputElement).blur();
		await expect.element(field).toHaveValue('3');
		await field.fill('150');
		expect(onValueChange).toHaveBeenCalledTimes(1);
		(field.element() as HTMLInputElement).blur();
		expect(onValueChange).toHaveBeenLastCalledWith(100);
		expect(onValueChange).toHaveBeenCalledTimes(2);
	});

	it('sizes the picker track with the shared Medium geometry and typography', async () => {
		const onValueChange = vi.fn();
		const screen = await render(Slider, {
			label: 'Brightness',
			value: 65,
			track: 'brightness',
			size: 'picker',
			min: 0,
			max: 100,
			stops: ['#000000', '#FF0000'],
			onValueChange
		});
		const wrapper = screen.container.firstElementChild as HTMLElement;
		expect(wrapper.dataset.size).toBe('picker');
		expect(wrapper.getBoundingClientRect()).toMatchObject({ width: 176, height: 31 });
		const labelRow = wrapper.firstElementChild!;
		expect(labelRow.getBoundingClientRect().height).toBe(9);
		const label = labelRow.querySelector('span')!;
		const labelStyle = getComputedStyle(label);
		expect(labelStyle.fontFamily.toLowerCase()).toContain('dm sans');
		expect(labelStyle.fontSize).toBe('13px');
		expect(labelStyle.lineHeight).toBe('18px');
		const track = wrapper.querySelector<HTMLElement>('[data-track="brightness"]')!;
		expect(track.dataset.variant).toBe('picker');
		expect(track.style.getPropertyValue('--slider-stops')).toBe('#000000, #FF0000');
		expect(track.getBoundingClientRect()).toMatchObject({ width: 176, height: 10 });
		const rail = track.parentElement!;
		expect(rail.getBoundingClientRect().height).toBe(18);
		expect(rail.getBoundingClientRect().top - wrapper.getBoundingClientRect().top).toBe(13);
		expect(track.getBoundingClientRect().top - rail.getBoundingClientRect().top).toBe(4);
		const thumb = page
			.getByRole('slider', { name: 'Brightness' })
			.element()
			.getBoundingClientRect();
		expect(thumb).toMatchObject({ width: 16, height: 16 });
		expect(thumb.top - rail.getBoundingClientRect().top).toBe(1);
		expect(rail.querySelector('[data-center-marker]')).toBeNull();
		const field = page.getByRole('textbox', { name: 'Edit Brightness' });
		const valueStyle = getComputedStyle(field.element());
		expect(valueStyle.fontFamily.toLowerCase()).toContain('space mono');
		expect(valueStyle.fontSize).toBe('12px');
		expect(valueStyle.lineHeight).toBe('16px');
		await expect.element(field).toHaveValue('65');
		await field.fill('-25');
		expect((field.element() as HTMLInputElement).value).toBe('');
		await expect.element(field).toHaveAttribute('aria-invalid', 'true');
		await userEvent.keyboard('{Enter}');
		await expect.element(field).toHaveValue('65');
		expect(onValueChange).not.toHaveBeenCalled();
		await userEvent.keyboard('150{Enter}');
		expect(onValueChange).toHaveBeenCalledWith(100);
	});

	it('matches the Figma Medium md slider geometry, typography and dark thumb', async () => {
		const screen = await render(Slider, { label: 'Hue', value: 45, track: 'hue' });
		const wrapper = screen.container.firstElementChild as HTMLElement;
		expect(wrapper.dataset.size).toBe('md');
		expect(wrapper.getBoundingClientRect()).toMatchObject({ width: 130, height: 31 });
		const labelRow = wrapper.firstElementChild!;
		expect(labelRow.getBoundingClientRect().height).toBe(9);
		const label = labelRow.querySelector('span')!;
		const labelStyle = getComputedStyle(label);
		expect(labelStyle.fontFamily.toLowerCase()).toContain('dm sans');
		expect(labelStyle.fontSize).toBe('13px');
		expect(labelStyle.lineHeight).toBe('18px');
		const track = wrapper.querySelector<HTMLElement>('[data-track="hue"]')!;
		expect(track.getBoundingClientRect()).toMatchObject({ width: 130, height: 10 });
		const rail = track.parentElement!;
		expect(rail.getBoundingClientRect()).toMatchObject({ width: 130, height: 18 });
		expect(rail.getBoundingClientRect().top - wrapper.getBoundingClientRect().top).toBe(13);
		expect(track.getBoundingClientRect().top - rail.getBoundingClientRect().top).toBe(4);
		const dot = rail.querySelector<HTMLElement>('[data-center-marker]')!;
		expect(getComputedStyle(dot).display).not.toBe('none');
		expect(dot.getBoundingClientRect()).toMatchObject({ width: 3, height: 3 });
		const thumb = page.getByRole('slider', { name: 'Hue' }).element();
		const thumbBox = thumb.getBoundingClientRect();
		expect(thumbBox).toMatchObject({ width: 16, height: 16 });
		expect(thumbBox.top - rail.getBoundingClientRect().top).toBe(1);
		const thumbStyle = getComputedStyle(thumb);
		expect(thumbStyle.backgroundColor).toBe('rgba(0, 0, 0, 0.4)');
		expect(thumbStyle.backdropFilter).toContain('blur(8px)');
		expect(thumbStyle.boxShadow).not.toBe('none');
		const field = page.getByRole('textbox', { name: 'Edit Hue' });
		const valueStyle = getComputedStyle(field.element());
		expect(valueStyle.fontFamily.toLowerCase()).toContain('space mono');
		expect(valueStyle.fontSize).toBe('12px');
		expect(valueStyle.lineHeight).toBe('16px');
	});

	it('preserves read-only labels when overridden', async () => {
		await render(Slider, { label: 'Hue', value: 0, valueLabel: 'Neutral' });
		await expect.element(page.getByText('Neutral')).toBeVisible();
		expect(document.querySelector('input')).toBeNull();
	});

	it('snaps pointer drags to the centre for signed sliders and releases outside the threshold', async () => {
		for (const [min, max] of [
			[-180, 180],
			[-100, 100],
			[-128, 127]
		] as const) {
			const onValueChange = vi.fn();
			const screen = await render(Slider, {
				label: 'Signed',
				value: 50,
				min,
				max,
				onValueChange
			});
			const thumb = page.getByRole('slider', { name: 'Signed' }).element();
			const root = thumb.parentElement!;
			const box = root.getBoundingClientRect();
			const center = box.left + box.width / 2;
			const y = box.top + box.height / 2;
			const thresholdPixels = (box.width * 0.04) / 2;
			const inside = center + Math.max(1, thresholdPixels * 0.5);

			thumb.dispatchEvent(
				new PointerEvent('pointerdown', {
					bubbles: true,
					pointerId: 1,
					button: 0,
					clientX: inside,
					clientY: y
				})
			);
			expect(onValueChange).toHaveBeenLastCalledWith(0);
			await screen.rerender({ value: 0 });
			expect(thumb.getAttribute('aria-valuenow')).toBe('0');

			document.dispatchEvent(
				new PointerEvent('pointermove', {
					bubbles: true,
					pointerId: 1,
					clientX: center + box.width * 0.15,
					clientY: y
				})
			);
			const released = onValueChange.mock.calls.at(-1)?.[0] as number;
			expect(released).toBeGreaterThan(0);
			expect(released).toBeLessThan(max);
			await screen.rerender({ value: released });

			document.dispatchEvent(
				new PointerEvent('pointermove', {
					bubbles: true,
					pointerId: 1,
					clientX: inside,
					clientY: y
				})
			);
			expect(onValueChange).toHaveBeenLastCalledWith(0);

			document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));

			thumb.focus();
			await userEvent.keyboard('{ArrowRight}');
			const keyboardValue = onValueChange.mock.calls.at(-1)?.[0] as number;
			expect(keyboardValue).toBeGreaterThan(0);
			expect(keyboardValue).toBeLessThanOrEqual((max - min) * 0.04);
			await screen.unmount();
		}
	});

	it('animates thumb hover and press states with interruptible scale transitions', async () => {
		await render(Slider, { label: 'Hue', value: 0, track: 'hue' });
		const thumb = page.getByRole('slider', { name: 'Hue' }).element();
		const style = getComputedStyle(thumb);
		expect(style.transitionProperty).toContain('scale');
		expect(style.transitionDuration.split(',').every((part) => part.trim() === '0.15s')).toBe(true);
		expect(style.scale).toBe('1');

		await page.elementLocator(thumb).hover();
		await expect.poll(() => getComputedStyle(thumb).scale).toBe('1.08');
		const hoverFill = getComputedStyle(thumb).backgroundColor;
		expect(hoverFill).toBe('rgba(0, 0, 0, 0.5)');

		const box = thumb.getBoundingClientRect();
		thumb.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				pointerId: 1,
				button: 0,
				clientX: box.left + box.width / 2,
				clientY: box.top + box.height / 2
			})
		);
		await expect.poll(() => thumb.hasAttribute('data-active')).toBe(true);
		await expect.poll(() => getComputedStyle(thumb).scale).toBe('0.94');
		expect(getComputedStyle(thumb).backgroundColor).toBe(hoverFill);

		document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
		await expect.poll(() => thumb.hasAttribute('data-active')).toBe(false);
		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		await expect.poll(() => getComputedStyle(thumb).scale).toBe('1');
	});

	it('jumps to the range minimum with Home and maximum with End', async () => {
		const onValueChange = vi.fn();
		const screen = await render(Slider, {
			label: 'Hue',
			value: 0,
			track: 'hue',
			min: -180,
			max: 180,
			onValueChange
		});
		const thumb = page.getByRole('slider', { name: 'Hue' }).element();
		thumb.focus();
		await userEvent.keyboard('{Home}');
		expect(onValueChange).toHaveBeenLastCalledWith(-180);
		await screen.rerender({ value: -180 });
		await userEvent.keyboard('{End}');
		expect(onValueChange).toHaveBeenLastCalledWith(180);
	});

	it('ignores PageUp and PageDown because the slider primitive does not bind them', async () => {
		const onValueChange = vi.fn();
		await render(Slider, {
			label: 'Hue',
			value: 0,
			track: 'hue',
			min: -180,
			max: 180,
			onValueChange
		});
		const thumb = page.getByRole('slider', { name: 'Hue' }).element();
		thumb.focus();
		await userEvent.keyboard('{PageUp}{PageDown}');
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it('disables the editable field and ignores pointer and keyboard input', async () => {
		const onValueChange = vi.fn();
		await render(Slider, {
			label: 'Hue',
			value: 0,
			track: 'hue',
			min: -180,
			max: 180,
			disabled: true,
			onValueChange
		});
		const thumb = page.getByRole('slider', { name: 'Hue' });
		expect(thumb.element().getAttribute('aria-disabled')).toBe('true');
		expect((thumb.element() as HTMLElement).tabIndex).toBe(-1);
		await expect.element(page.getByRole('textbox', { name: 'Edit Hue' })).toBeDisabled();

		thumb.element().focus();
		await userEvent.keyboard('{ArrowRight}{Home}{End}');
		const box = thumb.element().getBoundingClientRect();
		thumb.element().dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				pointerId: 1,
				button: 0,
				clientX: box.left,
				clientY: box.top
			})
		);
		document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
		expect(onValueChange).not.toHaveBeenCalled();
	});

	it('keeps exact numeric entry and unsigned pointers free of centre snapping', async () => {
		const onValueChange = vi.fn();
		const screen = await render(Slider, {
			label: 'Unsigned',
			value: 50,
			min: 0,
			max: 100,
			onValueChange
		});
		const thumb = page.getByRole('slider', { name: 'Unsigned' }).element();
		const root = thumb.parentElement!;
		const box = root.getBoundingClientRect();
		const y = box.top + box.height / 2;
		thumb.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				pointerId: 1,
				button: 0,
				clientX: box.left + box.width * 0.02,
				clientY: y
			})
		);
		expect(onValueChange).toHaveBeenLastCalledWith(2);
		document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
		await screen.unmount();

		const signedChange = vi.fn();
		const signed = await render(Slider, {
			label: 'Signed',
			value: 5,
			min: -100,
			max: 100,
			onValueChange: signedChange
		});
		const field = page.getByRole('textbox', { name: 'Edit Signed' });
		await field.click();
		await field.fill('1');
		await userEvent.keyboard('{Enter}');
		expect(signedChange).toHaveBeenLastCalledWith(1);
		await signed.unmount();
	});

	it('keeps a centre drag latched at zero without oscillating across the snap edge', async () => {
		const onValueChange = vi.fn();
		await render(SliderHarness, {
			label: 'Signed',
			initial: 50,
			min: -100,
			max: 100,
			onValueChange
		});
		const thumb = page.getByRole('slider', { name: 'Signed' }).element();
		const root = thumb.parentElement!;
		const box = root.getBoundingClientRect();
		const center = box.left + box.width / 2;
		const y = box.top + box.height / 2;
		const at = (units: number) => center + (units / 200) * box.width;
		const field = page.getByRole('textbox', { name: 'Edit Signed' });
		const move = (units: number) =>
			document.dispatchEvent(
				new PointerEvent('pointermove', {
					bubbles: true,
					pointerId: 1,
					clientX: at(units),
					clientY: y
				})
			);

		thumb.dispatchEvent(
			new PointerEvent('pointerdown', {
				bubbles: true,
				pointerId: 1,
				button: 0,
				clientX: at(9),
				clientY: y
			})
		);
		await expect.element(field).toHaveValue('+9');

		move(8);
		await expect.element(field).toHaveValue('0');
		expect(thumb.getAttribute('aria-valuenow')).toBe('0');
		const callsAtLatch = onValueChange.mock.calls.length;

		for (const units of [9, 11, 8, -9, 12]) {
			move(units);
			expect(onValueChange.mock.calls.length).toBe(callsAtLatch);
			expect(thumb.getAttribute('aria-valuenow')).toBe('0');
		}
		await expect.element(field).toHaveValue('0');

		move(15);
		const released = onValueChange.mock.calls.at(-1)?.[0] as number;
		expect(released).toBeGreaterThan(12);
		await expect.element(field).toHaveValue(`+${released}`);
		expect(thumb.getAttribute('aria-valuenow')).toBe(String(released));

		move(8);
		expect(onValueChange).toHaveBeenLastCalledWith(0);
		await expect.element(field).toHaveValue('0');
		expect(thumb.getAttribute('aria-valuenow')).toBe('0');
		const callsAfterReturn = onValueChange.mock.calls.length;
		move(9);
		expect(onValueChange.mock.calls.length).toBe(callsAfterReturn);
		expect(thumb.getAttribute('aria-valuenow')).toBe('0');

		document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 }));
	});

	it('resets enabled signed sliders to zero on middle-click but leaves unsigned and disabled sliders alone', async () => {
		const onValueChange = vi.fn();
		const signed = await render(SliderHarness, {
			label: 'Signed',
			initial: 45,
			min: -100,
			max: 100,
			onValueChange
		});
		const thumb = page.getByRole('slider', { name: 'Signed' }).element();
		const field = page.getByRole('textbox', { name: 'Edit Signed' }).element();
		field.focus();
		expect(document.activeElement).toBe(field);
		const box = thumb.getBoundingClientRect();
		const down = new PointerEvent('pointerdown', {
			bubbles: true,
			cancelable: true,
			pointerId: 1,
			button: 1,
			clientX: box.left + box.width / 2,
			clientY: box.top + box.height / 2
		});
		expect(thumb.dispatchEvent(down)).toBe(false);
		expect(down.defaultPrevented).toBe(true);
		expect(document.activeElement).not.toBe(field);
		expect(onValueChange).toHaveBeenLastCalledWith(0);
		await expect.element(page.getByRole('textbox', { name: 'Edit Signed' })).toHaveValue('0');

		const aux = new MouseEvent('auxclick', {
			bubbles: true,
			cancelable: true,
			button: 1
		});
		expect(thumb.dispatchEvent(aux)).toBe(false);
		expect(aux.defaultPrevented).toBe(true);
		expect(onValueChange).toHaveBeenCalledTimes(1);
		await signed.unmount();

		const unsignedChange = vi.fn();
		const unsigned = await render(SliderHarness, {
			label: 'Unsigned',
			initial: 50,
			min: 0,
			max: 100,
			onValueChange: unsignedChange
		});
		const unsignedThumb = page.getByRole('slider', { name: 'Unsigned' }).element();
		const unsignedDown = new PointerEvent('pointerdown', {
			bubbles: true,
			cancelable: true,
			pointerId: 2,
			button: 1,
			clientX: 0,
			clientY: 0
		});
		expect(unsignedThumb.dispatchEvent(unsignedDown)).toBe(true);
		expect(unsignedDown.defaultPrevented).toBe(false);
		const unsignedAux = new MouseEvent('auxclick', {
			bubbles: true,
			cancelable: true,
			button: 1
		});
		expect(unsignedThumb.dispatchEvent(unsignedAux)).toBe(true);
		expect(unsignedAux.defaultPrevented).toBe(false);
		expect(unsignedChange).not.toHaveBeenCalled();
		await unsigned.unmount();

		const disabledChange = vi.fn();
		await render(SliderHarness, {
			label: 'Disabled',
			initial: 45,
			min: -100,
			max: 100,
			disabled: true,
			onValueChange: disabledChange
		});
		const disabledThumb = page.getByRole('slider', { name: 'Disabled' }).element();
		const disabledDown = new PointerEvent('pointerdown', {
			bubbles: true,
			cancelable: true,
			pointerId: 3,
			button: 1,
			clientX: 0,
			clientY: 0
		});
		expect(disabledThumb.dispatchEvent(disabledDown)).toBe(true);
		expect(disabledDown.defaultPrevented).toBe(false);
		expect(disabledChange).not.toHaveBeenCalled();
	});
});
