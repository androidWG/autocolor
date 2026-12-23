import { describe, expect, it } from 'vitest';
import {
	COLOR_FORMATS,
	cmykToHex,
	distance,
	formatCmyk,
	formatHex,
	formatHsb,
	formatHsl,
	formatLab,
	formatPickerColor,
	formatRgb,
	hexToCmyk,
	hexToHsv,
	hexToOklch,
	hexToRgb,
	hsvToHex,
	isHex,
	isInGamut,
	isLight,
	mixHex,
	normaliseHex,
	normaliseHexInput,
	oklchToHex,
	rgbToHex
} from '#lib/color/color';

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
		expect(() => normaliseHex('nope')).toThrow();
	});

	it('round-trips hex through rgb', () => {
		const hex = '#4b53f3';
		expect(formatHex(rgbToHex(hexToRgb(hex)))).toBe(hex);
	});
});

describe('picker hex input normalisation', () => {
	it('strips a leading hash, trims whitespace, and uppercases', () => {
		expect(normaliseHexInput(' #2274a5 ')).toBe('2274A5');
		expect(normaliseHexInput('2274A5')).toBe('2274A5');
		expect(normaliseHexInput('#ABC')).toBe('AABBCC');
	});

	it('drops the alpha byte from eight-digit hex', () => {
		expect(normaliseHexInput('#2274A5FF')).toBe('2274A5');
		expect(normaliseHexInput('2274a580')).toBe('2274A5');
	});

	it('returns null for partial or invalid input', () => {
		expect(normaliseHexInput('')).toBeNull();
		expect(normaliseHexInput('2274a')).toBeNull();
		expect(normaliseHexInput('#abcd')).toBeNull();
		expect(normaliseHexInput('##2274a5')).toBeNull();
		expect(normaliseHexInput('not-a-colour')).toBeNull();
	});
});

describe('round-trip invariants through our API', () => {
	const SAMPLES = ['#4b53f3', '#ff8800', '#000000', '#ffffff', '#7f7f7f', '#2274a5'];

	it('round-trips hex through HSV', () => {
		for (const hex of SAMPLES) {
			expect(hexToHsv(hex).s).toBeGreaterThanOrEqual(0);
			expect(hexToHsv(hex).s).toBeLessThanOrEqual(100);
			expect(hexToHsv(hex).v).toBeGreaterThanOrEqual(0);
			expect(hexToHsv(hex).v).toBeLessThanOrEqual(100);
			expect(hsvToHex(hexToHsv(hex))).toBe(hex.slice(1));
		}
	});

	it('round-trips hex through Oklch and gamut mapping', () => {
		for (const hex of SAMPLES) {
			expect(oklchToHex(hexToOklch(hex))).toBe(hex.slice(1));
		}
	});

	it('gamut-maps out-of-range Oklch into a valid hex', () => {
		const outOfGamut = { l: 0.7, c: 0.5, h: 145 };
		expect(isInGamut(outOfGamut)).toBe(false);
		const mapped = oklchToHex(outOfGamut);
		expect(isHex(mapped)).toBe(true);
		expect(hexToOklch(mapped).c).toBeLessThan(0.5);
	});
});

describe('perceptual distance and mixing', () => {
	it('is zero for identical colours and symmetric otherwise', () => {
		expect(distance('#4b53f3', '#4b53f3')).toBe(0);
		expect(distance('#000000', '#ffffff')).toBeCloseTo(distance('#ffffff', '#000000'), 9);
	});

	it('blends black and white towards mid grey', () => {
		const mixed = mixHex('#000000', '#ffffff', 0.5);
		expect(isHex(mixed)).toBe(true);
		expect(distance(mixed, '#777777')).toBeLessThan(5);
	});

	it('detects light colours', () => {
		expect(isLight('#ffffff')).toBe(true);
		expect(isLight('#000000')).toBe(false);
	});
});

describe('picker colour formats', () => {
	const sample = '#2274a5';

	it('lists the supported formats', () => {
		expect(COLOR_FORMATS).toEqual(['hex', 'hsb', 'hsl', 'rgb', 'cmyk', 'lab']);
	});

	it('formats the sample colour with integer channels and uppercase hex', () => {
		expect(formatPickerColor(sample, 'hex')).toBe('#2274A5');
		expect(formatHsb(sample)).toBe('HSB(202, 79%, 65%)');
		expect(formatHsl(sample)).toBe('HSL(202, 66%, 39%)');
		expect(formatRgb(sample)).toBe('RGB(34, 116, 165)');
		expect(formatCmyk(sample)).toBe('CMYK(79%, 30%, 0%, 35%)');
		expect(formatLab(sample)).toBe('LAB(45.8, -11.5, -33.8)');
	});

	it('formats every format through the dispatcher', () => {
		const formatted = {
			hex: formatPickerColor(sample, 'hex'),
			hsb: formatPickerColor(sample, 'hsb'),
			hsl: formatPickerColor(sample, 'hsl'),
			rgb: formatPickerColor(sample, 'rgb'),
			cmyk: formatPickerColor(sample, 'cmyk'),
			lab: formatPickerColor(sample, 'lab')
		};
		expect(formatted).toEqual({
			hex: '#2274A5',
			hsb: formatHsb(sample),
			hsl: formatHsl(sample),
			rgb: formatRgb(sample),
			cmyk: formatCmyk(sample),
			lab: formatLab(sample)
		});
	});

	it('handles achromatic edge cases without negative zero', () => {
		expect(formatHsb('#000000')).toBe('HSB(0, 0%, 0%)');
		expect(formatHsl('#ffffff')).toBe('HSL(0, 0%, 100%)');
		expect(formatRgb('#ff0000')).toBe('RGB(255, 0, 0)');
		expect(formatCmyk('#000000')).toBe('CMYK(0%, 0%, 0%, 100%)');
		expect(formatCmyk('#ffffff')).toBe('CMYK(0%, 0%, 0%, 0%)');
		expect(formatCmyk('#ff0000')).toBe('CMYK(0%, 100%, 100%, 0%)');
		expect(formatLab('#000000')).toBe('LAB(0.0, 0.0, 0.0)');
		expect(formatLab('#ffffff')).toBe('LAB(100.0, 0.0, 0.0)');
		expect(formatLab('#808080')).toBe('LAB(53.6, 0.0, 0.0)');
	});
});

describe('custom device CMYK converter', () => {
	it('uses the naive device conversion with independent integer percentages', () => {
		expect(hexToCmyk('#2274a5')).toEqual({ c: 79, m: 30, y: 0, k: 35 });
		expect(hexToCmyk('#000000')).toEqual({ c: 0, m: 0, y: 0, k: 100 });
		expect(hexToCmyk('#ffffff')).toEqual({ c: 0, m: 0, y: 0, k: 0 });
		expect(hexToCmyk('#ff0000')).toEqual({ c: 0, m: 100, y: 100, k: 0 });
		expect(hexToCmyk('#808080')).toEqual({ c: 0, m: 0, y: 0, k: 50 });
	});

	it('converts CMYK percentages back to hex and clamps out-of-range input', () => {
		expect(cmykToHex({ c: 0, m: 100, y: 100, k: 0 })).toBe('ff0000');
		expect(cmykToHex({ c: 0, m: 0, y: 0, k: 100 })).toBe('000000');
		expect(cmykToHex({ c: -10, m: 120, y: 0, k: 0 })).toBe('ff00ff');
		expect(cmykToHex({ c: 0, m: 0, y: 0, k: 150 })).toBe('000000');
		expect(cmykToHex({ c: 0, m: 0, y: 0, k: -5 })).toBe('ffffff');
		expect(cmykToHex({ c: Number.NaN, m: 0, y: 0, k: 0 })).toBe('ffffff');
	});

	it('round-trips within CMYK integer quantisation', () => {
		expect(cmykToHex(hexToCmyk('#2274a5'))).toBe('2374a6');
		for (const hex of ['#4b53f3', '#ff8800', '#000000', '#ffffff', '#808080', '#8fd0c0']) {
			const rgb = hexToRgb(hex);
			const back = hexToRgb(cmykToHex(hexToCmyk(hex)));
			expect(Math.abs(back.r - rgb.r)).toBeLessThanOrEqual(3);
			expect(Math.abs(back.g - rgb.g)).toBeLessThanOrEqual(3);
			expect(Math.abs(back.b - rgb.b)).toBeLessThanOrEqual(3);
		}
	});
});
