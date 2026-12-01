import { describe, expect, it } from 'vitest';
import {
	distance,
	formatHex,
	hexToRgb,
	isHex,
	isLight,
	mixHex,
	normaliseHex,
	rgbToHsv,
	rgbToHex
} from './color';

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
