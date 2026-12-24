import { describe, expect, it } from 'vitest';
import { apcaContrast, contrastRatio, contrastStats, passesWcag } from '#lib/color/contrast';
import {
	CONTRAST_PREVIEWS,
	basicContrastPass,
	contrastViewFor,
	formatContrastRatio,
	formatDeltaH,
	formatDeltaL,
	formatLc
} from '#lib/palette/contrast';
import { DEFAULT_CONTRAST_PAIR, normaliseContrastPair } from '#lib/state/schema';

const COLOURS = ['e7eb90', '632b30', '777777', 'ffffff'];

describe('contrast pair validation', () => {
	it('accepts two distinct integer slot indices in range', () => {
		expect(normaliseContrastPair([1, 3], 4)).toEqual([1, 3]);
		expect(normaliseContrastPair([0, 1], 2)).toEqual([0, 1]);
		expect(normaliseContrastPair([4, 0], 5)).toEqual([4, 0]);
	});

	it('falls back to the first two slots for missing or invalid pairs', () => {
		const invalid: unknown[] = [
			undefined,
			null,
			'0,1',
			[0],
			[0, 1, 2],
			[0, 0],
			[0, 4],
			[-1, 0],
			[0.5, 1],
			['0', 1],
			[Number.NaN, 1],
			[0, true]
		];
		for (const value of invalid) {
			const pair = normaliseContrastPair(value, 4);
			expect(pair).toEqual([0, 1]);
			expect(pair).toEqual([...DEFAULT_CONTRAST_PAIR]);
			expect(pair).not.toBe(DEFAULT_CONTRAST_PAIR);
		}
	});
});

describe('contrast view model', () => {
	it('builds paired directional views from the shared contrast maths', () => {
		const colours = [...COLOURS];
		const snapshot = [...colours];
		const pair = [0, 1] as const;
		const first = contrastViewFor(0, colours, pair);
		const second = contrastViewFor(1, colours, pair);

		expect(first).not.toBeNull();
		expect(second).not.toBeNull();
		expect(first?.backgroundHex).toBe('e7eb90');
		expect(first?.foregroundHex).toBe('632b30');
		expect(second?.backgroundHex).toBe('632b30');
		expect(second?.foregroundHex).toBe('e7eb90');
		expect(first?.ratio).toBeCloseTo(contrastRatio('#e7eb90', '#632b30'), 12);
		expect(second?.ratio).toBeCloseTo(first!.ratio, 12);
		expect(first?.stats).toEqual(contrastStats('#632b30', '#e7eb90'));
		expect(second?.stats).toEqual(contrastStats('#e7eb90', '#632b30'));
		expect(first?.stats.deltaH).toBeCloseTo(second!.stats.deltaH, 12);
		expect(first?.stats.deltaL).toBeCloseTo(second!.stats.deltaL, 12);
		expect(first?.stats.lc).toBeGreaterThan(0);
		expect(second?.stats.lc).toBeLessThan(0);
		expect(first?.stats.lc).toBeCloseTo(apcaContrast('#632b30', '#e7eb90'), 12);
		expect(second?.stats.lc).toBeCloseTo(apcaContrast('#e7eb90', '#632b30'), 12);
		expect(colours).toEqual(snapshot);
		expect(pair).toEqual([0, 1]);
	});

	it('only returns views for indices in the resolved pair', () => {
		expect(contrastViewFor(2, COLOURS, [0, 1])).toBeNull();
		expect(contrastViewFor(0, COLOURS, [1, 2])).toBeNull();
	});

	it('returns null for invalid palette, pair, or index inputs', () => {
		expect(contrastViewFor(-1, COLOURS, [0, 1])).toBeNull();
		expect(contrastViewFor(4, COLOURS, [0, 1])).toBeNull();
		expect(contrastViewFor(0.5, COLOURS, [0, 1])).toBeNull();
		expect(contrastViewFor(0, ['e7eb90'], [0, 1])).toBeNull();
		expect(contrastViewFor(0, ['zzzzzz', '632b30'], [0, 1])).toBeNull();
		expect(contrastViewFor(0, COLOURS, [0, 0])).toBeNull();
		expect(contrastViewFor(0, COLOURS, [0, 4])).toBeNull();
		expect(contrastViewFor(0, COLOURS, [-1, 1])).toBeNull();
		expect(contrastViewFor(0, COLOURS, [0.5, 1])).toBeNull();
		expect(contrastViewFor(0, COLOURS, [0, 1, 2] as unknown as [number, number])).toBeNull();
	});

	it('maps title, body, and UI previews to their WCAG kinds and levels', () => {
		expect(CONTRAST_PREVIEWS).toEqual([
			{ id: 'title', kind: 'large', levels: ['AA', 'AAA'] },
			{ id: 'body', kind: 'normal', levels: ['AA', 'AAA'] },
			{ id: 'ui', kind: 'ui', levels: ['AA'] }
		]);

		const high = contrastViewFor(0, COLOURS, [0, 1])!;
		expect(high.previews.map((preview) => preview.id)).toEqual(['title', 'body', 'ui']);
		expect(high.previews.map((preview) => preview.kind)).toEqual(['large', 'normal', 'ui']);
		expect(high.previews.map((preview) => preview.levels)).toEqual([
			['AA', 'AAA'],
			['AA', 'AAA'],
			['AA']
		]);
		expect(high.previews[0].outcomes).toEqual([
			{ level: 'AA', pass: true },
			{ level: 'AAA', pass: true }
		]);
		expect(high.previews[1].outcomes).toEqual([
			{ level: 'AA', pass: true },
			{ level: 'AAA', pass: true }
		]);
		expect(high.previews[2].outcomes).toEqual([{ level: 'AA', pass: true }]);

		const mixed = contrastViewFor(2, COLOURS, [2, 3])!;
		expect(mixed.ratio).toBeGreaterThan(3);
		expect(mixed.ratio).toBeLessThan(4.5);
		expect(mixed.previews[0].outcomes).toEqual([
			{ level: 'AA', pass: true },
			{ level: 'AAA', pass: false }
		]);
		expect(mixed.previews[1].outcomes).toEqual([
			{ level: 'AA', pass: false },
			{ level: 'AAA', pass: false }
		]);
		expect(mixed.previews[2].outcomes).toEqual([{ level: 'AA', pass: true }]);
	});

	it('reports failing outcomes when the ratio is below the UI floor', () => {
		const low = contrastViewFor(0, ['999999', 'ffffff'], [0, 1])!;
		expect(low.ratio).toBeLessThan(3);
		for (const preview of low.previews) {
			expect(preview.outcomes.every((outcome) => !outcome.pass)).toBe(true);
		}
	});

	it('uses the unrounded ratio for outcomes near a threshold', () => {
		const pair = ['767676', 'ffffff'] as const;
		const view = contrastViewFor(0, [...pair], [0, 1])!;
		expect(view.ratio).toBeGreaterThan(4.5);
		expect(view.ratio).toBeLessThan(7);
		expect(view.previews[0].outcomes).toEqual([
			{ level: 'AA', pass: true },
			{ level: 'AAA', pass: true }
		]);
		expect(view.previews[1].outcomes).toEqual([
			{ level: 'AA', pass: true },
			{ level: 'AAA', pass: false }
		]);
		expect(view.previews[2].outcomes).toEqual([{ level: 'AA', pass: true }]);
	});
});

describe('basic contrast check', () => {
	it('passes only when small AA, small AAA, and large AA all pass against the target', () => {
		expect(basicContrastPass('000000', 'ffffff')).toBe(true);
		expect(basicContrastPass('e7eb90', '000000')).toBe(true);
		expect(basicContrastPass('e7eb90', 'ffffff')).toBe(false);
		// Ratio above AA normal/large but below AAA normal.
		expect(basicContrastPass('767676', 'ffffff')).toBe(false);
		// Ratio above AA large and UI but below AA normal.
		expect(basicContrastPass('8d8d8d', 'ffffff')).toBe(false);
	});

	it('ignores the UI criterion and mirrors the shared WCAG threshold checks', () => {
		const pairs = [
			['000000', 'ffffff'],
			['2274a5', '000000'],
			['2274a5', 'ffffff'],
			['595959', 'ffffff'],
			['e7eb90', '632b30']
		] as const;
		for (const [first, second] of pairs) {
			const ratio = contrastRatio(first, second);
			const expected =
				passesWcag(ratio, 'normal', 'AA') &&
				passesWcag(ratio, 'normal', 'AAA') &&
				passesWcag(ratio, 'large', 'AA');
			expect(basicContrastPass(first, second), `${first} on ${second}`).toBe(expected);
		}
	});
});

describe('contrast display formatting', () => {
	it('formats the ratio to two decimals with :1', () => {
		expect(formatContrastRatio(contrastRatio('#e7eb90', '#632b30'))).toBe('8.69:1');
		expect(formatContrastRatio(4.52)).toBe('4.52:1');
		expect(formatContrastRatio(21)).toBe('21.00:1');
	});

	it('formats hue separation with one decimal and degree suffix', () => {
		expect(formatDeltaH(89.1566)).toEqual({ value: '89.2', suffix: '°' });
		expect(formatDeltaH(129.64)).toEqual({ value: '129.6', suffix: '°' });
	});

	it('formats lightness difference to three decimals', () => {
		expect(formatDeltaL(0.654251)).toBe('0.654');
		expect(formatDeltaL(0.383)).toBe('0.383');
		expect(formatDeltaL(0)).toBe('0.000');
	});

	it('formats signed APCA lightness contrast as a muted sign plus magnitude', () => {
		expect(formatLc(79.679)).toEqual({ prefix: '+', value: '79.7' });
		expect(formatLc(-82.077)).toEqual({ prefix: '-', value: '82.1' });
		expect(formatLc(0)).toEqual({ prefix: '', value: '0.0' });
		expect(formatLc(-0.04)).toEqual({ prefix: '', value: '0.0' });
	});
});
