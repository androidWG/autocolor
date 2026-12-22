import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Slider from '#lib/components/kit/Slider.svelte';
import { handleShortcutEvent } from '#lib/shortcuts';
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

	it('sizes the picker track and rejects negative unsigned values', async () => {
		const onValueChange = vi.fn();
		const screen = await render(Slider, {
			label: 'Brightness',
			value: 65,
			track: 'brightness',
			size: 'sm',
			min: 0,
			max: 100,
			stops: ['#000000', '#FF0000'],
			onValueChange
		});
		const wrapper = screen.container.firstElementChild!;
		expect(wrapper.getBoundingClientRect()).toMatchObject({ width: 176, height: 30 });
		const track = wrapper.querySelector<HTMLElement>('[data-track="brightness"]')!;
		expect(track.dataset.variant).toBe('picker');
		expect(track.style.getPropertyValue('--slider-stops')).toBe('#000000, #FF0000');
		expect(track.getBoundingClientRect()).toMatchObject({ width: 176, height: 10 });
		const rail = track.parentElement!.getBoundingClientRect();
		expect(rail.height).toBe(18);
		expect(track.getBoundingClientRect().top - rail.top).toBe(4);
		const thumb = page
			.getByRole('slider', { name: 'Brightness' })
			.element()
			.getBoundingClientRect();
		expect(thumb).toMatchObject({ width: 16, height: 16 });
		expect(thumb.top - rail.top).toBe(1);
		const field = page.getByRole('textbox', { name: 'Edit Brightness' });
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

	it('preserves read-only labels when overridden', async () => {
		await render(Slider, { label: 'Hue', value: 0, valueLabel: 'Neutral' });
		await expect.element(page.getByText('Neutral')).toBeVisible();
		expect(document.querySelector('input')).toBeNull();
	});
});
