import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ColorblindHarness from './helpers/ColorblindHarness.svelte';
import { cardOf, codesOf, copyButtonOf, partOf } from './helpers/split';
import '../src/routes/layout.css';

const MODES = [
	['protanopia', 'Protanopia', '5D6FA8', '#5d6fa8'],
	['deuteranopia', 'Deuteranopia', '4B5FA4', '#4b5fa4'],
	['tritanopia', 'Tritanopia', '048283', '#048283'],
	['achromatopsia', 'Achromatopsia', '666666', '#666666']
] as const;

describe('SwatchCard colorblind split render', () => {
	it('updates only the simulated side, descriptions and copy target when the filter changes', async () => {
		const onCopyHex = vi.fn();
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia',
			locked: true,
			onCopyHex
		});
		const card = cardOf(screen.container);
		expect(codesOf(card)).toEqual(['2274A5', '5D6FA8']);
		expect(card.dataset.locked).toBe('true');
		expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');

		copyButtonOf(partOf(card, 'original')).click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#2274a5');

		for (const [mode, label, simulatedLabel, copyHex] of MODES) {
			await screen.rerender({
				hex: '2274a5',
				mode,
				locked: true,
				onCopyHex
			});
			await expect.poll(() => codesOf(card)).toEqual(['2274A5', simulatedLabel]);
			expect(card.dataset.locked).toBe('true');
			expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');
			const simulatedWrapper = partOf(card, 'simulated');
			expect(simulatedWrapper.querySelector('.sr-only')?.textContent?.trim()).toBe(
				`Simulated: ${label}`
			);
			const originalButton = copyButtonOf(partOf(card, 'original'));
			const simulatedButton = copyButtonOf(simulatedWrapper);
			expect(originalButton.getAttribute('aria-label')).toBe('Copy #2274a5');
			expect(simulatedButton.getAttribute('aria-label')).toBe(`Copy ${copyHex}`);
			simulatedButton.click();
			expect(onCopyHex).toHaveBeenLastCalledWith(copyHex);
		}
	});
});
