import { describe, expect, it } from 'vitest';
import { cassette } from './cassette';
import { isHex } from './color';
import { generate, HUE_OFFSETS, METHODS, type Method } from './generator';

const seeded = () => 0.5;
const isPalette = (palette: (string | null)[]) =>
	palette.length > 0 && palette.every((colour) => colour !== null && isHex(colour));

describe('generate', () => {
	it('copies a whole cassette row for an unlocked Auto palette', () => {
		const palette = generate([null, null, null, null, null], {
			method: 'AUTO',
			cassette,
			random: seeded
		});
		expect(isPalette(palette)).toBe(true);
		const row = cassette.find((candidate) => candidate.join() === palette.join());
		expect(row).toBeDefined();
	});

	it('keeps locked colours and does not mutate the input', () => {
		const input = ['#ff0000', null, null];
		const palette = generate(input, { method: 'MONO', random: seeded });
		expect(palette[0]).toBe('ff0000');
		expect(isPalette(palette)).toBe(true);
		expect(input).toEqual(['#ff0000', null, null]);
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

	it('requires a cassette for Auto', () => {
		expect(() => generate([null], { method: 'AUTO' })).toThrow();
	});
});
