import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ColorblindHarness from './helpers/ColorblindHarness.svelte';
import { cardOf, codesOf, copyButtonOf, partOf } from './helpers/split';
import '../src/routes/layout.css';

describe('SwatchCard colorblind split controls', () => {
	it('copies both codes without mutating the committed colour, lock or simulated view', async () => {
		const onCopyHex = vi.fn();
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia',
			locked: true,
			onCopyHex
		});
		const card = cardOf(screen.container);
		const originalButton = copyButtonOf(partOf(card, 'original'));
		const simulatedButton = copyButtonOf(partOf(card, 'simulated'));
		const codesBefore = codesOf(card);
		expect(codesBefore).toEqual(['2274A5', '5D6FA8']);
		expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');
		expect(card.dataset.locked).toBe('true');

		originalButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#2274a5');
		simulatedButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#5d6fa8');
		expect(codesOf(card)).toEqual(codesBefore);
		expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');
		expect(card.dataset.locked).toBe('true');
		expect(card.textContent).not.toContain('Cloisonné');

		await page.elementLocator(simulatedButton).hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Copy color HEX code');
		expect(card.querySelectorAll('[title]')).toHaveLength(0);
	});
});
