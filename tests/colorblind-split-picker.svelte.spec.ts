import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ColorblindHarness from './helpers/ColorblindHarness.svelte';
import { cardOf, copyButtonOf, openSplitPicker, partOf } from './helpers/split';
import '../src/routes/layout.css';

describe('SwatchCard colorblind split picker', () => {
	it('keeps the bottom simulated color code visible and copyable while the picker is open', async () => {
		const onCopyHex = vi.fn();
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia',
			onCopyHex
		});
		const card = cardOf(screen.container);
		const original = partOf(card, 'original');
		const simulated = partOf(card, 'simulated');
		await openSplitPicker(card);
		expect(getComputedStyle(original).visibility).toBe('hidden');
		expect(getComputedStyle(original).opacity).toBe('0');
		expect(getComputedStyle(simulated).visibility).toBe('visible');
		expect(getComputedStyle(simulated).opacity).toBe('1');
		const originalButton = copyButtonOf(original);
		const simulatedButton = copyButtonOf(simulated);
		originalButton.focus();
		expect(document.activeElement).not.toBe(originalButton);
		simulatedButton.focus();
		expect(document.activeElement).toBe(simulatedButton);

		await screen.rerender({
			hex: '2274a5',
			mode: 'deuteranopia',
			onCopyHex
		});
		await expect
			.poll(() => simulated.querySelector('.material-color-code')?.textContent?.trim())
			.toBe('4B5FA4');
		expect(simulated.querySelector('.sr-only')?.textContent?.trim()).toBe(
			'Simulated: Deuteranopia'
		);
		expect(simulatedButton.getAttribute('aria-label')).toBe('Copy #4b5fa4');
		expect(simulatedButton.getAttribute('aria-describedby')).toBe(
			simulated.querySelector('.sr-only')!.id
		);
		expect(originalButton.getAttribute('aria-label')).toBe('Copy #2274a5');
		expect(getComputedStyle(original).visibility).toBe('hidden');
		expect(getComputedStyle(simulated).visibility).toBe('visible');
		expect(card.dataset.pickerOpen).toBe('true');
		expect(card.textContent).not.toContain('Cloisonné');
		expect(card.querySelectorAll('[title]')).toHaveLength(0);
		simulatedButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#4b5fa4');

		await screen.getByRole('button', { name: 'Close colour picker' }).click();
		await expect.poll(() => card.dataset.pickerOpen).toBeUndefined();
		await expect.poll(() => getComputedStyle(original).visibility).toBe('visible');
		await expect.poll(() => getComputedStyle(simulated).visibility).toBe('visible');
		await expect.poll(() => getComputedStyle(original).opacity).toBe('1');
		await expect.poll(() => getComputedStyle(simulated).opacity).toBe('1');
		simulatedButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#4b5fa4');
		originalButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#2274a5');
	});
});
