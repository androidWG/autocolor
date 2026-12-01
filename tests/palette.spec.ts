import { describe, expect, it } from 'vitest';
import { circularMean, hueFamilies, isNeutral, neutralCount, paletteStats } from '#lib/palette';

describe('hue families', () => {
	it('groups near hues into one family', () => {
		// Three reds and a blue: two families.
		const palette = ['#aa0000', '#cc2222', '#881010', '#0000dd'];
		expect(hueFamilies(palette)).toHaveLength(2);
	});

	it('treats an all-neutral palette as zero families', () => {
		expect(hueFamilies(['#000000', '#808080', '#ffffff'])).toHaveLength(0);
	});
});

describe('neutrals', () => {
	it('detects low-chroma colours', () => {
		expect(isNeutral('#808080')).toBe(true);
		expect(isNeutral('#ff0000')).toBe(false);
	});

	it('counts neutrals in a palette', () => {
		expect(neutralCount(['#000000', '#ffffff', '#ff0000'])).toBe(2);
	});
});

describe('circular mean', () => {
	it('handles the wrap-around', () => {
		expect(circularMean([350, 10])).toBeCloseTo(0, 0);
	});
});

describe('palette stats', () => {
	it('reports lightness range and separation', () => {
		const stats = paletteStats(['#101010', '#ff2020', '#20ff20', '#f0f0f0']);
		expect(stats.minL).toBeLessThan(stats.maxL);
		expect(stats.lRange).toBeGreaterThan(0.5);
		expect(stats.distances.values.length).toBe(6);
		expect(stats.distances.median).toBeGreaterThan(0);
	});

	it('reports the family count', () => {
		const stats = paletteStats(['#aa0000', '#cc2222', '#0000dd', '#888888']);
		expect(stats.families).toBe(2);
		expect(stats.neutrals).toBe(1);
	});
});
