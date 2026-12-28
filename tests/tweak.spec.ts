import { describe, expect, it } from 'vitest';
import { hexToHsv, hexToLab, isHex } from '#lib/color/color';
import {
	DEFAULT_TWEAK,
	TWEAK_LIMITS,
	isNeutralTweak,
	tweakColour,
	tweakPalette,
	type TweakValues
} from '#lib/color/tweak';

const neutral = (overrides: Partial<TweakValues>): TweakValues => ({
	...DEFAULT_TWEAK,
	...overrides
});

describe('tweak limits', () => {
	it('matches the signed Tweak slider ranges, not the picker ranges', () => {
		expect(TWEAK_LIMITS).toEqual({
			hue: { min: -180, max: 180 },
			saturation: { min: -100, max: 100 },
			brightness: { min: -100, max: 100 },
			temperature: { min: -100, max: 100 }
		});
		expect(DEFAULT_TWEAK).toEqual({ hue: 0, saturation: 0, brightness: 0, temperature: 0 });
	});
});

describe('tweak neutrality', () => {
	it('treats all-zero and non-finite deltas as neutral', () => {
		expect(isNeutralTweak(DEFAULT_TWEAK)).toBe(true);
		expect(
			isNeutralTweak({
				hue: Number.NaN,
				saturation: Number.POSITIVE_INFINITY,
				brightness: Number.NEGATIVE_INFINITY,
				temperature: Number.NaN
			})
		).toBe(true);
		expect(isNeutralTweak({ hue: -0, saturation: 0, brightness: 0, temperature: 0 })).toBe(true);
	});

	it('treats any clamped non-zero delta as non-neutral', () => {
		for (const partial of [
			{ hue: 1 },
			{ saturation: -1 },
			{ brightness: 2 },
			{ temperature: -3 },
			{ hue: 540 },
			{ saturation: 999 },
			{ brightness: -999 },
			{ temperature: 0.5 }
		]) {
			expect(isNeutralTweak(neutral(partial))).toBe(false);
		}
	});
});

describe('tweak identity and locks', () => {
	it('returns an exact copy of the base palette at zero delta without mutating input', () => {
		const base = Object.freeze(['f36158', '2274a5', '808080']);
		const locked = Object.freeze([false, true, false]);
		const result = tweakPalette(base, locked, DEFAULT_TWEAK);

		expect(result).toEqual(base);
		expect(result).not.toBe(base);
		expect(base).toEqual(['f36158', '2274a5', '808080']);
		expect(locked).toEqual([false, true, false]);
	});

	it('keeps locked slots exactly as given and transforms only unlocked slots', () => {
		const base = Object.freeze(['#AbC', '2274a5', 'f36158']);
		const locked = Object.freeze([true, false, true]);
		const tweak = neutral({ hue: 30, saturation: -20, brightness: 10, temperature: 40 });
		const first = tweakPalette(base, locked, tweak);
		const second = tweakPalette(base, locked, tweak);

		expect(first[0]).toBe('#AbC');
		expect(first[2]).toBe('f36158');
		expect(first[1]).not.toBe('2274a5');
		expect(first[1]).toMatch(/^[0-9a-f]{6}$/);
		expect(first).toEqual(second);
		expect(first).not.toBe(second);
		expect(first).toEqual(
			base.map((colour, index) => (locked[index] ? colour : tweakColour(colour, tweak)))
		);
		expect(base).toEqual(['#AbC', '2274a5', 'f36158']);
	});

	it('treats missing lock flags as unlocked and returns valid project hex', () => {
		const result = tweakPalette(['2274a5', 'f36158'], [], neutral({ hue: 45 }));
		expect(result).toHaveLength(2);
		expect(result.every((colour) => isHex(colour) && colour === colour.toLowerCase())).toBe(true);
		expect(result.every((colour) => colour.length === 6)).toBe(true);
	});
});

describe('hue transform', () => {
	it('rotates hue in degrees and wraps through the primary colours', () => {
		expect(tweakColour('ff0000', neutral({ hue: 120 }))).toBe('00ff00');
		expect(tweakColour('00ff00', neutral({ hue: -120 }))).toBe('ff0000');
	});

	it('maps both hue boundaries to the same half-turn and leaves neutrals unchanged', () => {
		const positive = tweakColour('ff0000', neutral({ hue: TWEAK_LIMITS.hue.max }));
		const negative = tweakColour('ff0000', neutral({ hue: TWEAK_LIMITS.hue.min }));

		expect(positive).toBe('00ffff');
		expect(negative).toBe(positive);
		expect(tweakColour('808080', neutral({ hue: 90 }))).toBe('808080');
	});

	it('clamps hue deltas to -180..180', () => {
		expect(tweakColour('f36158', neutral({ hue: 540 }))).toBe(
			tweakColour('f36158', neutral({ hue: 180 }))
		);
		expect(tweakColour('f36158', neutral({ hue: -540 }))).toBe(
			tweakColour('f36158', neutral({ hue: -180 }))
		);
	});
});

describe('saturation and brightness transforms', () => {
	const base = '2274a5';

	it('adds saturation percentage points and clamps at 0..100', () => {
		const max = tweakColour(base, neutral({ saturation: TWEAK_LIMITS.saturation.max }));
		const min = tweakColour(base, neutral({ saturation: TWEAK_LIMITS.saturation.min }));

		expect(hexToHsv(max).s).toBeCloseTo(100, 3);
		expect(hexToHsv(min).s).toBeCloseTo(0, 3);
		expect(hexToHsv(min).v).toBeCloseTo(hexToHsv(base).v, 0);
		expect(tweakColour(base, neutral({ saturation: 999 }))).toBe(max);
		expect(tweakColour(base, neutral({ saturation: -999 }))).toBe(min);
	});

	it('maps brightness through HSV value headroom and clamps at 0..100', () => {
		const baseV = hexToHsv(base).v;
		const max = tweakColour(base, neutral({ brightness: TWEAK_LIMITS.brightness.max }));
		const min = tweakColour(base, neutral({ brightness: TWEAK_LIMITS.brightness.min }));
		const brighter = tweakColour(base, neutral({ brightness: 20 }));
		const dimmed = tweakColour(base, neutral({ brightness: -20 }));

		expect(hexToHsv(max).v).toBeCloseTo(100, 3);
		expect(hexToHsv(min).v).toBeCloseTo(0, 3);
		expect(hexToHsv(brighter).v).toBeCloseTo(baseV + (100 - baseV) * 0.2, 0);
		expect(hexToHsv(dimmed).v).toBeCloseTo(baseV * 0.8, 0);
		expect(hexToHsv(brighter).s).toBeCloseTo(hexToHsv(base).s, 0);
		expect(hexToHsv(dimmed).s).toBeCloseTo(hexToHsv(base).s, 0);
		expect(tweakColour('808080', neutral({ brightness: 100 }))).toBe('ffffff');
		expect(tweakColour('808080', neutral({ brightness: -100 }))).toBe('000000');
		expect(tweakColour(base, neutral({ brightness: 999 }))).toBe(max);
		expect(tweakColour(base, neutral({ brightness: -999 }))).toBe(min);
	});

	it('keeps a bright colour changing across positive brightness deltas and reaches value 100 only at +100', () => {
		const bright = 'cc6666';
		const baseHsv = hexToHsv(bright);
		expect(baseHsv.v).toBeCloseTo(80, 0);

		const positive = [20, 50, 100].map((brightness) =>
			tweakColour(bright, neutral({ brightness }))
		);
		const values = positive.map((hex) => hexToHsv(hex).v);
		expect(values[0]).toBeCloseTo(80 + (100 - 80) * 0.2, 0);
		expect(values[1]).toBeCloseTo(80 + (100 - 80) * 0.5, 0);
		expect(values[2]).toBeCloseTo(100, 3);
		expect(values[0]).toBeLessThan(values[1]);
		expect(values[1]).toBeLessThan(values[2]);
		expect(new Set(positive).size).toBe(3);
		expect(hexToHsv(positive[2]).s).toBeCloseTo(baseHsv.s, 0);
		expect(positive[2]).not.toBe('ffffff');

		const dimmed = tweakColour(bright, neutral({ brightness: -20 }));
		expect(hexToHsv(dimmed).v).toBeCloseTo(80 * 0.8, 0);
		expect(tweakColour(bright, neutral({ brightness: -100 }))).toBe('000000');
	});
});

describe('temperature transform', () => {
	// Convention: positive temperature shifts CIE L*a*b* b* positively (warmer,
	// toward yellow) and negative shifts it negatively (cooler, toward blue).
	it('warms for positive deltas and cools for negative deltas', () => {
		const base = '808080';
		const baseB = hexToLab(base)[2];
		const warm = tweakColour(base, neutral({ temperature: 100 }));
		const halfWarm = tweakColour(base, neutral({ temperature: 50 }));
		const cool = tweakColour(base, neutral({ temperature: -50 }));
		const fullCool = tweakColour(base, neutral({ temperature: -100 }));

		expect(warm).not.toBe(base);
		expect(hexToLab(warm)[2]).toBeGreaterThan(hexToLab(halfWarm)[2]);
		expect(hexToLab(halfWarm)[2]).toBeGreaterThan(baseB);
		expect(hexToLab(cool)[2]).toBeLessThan(baseB);
		expect(hexToLab(fullCool)[2]).toBeLessThan(hexToLab(cool)[2]);
		expect(warm).not.toBe(fullCool);
		expect(tweakColour(base, neutral({ temperature: 999 }))).toBe(warm);
		expect(tweakColour(base, neutral({ temperature: -999 }))).toBe(fullCool);
	});
});

describe('round-trip, clamping, and non-finite edges', () => {
	it('round-trips the hue primary rotation and resets to the base palette', () => {
		const base = ['ff0000', '00ff00', '808080'];
		const shifted = tweakPalette(base, [false, false, false], neutral({ hue: 120 }));
		const restored = tweakPalette(shifted, [false, false, false], neutral({ hue: -120 }));

		expect(shifted).toEqual(['00ff00', '0000ff', '808080']);
		expect(restored).toEqual(base);
		expect(tweakPalette(base, [false, false, false], DEFAULT_TWEAK)).toEqual(base);
	});

	it('treats non-finite deltas as neutral zero', () => {
		const base = Object.freeze(['f36158', '2274a5']);
		const locked = Object.freeze([false, true]);
		const result = tweakPalette(base, locked, {
			hue: Number.NaN,
			saturation: Number.POSITIVE_INFINITY,
			brightness: Number.NEGATIVE_INFINITY,
			temperature: Number.NaN
		});

		expect(result).toEqual(base);
		expect(result).not.toBe(base);
	});

	it('rejects invalid hex inputs through the shared colour parser', () => {
		expect(() => tweakColour('not-a-colour', neutral({ hue: 10 }))).toThrow('bad hex:');
	});
});
