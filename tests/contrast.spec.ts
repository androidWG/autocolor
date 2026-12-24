import { describe, expect, it } from 'vitest';
import {
	apcaContrast,
	chooseForeground,
	chooseInk,
	contrastRatio,
	contrastRatioFromLuminance,
	contrastStats,
	DARK_INK,
	deltaH,
	deltaL,
	LIGHT_INK,
	passesWcag,
	relativeLuminance,
	WCAG_BLACK,
	WCAG_THRESHOLDS,
	WCAG_WHITE,
	wcagThreshold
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

describe('WCAG thresholds', () => {
	it('exports AA and AAA thresholds for normal, large, and UI text', () => {
		expect(WCAG_THRESHOLDS).toEqual({
			AA: { normal: 4.5, large: 3, ui: 3 },
			AAA: { normal: 7, large: 4.5, ui: 3 }
		});
		expect(wcagThreshold('normal', 'AA')).toBe(4.5);
		expect(wcagThreshold('large', 'AA')).toBe(3);
		expect(wcagThreshold('ui', 'AA')).toBe(3);
		expect(wcagThreshold('normal', 'AAA')).toBe(7);
		expect(wcagThreshold('large', 'AAA')).toBe(4.5);
		expect(wcagThreshold('ui', 'AAA')).toBe(3);
	});

	it('passes inclusively at each threshold boundary', () => {
		expect(passesWcag(4.5, 'normal', 'AA')).toBe(true);
		expect(passesWcag(4.4999, 'normal', 'AA')).toBe(false);
		expect(passesWcag(3, 'large', 'AA')).toBe(true);
		expect(passesWcag(2.9999, 'large', 'AA')).toBe(false);
		expect(passesWcag(3, 'ui', 'AA')).toBe(true);
		expect(passesWcag(2.9999, 'ui', 'AA')).toBe(false);
		expect(passesWcag(7, 'normal', 'AAA')).toBe(true);
		expect(passesWcag(6.9999, 'normal', 'AAA')).toBe(false);
		expect(passesWcag(4.5, 'large', 'AAA')).toBe(true);
		expect(passesWcag(4.4999, 'large', 'AAA')).toBe(false);
		expect(passesWcag(3, 'ui', 'AAA')).toBe(true);
		expect(passesWcag(2.9999, 'ui', 'AAA')).toBe(false);
	});

	it('classifies known contrast pairs against thresholds', () => {
		expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
		expect(passesWcag(contrastRatio('#777777', '#ffffff'), 'normal', 'AA')).toBe(false);
		expect(passesWcag(contrastRatio('#777777', '#ffffff'), 'large', 'AA')).toBe(true);
		expect(passesWcag(contrastRatio('#767676', '#ffffff'), 'normal', 'AA')).toBe(true);
		expect(passesWcag(contrastRatio('#2274a5', '#ffffff'), 'large', 'AA')).toBe(true);
		expect(passesWcag(contrastRatio('#2274a5', '#ffffff'), 'normal', 'AA')).toBe(true);
		expect(passesWcag(contrastRatio('#2274a5', '#ffffff'), 'normal', 'AAA')).toBe(false);
	});

	it('fails non-finite ratios', () => {
		expect(passesWcag(Number.NaN, 'large', 'AA')).toBe(false);
		expect(passesWcag(Number.POSITIVE_INFINITY, 'normal', 'AA')).toBe(false);
	});
});

describe('automatic foreground choice', () => {
	it('picks black on light backgrounds and white on dark backgrounds', () => {
		expect(WCAG_BLACK).toBe('#000000');
		expect(WCAG_WHITE).toBe('#ffffff');
		expect(chooseForeground('#ffffff')).toEqual({ ink: WCAG_BLACK, contrast: 21 });
		expect(chooseForeground('#000000')).toEqual({ ink: WCAG_WHITE, contrast: 21 });
		expect(chooseForeground('#e7eb90').ink).toBe(WCAG_BLACK);
		expect(chooseForeground('#2274a5').ink).toBe(WCAG_WHITE);
		expect(chooseForeground('#777777').ink).toBe(WCAG_BLACK);
	});

	it('supports explicit black, white, and current preview modes', () => {
		expect(chooseForeground('#ffffff', { mode: 'black' })).toEqual({
			ink: WCAG_BLACK,
			contrast: 21
		});
		expect(chooseForeground('#ffffff', { mode: 'white' })).toEqual({
			ink: WCAG_WHITE,
			contrast: 1
		});
		const current = chooseForeground('#ffffff', { mode: 'current', current: '#2274a5' });
		expect(current.ink).toBe('#2274a5');
		expect(current.contrast).toBeCloseTo(contrastRatio('#ffffff', '#2274a5'), 6);
	});

	it('falls back to automatic when current preview is absent', () => {
		expect(chooseForeground('#ffffff', { mode: 'current' })).toEqual({
			ink: WCAG_BLACK,
			contrast: 21
		});
	});

	it('prefers black at an exact black/white luminance tie', () => {
		const tieLuminance = Math.sqrt(1.05 * 0.05) - 0.05;
		expect(chooseForeground(tieLuminance).ink).toBe(WCAG_BLACK);
	});
});

describe('colour-pair statistics', () => {
	it('computes shortest circular CIELAB hue separation in degrees', () => {
		expect(deltaH('#e7eb90', '#632b30')).toBeCloseTo(89.1566, 3);
		expect(deltaH('#632b30', '#e7eb90')).toBeCloseTo(89.1566, 3);
		expect(deltaH('#ff0080', '#ff00ff')).toBeCloseTo(34.53, 1);
		expect(deltaH('#000000', '#ffffff')).toBe(0);
		expect(deltaH('#2274a5', '#2274a5')).toBe(0);
	});

	it('computes normalised CIELAB lightness difference', () => {
		expect(deltaL('#000000', '#ffffff')).toBeCloseTo(1, 6);
		expect(deltaL('#ffffff', '#000000')).toBeCloseTo(1, 6);
		expect(deltaL('#e7eb90', '#632b30')).toBeCloseTo(0.654251, 5);
		expect(deltaL('#2274a5', '#2274a5')).toBe(0);
	});

	it('computes signed APCA lightness contrast for text over background', () => {
		expect(apcaContrast('#000000', '#ffffff')).toBeCloseTo(106.04, 2);
		expect(apcaContrast('#ffffff', '#000000')).toBeCloseTo(-107.88, 2);
		expect(apcaContrast('#632b30', '#e7eb90')).toBeCloseTo(79.68, 2);
		expect(apcaContrast('#e7eb90', '#632b30')).toBeCloseTo(-82.08, 2);
		expect(apcaContrast('#2274a5', '#ffffff')).toBeCloseTo(74.88, 2);
		expect(apcaContrast('#ffffff', '#2274a5')).toBeCloseTo(-80.27, 2);
		expect(apcaContrast('#777777', '#777777')).toBe(0);
		expect(apcaContrast('#000000', '#000000')).toBe(0);
	});

	it('returns all pair statistics together', () => {
		const stats = contrastStats('#632b30', '#e7eb90');
		expect(stats.deltaH).toBeCloseTo(89.1566, 3);
		expect(stats.deltaL).toBeCloseTo(0.654251, 5);
		expect(stats.lc).toBeCloseTo(79.68, 2);
		expect(stats.deltaH).toBe(deltaH('#632b30', '#e7eb90'));
		expect(stats.deltaL).toBe(deltaL('#632b30', '#e7eb90'));
		expect(stats.lc).toBe(apcaContrast('#632b30', '#e7eb90'));
	});
});
