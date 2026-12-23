import { describe, expect, it } from 'vitest';
import {
	chooseInk,
	contrastRatio,
	contrastRatioFromLuminance,
	DARK_INK,
	LIGHT_INK,
	relativeLuminance
} from '#lib/color/contrast';

describe('WCAG contrast helpers', () => {
	it('computes relative luminance with the sRGB linearisation', () => {
		expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 6);
		expect(relativeLuminance('#000000')).toBeCloseTo(0, 6);
		expect(relativeLuminance('#777777')).toBeGreaterThan(0.18);
		expect(relativeLuminance('#777777')).toBeLessThan(0.19);
	});

	it('computes the WCAG contrast ratio', () => {
		expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
		expect(contrastRatio('#ffffff', '#151515')).toBeGreaterThan(15);
		expect(contrastRatio('#aabbcc', '#aabbcc')).toBeCloseTo(1, 6);
		expect(contrastRatioFromLuminance(1, 0)).toBeCloseTo(21, 5);
	});

	it('chooses the higher-contrast ink', () => {
		expect(chooseInk('#151515').ink).toBe(LIGHT_INK);
		expect(chooseInk('#f5f5f5').ink).toBe(DARK_INK);
		expect(chooseInk('#2274a5').ink).toBe(LIGHT_INK);
		expect(chooseInk('#e7eb90').ink).toBe(DARK_INK);
		expect(chooseInk('#2274a5').contrast).toBeGreaterThan(4.5);
	});
});
