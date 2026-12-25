import { describe, expect, it } from 'vitest';
import {
	addContrastTarget,
	addMidpoint,
	lockAll,
	moveSlot,
	removeAt,
	resizePalette,
	toggleLock,
	unlockAll,
	updateColour
} from '#lib/palette/operations';

const COLOURS = ['1d2b2a', '2f6f6a', '8fd0c0'];
const LOCKED = [true, false, true];

describe('palette size', () => {
	it('clamps to 2–16 and appends unlocked random colours', () => {
		let n = 0;
		const grown = resizePalette(COLOURS, LOCKED, 5, () => `aa000${++n}`);
		expect(grown.colours).toEqual([...COLOURS, 'aa0001', 'aa0002']);
		expect(grown.locked).toEqual([...LOCKED, false, false]);
		const shrunk = resizePalette(COLOURS, LOCKED, 2, () => 'ffffff');
		expect(shrunk.colours).toEqual(['1d2b2a', '2f6f6a']);
		expect(shrunk.locked).toEqual([true, false]);
		const low = resizePalette(COLOURS, LOCKED, 1, () => 'ffffff');
		expect(low.colours).toHaveLength(2);
		const high = resizePalette(COLOURS, LOCKED, 99, () => 'ffffff');
		expect(high.colours).toHaveLength(16);
	});
});

describe('add midpoint', () => {
	it('inserts the Lab midpoint unlocked between adjacent colours', () => {
		const result = addMidpoint(COLOURS, LOCKED, 0);
		expect(result).not.toBeNull();
		expect(result?.colours).toHaveLength(4);
		expect(result?.colours[0]).toBe('1d2b2a');
		expect(result?.colours[2]).toBe('2f6f6a');
		expect(result?.colours[3]).toBe('8fd0c0');
		expect(result?.colours[1]).not.toBe('1d2b2a');
		expect(result?.locked).toEqual([true, false, false, true]);
	});

	it('refuses at the 16-slot cap or at an edge', () => {
		const full = Array.from({ length: 16 }, () => 'abcdef');
		expect(
			addMidpoint(
				full,
				full.map(() => false),
				0
			)
		).toBeNull();
		expect(addMidpoint(COLOURS, LOCKED, 2)).toBeNull();
		expect(addMidpoint(COLOURS, LOCKED, -1)).toBeNull();
	});
});

describe('add contrast target', () => {
	it('inserts pure black or white after the source swatch and returns the pair', () => {
		const black = addContrastTarget(COLOURS, LOCKED, 1, 'black');
		expect(black).not.toBeNull();
		expect(black?.colours).toEqual(['1d2b2a', '2f6f6a', '000000', '8fd0c0']);
		expect(black?.locked).toEqual([true, false, false, true]);
		expect(black?.pair).toEqual([1, 2]);
		expect(black?.changed).toBe(true);

		const white = addContrastTarget(COLOURS, LOCKED, 0, 'white');
		expect(white?.colours).toEqual(['1d2b2a', 'ffffff', '2f6f6a', '8fd0c0']);
		expect(white?.locked).toEqual([true, false, false, true]);
		expect(white?.pair).toEqual([0, 1]);
		expect(COLOURS).toEqual(['1d2b2a', '2f6f6a', '8fd0c0']);
		expect(LOCKED).toEqual([true, false, true]);
	});

	it('inserts to the left of the source when the source is the last swatch', () => {
		const result = addContrastTarget(COLOURS, LOCKED, 2, 'black');
		expect(result?.colours).toEqual(['1d2b2a', '2f6f6a', '000000', '8fd0c0']);
		expect(result?.locked).toEqual([true, false, false, true]);
		expect(result?.pair).toEqual([3, 2]);
	});

	it('refuses at the 16-slot cap or for out-of-range sources', () => {
		const full = Array.from({ length: 16 }, () => 'abcdef');
		expect(
			addContrastTarget(
				full,
				full.map(() => false),
				0,
				'white'
			)
		).toBeNull();
		expect(addContrastTarget(COLOURS, LOCKED, -1, 'black')).toBeNull();
		expect(addContrastTarget(COLOURS, LOCKED, 3, 'white')).toBeNull();
	});
});

describe('remove', () => {
	it('removes colour and lock together', () => {
		const result = removeAt(COLOURS, LOCKED, 1);
		expect(result?.colours).toEqual(['1d2b2a', '8fd0c0']);
		expect(result?.locked).toEqual([true, true]);
	});

	it('blocks below two slots or out of range', () => {
		expect(removeAt(['aabbcc', 'ddeeff'], [false, false], 0)).toBeNull();
		expect(removeAt(COLOURS, LOCKED, 5)).toBeNull();
	});
});

describe('move + lock together', () => {
	it('moves the colour and its lock', () => {
		const result = moveSlot(COLOURS, LOCKED, 0, 2);
		expect(result.colours).toEqual(['2f6f6a', '8fd0c0', '1d2b2a']);
		expect(result.locked).toEqual([false, true, true]);
		const back = moveSlot(COLOURS, LOCKED, 2, 1);
		expect(back.colours).toEqual(['1d2b2a', '8fd0c0', '2f6f6a']);
		expect(back.locked).toEqual([true, true, false]);
	});

	it('ignores no-op and out-of-range moves', () => {
		const noop = moveSlot(COLOURS, LOCKED, 1, 1);
		expect(noop.changed).toBe(false);
		expect(noop.colours).toEqual(COLOURS);
		expect(noop.locked).toEqual(LOCKED);

		const outOfRange = moveSlot(COLOURS, LOCKED, 0, 9);
		expect(outOfRange.changed).toBe(false);
		expect(outOfRange.colours).toEqual(COLOURS);
		expect(outOfRange.locked).toEqual(LOCKED);
	});
});

describe('locks and colour updates', () => {
	it('toggles one lock, locks all, unlocks all', () => {
		const toggled = toggleLock(COLOURS, LOCKED, 1);
		expect(toggled.locked).toEqual([true, true, true]);
		expect(toggleLock(COLOURS, LOCKED, 9).changed).toBe(false);
		expect(lockAll(COLOURS, LOCKED).locked).toEqual([true, true, true]);
		expect(unlockAll(COLOURS, LOCKED).locked).toEqual([false, false, false]);
	});

	it('normalises the edited colour', () => {
		const result = updateColour(COLOURS, LOCKED, 1, '#ABCDEF');
		expect(result.colours[1]).toBe('abcdef');
		expect(result.locked).toEqual(LOCKED);
	});
});
