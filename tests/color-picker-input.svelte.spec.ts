import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ColorPickerHarness from './helpers/ColorPickerHarness.svelte';
import '../src/routes/layout.css';

describe('ColorPicker input', () => {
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
		await screen.rerender({ value: '00ff00' });
		expect(input.value).toBe('00FF00');
		expect(input.getAttribute('aria-invalid')).toBe('false');
		expect(document.activeElement).toBe(input);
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

		await screen.rerender({ value: '000000' });
		expect(onchange).toHaveBeenCalledTimes(1);
		expect(input.value).toBe('0');
		expect(document.activeElement).toBe(input);
	});
});
