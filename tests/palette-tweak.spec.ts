import { describe, expect, it } from 'vitest';
import { isHex } from '#lib/color/color';
import { DEFAULT_TWEAK, tweakColour, type TweakValues } from '#lib/color/tweak';
import { tweakPreviewPalette } from '#lib/palette/tweak';

const neutral = (overrides: Partial<TweakValues>): TweakValues => ({
	...DEFAULT_TWEAK,
	...overrides
});

describe('tweak preview palette', () => {
	it('derives locked and unlocked preview views from committed colours and locks', () => {
		const colours = Object.freeze(['#AbC', '2274a5', 'f36158']);
		const locked = Object.freeze([true, false, true]);
		const tweak = neutral({ hue: 30, saturation: -20, brightness: 10, temperature: 40 });
		const preview = tweakPreviewPalette(colours, locked, tweak);

		expect(preview).toHaveLength(3);
		expect(preview.map((view) => view.originalHex)).toEqual(['aabbcc', '2274a5', 'f36158']);
		expect(preview.map((view) => view.locked)).toEqual([true, false, true]);
		expect(preview[0].previewHex).toBe('aabbcc');
		expect(preview[2].previewHex).toBe('f36158');
		expect(preview[1].previewHex).toBe(tweakColour('2274a5', tweak));
		expect(preview[1].previewHex).not.toBe('2274a5');
		expect(preview.every((view) => isHex(view.previewHex) && view.previewHex.length === 6)).toBe(
			true
		);
		expect(colours).toEqual(['#AbC', '2274a5', 'f36158']);
		expect(locked).toEqual([true, false, true]);
	});

	it('returns new deterministic objects and copies the base at neutral deltas', () => {
		const colours = Object.freeze(['f36158', '2274a5', '808080']);
		const locked = Object.freeze([false, true, false]);
		const first = tweakPreviewPalette(colours, locked, DEFAULT_TWEAK);
		const second = tweakPreviewPalette(colours, locked, DEFAULT_TWEAK);

		expect(first).toEqual(second);
		expect(first).not.toBe(second);
		for (const [index, view] of first.entries()) {
			expect(view).not.toBe(second[index]);
			expect(view.originalHex).toBe(view.previewHex);
			expect(view.originalHex).toBe(colours[index]);
			expect(view.locked).toBe(locked[index]);
		}
	});

	it('treats missing lock flags as unlocked and handles an empty palette', () => {
		const partial = tweakPreviewPalette(['2274a5', 'f36158'], [], neutral({ hue: 45 }));
		expect(partial.map((view) => view.locked)).toEqual([false, false]);
		expect(partial[0].previewHex).toBe(tweakColour('2274a5', neutral({ hue: 45 })));
		expect(tweakPreviewPalette([], [], neutral({ hue: 45 }))).toEqual([]);
	});

	it('propagates invalid hex errors through the shared colour parser', () => {
		expect(() => tweakPreviewPalette(['not-a-colour'], [false], neutral({ hue: 10 }))).toThrow(
			'bad hex:'
		);
		expect(() => tweakPreviewPalette(['not-a-colour'], [true], DEFAULT_TWEAK)).toThrow('bad hex:');
	});
});
