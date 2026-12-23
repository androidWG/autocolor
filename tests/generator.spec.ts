import { describe, expect, it } from 'vitest';
import { isHex } from '#lib/color/color';
import { generate, HUE_OFFSETS, METHODS, type Method } from '#lib/generate/generator';
import { mulberry32 } from '#lib/generate/stats';

const seeded = () => 0.5;
const isPalette = (palette: (string | null)[]) =>
	palette.length > 0 && palette.every((colour) => colour !== null && isHex(colour));

describe('generate', () => {
	it('produces an Auto palette without a cassette', () => {
		const palette = generate([null, null, null, null, null], {
			method: 'AUTO',
			random: mulberry32(1)
		});
		expect(isPalette(palette)).toBe(true);
	});

	it('keeps locked colours and does not mutate the input', () => {
		const input = ['#ff0000', null, null];
		const palette = generate(input, { method: 'MONO', random: seeded });
		expect(palette[0]).toBe('ff0000');
		expect(isPalette(palette)).toBe(true);
		expect(input).toEqual(['#ff0000', null, null]);
	});

	it('preserves Auto locks exactly and fills the rest', () => {
		const input = ['#3366cc', null, null, null, null];
		const palette = generate(input, { method: 'AUTO', random: mulberry32(7) });
		expect(palette[0]).toBe('3366cc');
		expect(isPalette(palette)).toBe(true);
	});

	it('produces a valid palette for every harmony method', () => {
		const wheel = METHODS.filter((method) => method !== 'AUTO');
		for (const method of wheel) {
			const palette = generate([null, null, null, null], { method, random: seeded });
			expect(isPalette(palette), method).toBe(true);
		}
		expect(Object.keys(HUE_OFFSETS)).toHaveLength(5);
	});

	it('throws for an unknown method', () => {
		expect(() => generate([null], { method: 'NOPE' as Method })).toThrow(/unknown method/);
	});
});
