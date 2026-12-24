import { describe, expect, it } from 'vitest';
import { colorblindSplitPalette } from '#lib/palette/colorblind';
import type { ColorblindMode } from '#lib/color/colorblind';
import { simulateColorblind } from '#lib/color/colorblind';

/*
 * Expected values reuse the integration fixtures from tests/colorblind.spec.ts
 * (installed Culori 4.0.2 filters). This checks our split view model contract,
 * not Culori's colour science.
 */
const fixtures: ReadonlyArray<readonly [ColorblindMode, string]> = [
	['protanopia', '5d6fa8'],
	['deuteranopia', '4b5fa4'],
	['tritanopia', '048283'],
	['achromatopsia', '666666']
];

describe('colorblindSplitPalette', () => {
	for (const [mode, simulated] of fixtures) {
		it(`derives original, simulated and mode views for ${mode}`, () => {
			const palette = Object.freeze(['2274a5']);
			expect(colorblindSplitPalette(palette, mode)).toEqual([
				{ originalHex: '2274a5', simulatedHex: simulated, mode }
			]);
		});
	}

	it('normalises each original to bare lowercase hex before simulating', () => {
		const views = colorblindSplitPalette(['  #AbC  ', '#2274A5'], 'protanopia');
		expect(views.map((view) => view.originalHex)).toEqual(['aabbcc', '2274a5']);
		expect(views.map((view) => view.simulatedHex)).toEqual([
			simulateColorblind('aabbcc', 'protanopia'),
			'5d6fa8'
		]);
	});

	it('returns a new array of new view objects without mutating the frozen palette or locks', () => {
		const palette = Object.freeze(['2274a5', 'e7eb90']);
		const locks = Object.freeze([true, false]);
		const paletteBefore = [...palette];
		const locksBefore = [...locks];

		const first = colorblindSplitPalette(palette, 'protanopia');
		const second = colorblindSplitPalette(palette, 'protanopia');

		expect(first).not.toBe(palette);
		expect(first).not.toBe(second);
		expect(first[0]).not.toBe(first[1]);
		expect(first[0]).not.toBe(second[0]);
		expect(first.every((view, index) => view.originalHex === palette[index])).toBe(true);
		expect(first.map((view) => view.mode)).toEqual(['protanopia', 'protanopia']);
		expect(palette).toEqual(paletteBefore);
		expect(locks).toEqual(locksBefore);
	});

	it('returns an empty view for an empty palette', () => {
		expect(colorblindSplitPalette([], 'deuteranopia')).toEqual([]);
	});

	it('propagates the existing invalid-hex error', () => {
		for (const input of ['badhex', '#abcd', 'color(srgb 1.4 0 0)']) {
			expect(() => colorblindSplitPalette([input], 'protanopia')).toThrow('bad hex:');
		}
	});
});
