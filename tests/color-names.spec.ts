import { describe, expect, it } from 'vitest';
import { COLOR_NAMES, nearestColorName } from '#lib/color/color-names';

const TINY_TABLE = [
	{ name: 'Black', hex: '#000000' },
	{ name: 'Red', hex: '#ff0000' },
	{ name: 'Green', hex: '#00ff00' },
	{ name: 'Blue', hex: '#0000ff' },
	{ name: 'White', hex: '#ffffff' }
];

describe('nearestColorName', () => {
	it('resolves neutral colours to their simple names', () => {
		expect(nearestColorName('ffffff', TINY_TABLE)).toBe('White');
		expect(nearestColorName('000000', TINY_TABLE)).toBe('Black');
		expect(nearestColorName('808080', COLOR_NAMES)).toBe('Grey');
	});

	it('finds the closest name by perceptual distance', () => {
		expect(nearestColorName('#fe0101', TINY_TABLE)).toBe('Red');
		expect(nearestColorName('00fe00', TINY_TABLE)).toBe('Green');
		expect(nearestColorName('2274A5')).toBe('Cloisonné');
		expect(nearestColorName('e7eb90')).toBe('Sassy Lime');
		expect(nearestColorName('632b30')).toBe('Chocolate Truffle');
	});

	it('breaks exact distance ties by table order', () => {
		const tied = [
			{ name: 'First', hex: '#ff0000' },
			{ name: 'Second', hex: '#ff0000' }
		];
		expect(nearestColorName('#ff0000', tied)).toBe('First');
	});

	it('returns null when the table is missing or empty', () => {
		expect(nearestColorName('2274a5', [])).toBeNull();
		expect(nearestColorName('2274a5', null)).toBeNull();
	});

	it('returns null for invalid input rather than throwing', () => {
		expect(nearestColorName('not-a-colour')).toBeNull();
		expect(nearestColorName('')).toBeNull();
	});

	it('ships a compact bundled table and returns the same nearest name for equivalent hex input', () => {
		expect(COLOR_NAMES.length).toBeGreaterThan(1000);
		expect(COLOR_NAMES.length).toBeLessThan(6000);
		const first = nearestColorName('2274a5');
		const second = nearestColorName('#2274A5');
		expect(second).toBe(first);
	});
});
