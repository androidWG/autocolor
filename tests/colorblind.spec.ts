import { describe, expect, it } from 'vitest';
import { COLORBLIND_MODES, simulateColorblind, type ColorblindMode } from '#lib/color/colorblind';

/*
 * Expected values are integration fixtures from the installed Culori 4.0.2
 * filters, formatted as clamped sRGB hex. They check our mode selection and
 * output contract, not an independent validation of Culori's colour science.
 * https://github.com/danburzo/culori/blob/v4.0.2/docs/api.md#filters
 */
const inputs = ['ff0000', '00ff00', '0000ff', '2274a5'] as const;
const fixtures: ReadonlyArray<readonly [ColorblindMode, ...string[]]> = [
	['protanopia', '271d00', 'ffc900', '0019ff', '5d6fa8'],
	['deuteranopia', '5e4700', 'dbab0b', '000cf7', '4b5fa4'],
	['tritanopia', 'ff0001', '00edb0', '00264d', '048283'],
	['achromatopsia', '363636', 'b6b6b6', '121212', '666666']
];

describe('colorblind simulation', () => {
	it('exposes exactly the four confirmed modes', () => {
		expect(COLORBLIND_MODES).toEqual(['protanopia', 'deuteranopia', 'tritanopia', 'achromatopsia']);
	});

	for (const [mode, ...expected] of fixtures) {
		it(`maps primaries and a mixed colour to the ${mode} filter`, () => {
			expect(inputs.map((input) => simulateColorblind(input, mode))).toEqual(expected);
		});

		it(`preserves black, white, and neutral gray for ${mode}`, () => {
			for (const gray of ['000000', '7f7f7f', 'ffffff']) {
				expect(simulateColorblind(gray, mode)).toBe(gray);
			}
		});

		it(`normalises hex input and emits bare lowercase sRGB for ${mode}`, () => {
			const output = simulateColorblind('  #AbC  ', mode);
			expect(output).toBe(simulateColorblind('aabbcc', mode));
			expect(output).toMatch(/^[0-9a-f]{6}$/);
		});

		it(`leaves the original palette untouched for ${mode}`, () => {
			const palette = Object.freeze([...inputs]);
			const original = [...palette];
			const simulated = palette.map((colour) => simulateColorblind(colour, mode));
			expect(simulated).toEqual(expected);
			expect(simulated).not.toBe(palette);
			expect(palette).toEqual(original);
		});
	}

	it('clips filter results above and below the sRGB channel range', () => {
		// These filters produce out-of-range channels for these in-gamut primaries.
		expect(simulateColorblind('ff0000', 'tritanopia')).toBe('ff0001');
		expect(simulateColorblind('00ff00', 'protanopia')).toBe('ffc900');
	});

	it('rejects invalid project hex inputs instead of parsing other CSS colours', () => {
		for (const input of ['badhex', '#abcd', 'color(srgb 1.4 0 0)']) {
			expect(() => simulateColorblind(input, 'protanopia')).toThrow('bad hex:');
		}
	});
});
