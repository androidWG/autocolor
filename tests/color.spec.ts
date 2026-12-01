import { describe, expect, it } from 'vitest';
import {
	distance,
	formatHex,
	hexToOklab,
	hexToOklch,
	hexToRgb,
	isHex,
	isInGamut,
	isLight,
	mixHex,
	normaliseHex,
	oklabToRgb,
	oklchToHex,
	rgbToHsv,
	rgbToHex
} from '#lib/color';

describe('hex helpers', () => {
	it('normalises short and long hex values', () => {
		expect(normaliseHex('#ABC')).toBe('aabbcc');
		expect(normaliseHex('#AaBbCc')).toBe('aabbcc');
		expect(formatHex('ABC')).toBe('#aabbcc');
	});

	it('rejects values that are not colours', () => {
		expect(isHex('#aabbcc')).toBe(true);
		expect(isHex('not-a-colour')).toBe(false);
		expect(isHex('#abcd')).toBe(false);
	});

	it('round-trips hex through rgb', () => {
		const hex = '#4b53f3';
		expect(formatHex(rgbToHex(hexToRgb(hex)))).toBe(hex);
	});
});

describe('hsv helpers', () => {
	it('maps primary colours to the expected hue', () => {
		expect(rgbToHsv(hexToRgb('#ff0000')).h).toBeCloseTo(0, 6);
		expect(rgbToHsv(hexToRgb('#00ff00')).h).toBeCloseTo(120, 6);
		expect(rgbToHsv(hexToRgb('#0000ff')).h).toBeCloseTo(240, 6);
	});
});

describe('perceptual distance', () => {
	it('is zero for identical colours and symmetric otherwise', () => {
		expect(distance('#4b53f3', '#4b53f3')).toBe(0);
		expect(distance('#000000', '#ffffff')).toBeCloseTo(distance('#ffffff', '#000000'), 9);
	});

	it('places black and white about 100 units apart', () => {
		expect(distance('#000000', '#ffffff')).toBeGreaterThan(90);
		expect(distance('#000000', '#ffffff')).toBeLessThan(110);
	});
});

describe('mixing and luminance', () => {
	it('blends black and white towards mid grey', () => {
		const mixed = mixHex('#000000', '#ffffff', 0.5);
		expect(distance(mixed, '#777777')).toBeLessThan(5);
	});

	it('detects light colours', () => {
		expect(isLight('#ffffff')).toBe(true);
		expect(isLight('#000000')).toBe(false);
	});
});

describe('oklab and oklch', () => {
	it('round-trips hex through oklab and back', () => {
		for (const hex of ['#4b53f3', '#ff8800', '#000000', '#ffffff', '#7f7f7f']) {
			expect(formatHex(rgbToHex(oklabToRgb(hexToOklab(hex))))).toBe(hex);
		}
	});

	it('places black and white at opposite lightness', () => {
		expect(hexToOklab('#000000')[0]).toBeCloseTo(0, 6);
		expect(hexToOklab('#ffffff')[0]).toBeCloseTo(1, 3);
	});

	it('reads neutral greys as low chroma', () => {
		expect(hexToOklch('#808080').c).toBeLessThan(0.01);
		expect(hexToOklch('#ff0000').c).toBeGreaterThan(0.2);
	});

	it('keeps oklch hues in range', () => {
		for (const hex of ['#ff0000', '#00ff00', '#0000ff', '#ffff00']) {
			const { h } = hexToOklch(hex);
			expect(h).toBeGreaterThanOrEqual(0);
			expect(h).toBeLessThan(360);
		}
	});

	it('gamut-maps out-of-range oklch instead of clipping', () => {
		// Wildly saturated green is outside sRGB; chroma reduction should pull it in.
		const mapped = oklchToHex({ l: 0.7, c: 0.5, h: 145 });
		const { c } = hexToOklch(mapped);
		expect(isInGamut({ l: 0.7, c: 0.5, h: 145 })).toBe(false);
		expect(c).toBeLessThan(0.5);
		expect(isHex(mapped)).toBe(true);
	});
});
