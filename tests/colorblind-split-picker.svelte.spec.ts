import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ColorblindHarness from './helpers/ColorblindHarness.svelte';
import { cardOf, copyButtonOf, openSplitPicker, partOf } from './helpers/split';
import '../src/routes/layout.css';

describe('SwatchCard colorblind split picker', () => {
	it('updates the visible simulated label and copy target live while the picker is open', async () => {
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
		expect(getComputedStyle(simulated).visibility).toBe('visible');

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
		const simulatedButton = copyButtonOf(simulated);
		expect(simulatedButton.getAttribute('aria-label')).toBe('Copy #4b5fa4');
		expect(simulatedButton.getAttribute('aria-describedby')).toBe(
			simulated.querySelector('.sr-only')!.id
		);
		simulatedButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#4b5fa4');
		expect(copyButtonOf(original).getAttribute('aria-label')).toBe('Copy #2274a5');
		expect(getComputedStyle(original).visibility).toBe('hidden');
		expect(card.dataset.pickerOpen).toBe('true');
		expect(card.textContent).not.toContain('Cloisonné');
		expect(card.querySelectorAll('[title]')).toHaveLength(0);
	});
});
