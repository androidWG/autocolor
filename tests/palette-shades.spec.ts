import { describe, expect, it } from 'vitest';
import { normaliseShadeAnchors, selectShadeColour } from '#lib/palette/shades';

describe('normaliseShadeAnchors', () => {
	it('keeps valid anchors aligned to colours and clears stale or malformed entries', () => {
		const colours = ['2684ba', 'e7eb90', '2274a5'];
		const anchors = ['#2274A5', '2274a5', 'not-a-colour'];
		expect(normaliseShadeAnchors(colours, anchors)).toEqual(['2274a5', null, null]);
		expect(normaliseShadeAnchors(['2274a5'], ['#2274A5'])).toEqual(['2274a5']);
	});

	it('truncates trailing anchors and pads missing entries with null', () => {
		expect(normaliseShadeAnchors(['2274a5', '2684ba'], ['2274a5', '2274a5', '2274a5'])).toEqual([
			'2274a5',
			'2274a5'
		]);
		expect(normaliseShadeAnchors(['2274a5', 'e7eb90'], ['2274a5'])).toEqual(['2274a5', null]);
		expect(normaliseShadeAnchors(['2274a5', 'e7eb90'], [])).toEqual([null, null]);
	});

	it('treats non-array and invalid anchor values as null', () => {
		const colours = ['2274a5', 'e7eb90', 'ffffff'];
		for (const anchors of [undefined, null, 'corrupt', 12, {}] as unknown[]) {
			expect(normaliseShadeAnchors(colours, anchors as readonly (string | null)[])).toEqual([
				null,
				null,
				null
			]);
		}
		const mixed = ['2274a5', 42, null, '', '#abc', { hex: '2274a5' }] as unknown[];
		expect(
			normaliseShadeAnchors(
				['2274a5', 'e7eb90', 'ffffff', '2274a5', 'aabbcc', '2684ba'],
				mixed as readonly (string | null)[]
			)
		).toEqual(['2274a5', null, null, null, 'aabbcc', null]);
	});

	it('clears anchors when the colour is not a row of the anchor ramp', () => {
		expect(normaliseShadeAnchors(['e7eb90', '2684ba'], ['2274a5', null])).toEqual([null, null]);
	});

	it('does not mutate inputs and returns new arrays', () => {
		const colours = Object.freeze(['2684ba', 'e7eb90']);
		const anchors = Object.freeze(['#2274A5', '2274a5']);
		const result = normaliseShadeAnchors(colours, anchors);
		expect(result).toEqual(['2274a5', null]);
		expect(result).not.toBe(anchors);
		expect(colours).toEqual(['2684ba', 'e7eb90']);
		expect(anchors).toEqual(['#2274A5', '2274a5']);
	});
});

describe('shade anchor lifecycle alignment', () => {
	it('preserves an anchor when undo restores a prior shade in the same ramp', () => {
		const currentAnchors = ['2274a5', null];
		const restoredColours = ['2684ba', 'e7eb90'];
		expect(normaliseShadeAnchors(restoredColours, currentAnchors)).toEqual(['2274a5', null]);
	});

	it('clears stale anchors after manual edits, generation or a stale restore', () => {
		expect(normaliseShadeAnchors(['e7eb90', '2274a5'], ['2274a5', '2274a5'])).toEqual([
			null,
			'2274a5'
		]);
		expect(normaliseShadeAnchors(['e7eb90'], [null])).toEqual([null]);
	});

	it('truncates or pads positional anchors when undo changes palette length', () => {
		expect(normaliseShadeAnchors(['2684ba', 'e7eb90'], ['2274a5', 'e7eb90', '2274a5'])).toEqual([
			'2274a5',
			'e7eb90'
		]);
		expect(normaliseShadeAnchors(['2684ba', 'e7eb90', 'ffffff', '000000'], ['2274a5'])).toEqual([
			'2274a5',
			null,
			null,
			null
		]);
	});
});

describe('selectShadeColour', () => {
	it('stores the prior base as the anchor on the first shade selection', () => {
		const colours = Object.freeze(['2274a5', 'e7eb90']);
		const anchors = Object.freeze([null, null]);
		const result = selectShadeColour(colours, anchors, 0, '#2684BA');
		expect(result).toEqual({
			colours: ['2684ba', 'e7eb90'],
			shadeAnchors: ['2274a5', null],
			changed: true
		});
		expect(result?.colours).not.toBe(colours);
		expect(result?.shadeAnchors).not.toBe(anchors);
		expect(colours).toEqual(['2274a5', 'e7eb90']);
		expect(anchors).toEqual([null, null]);
	});

	it('keeps an existing anchor across further selections in the same ladder', () => {
		const result = selectShadeColour(['2684ba', 'e7eb90'], ['2274a5', null], 0, '1f6c98');
		expect(result).toEqual({
			colours: ['1f6c98', 'e7eb90'],
			shadeAnchors: ['2274a5', null],
			changed: true
		});
	});

	it('falls back to the current colour when an existing anchor is stale', () => {
		const result = selectShadeColour(['2684ba'], ['e7eb90'], 0, '#2378a9');
		expect(result).toEqual({
			colours: ['2378a9'],
			shadeAnchors: ['2684ba'],
			changed: true
		});
	});

	it('returns null for base-row no-ops, invalid indices and invalid shades', () => {
		expect(selectShadeColour(['2274a5', 'e7eb90'], [null, null], 0, '#2274A5')).toBeNull();
		expect(selectShadeColour(['2274a5', 'e7eb90'], [null, null], 0, '2274a5')).toBeNull();
		for (const index of [-1, 2, 1.5, Number.NaN]) {
			expect(selectShadeColour(['2274a5', 'e7eb90'], [null, null], index, '2684ba')).toBeNull();
		}
		for (const shade of ['nope', '', '#12', 'zzzzzz']) {
			expect(selectShadeColour(['2274a5', 'e7eb90'], [null, null], 0, shade)).toBeNull();
		}
	});

	it('pads, truncates and validates anchors in the returned palette', () => {
		const padded = selectShadeColour(['2684ba', 'e7eb90'], [], 0, '2378a9');
		expect(padded).toEqual({
			colours: ['2378a9', 'e7eb90'],
			shadeAnchors: ['2684ba', null],
			changed: true
		});
		const truncated = selectShadeColour(['2684ba'], ['2274a5', 'e7eb90'], 0, '2378a9');
		expect(truncated).toEqual({
			colours: ['2378a9'],
			shadeAnchors: ['2274a5'],
			changed: true
		});
		const malformed = selectShadeColour(
			['2684ba', 'e7eb90'],
			['#2274A5', 'not-a-colour'],
			0,
			'2378a9'
		);
		expect(malformed).toEqual({
			colours: ['2378a9', 'e7eb90'],
			shadeAnchors: ['2274a5', null],
			changed: true
		});
	});

	it('is deterministic and leaves unrelated slots untouched', () => {
		const first = selectShadeColour(['2274a5', 'e7eb90'], [null, 'e7eb90'], 0, '2378a9');
		const second = selectShadeColour(['2274a5', 'e7eb90'], [null, 'e7eb90'], 0, '2378a9');
		expect(first).toEqual(second);
		expect(first?.colours[1]).toBe('e7eb90');
		expect(first?.shadeAnchors[1]).toBe('e7eb90');
	});
});
