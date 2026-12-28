import { describe, expect, it } from 'vitest';
import { hexToHsl, hexToLab, isHex } from '#lib/color/color';
import {
	SHADE_COUNT,
	SHADE_LIGHTNESS_STEP,
	formatShadeDelta,
	formatShadeDeltaLabel,
	shadeAnchorFor,
	shadeLadder,
	shadeRamp
} from '#lib/color/shades';

const FIGMA_RAMP = [
	'ffffff',
	'eef7fc',
	'ddeef8',
	'cce6f5',
	'bbddf1',
	'aad5ee',
	'99cdea',
	'88c4e7',
	'78bce3',
	'67b3e0',
	'56abdc',
	'45a3d9',
	'349ad5',
	'2a90cb',
	'2684ba',
	'2274a5',
	'1f6c98',
	'1c6087',
	'185477',
	'154866',
	'113c55',
	'0e3044',
	'0a2433',
	'071822',
	'030c11'
];

describe('shade constants', () => {
	it('uses the audited 25-row ladder stepping lightness by 4 points', () => {
		expect(SHADE_COUNT).toBe(25);
		expect(SHADE_LIGHTNESS_STEP).toBe(4);
	});
});

describe('shadeRamp', () => {
	it('reproduces the exact 25-colour Figma fixture for the sample anchor', () => {
		const ramp = shadeRamp('#2274A5');
		expect(ramp).toEqual(FIGMA_RAMP);
		expect(ramp).toHaveLength(SHADE_COUNT);
		expect(ramp.every((hex) => isHex(hex) && hex === hex.toLowerCase())).toBe(true);
	});

	it('places the exact normalised anchor in its nearest grid row and keeps rows unique', () => {
		const ramp = shadeRamp('#abc');
		expect(ramp).toHaveLength(SHADE_COUNT);
		expect(ramp.filter((hex) => hex === 'aabbcc')).toEqual(['aabbcc']);
		expect(new Set(ramp).size).toBe(SHADE_COUNT);
		for (const hex of ramp) expect(hex).not.toMatch(/^#/);
	});

	it('replaces the top row for a white anchor and the bottom row for a black anchor', () => {
		const white = shadeRamp('#ffffff');
		expect(white[0]).toBe('ffffff');
		expect(white.filter((hex) => hex === 'ffffff')).toHaveLength(1);
		expect(new Set(white).size).toBe(SHADE_COUNT);

		const black = shadeRamp('#000000');
		expect(black.at(-1)).toBe('000000');
		expect(black.filter((hex) => hex === '000000')).toHaveLength(1);
		expect(black[0]).toBe('ffffff');
		expect(new Set(black).size).toBe(SHADE_COUNT);
	});

	it('generates neutral columns for grayscale anchors', () => {
		const ramp = shadeRamp('808080');
		expect(ramp).toHaveLength(SHADE_COUNT);
		expect(ramp).toContain('808080');
		expect(new Set(ramp).size).toBe(SHADE_COUNT);
		for (const hex of ramp) {
			expect(hex.slice(0, 2)).toBe(hex.slice(2, 4));
			expect(hex.slice(2, 4)).toBe(hex.slice(4, 6));
			expect(hexToHsl(hex).s).toBeCloseTo(0, 6);
		}
	});

	it('picks the lighter level when lightness sits exactly between grid levels', () => {
		// rgb(51, 0, 0) has HSL lightness exactly 10%, the midpoint of 8 and 12.
		const anchor = '330000';
		expect(hexToHsl(anchor).l).toBeCloseTo(10, 6);
		const ramp = shadeRamp(anchor);
		expect(ramp[22]).toBe(anchor);
		expect(ramp[23]).not.toBe(anchor);
	});

	it('handles low-chroma and hue-wrapping boundary anchors deterministically', () => {
		for (const anchor of ['ff0001', '00ffff', 'fefefe', '010101', '010203']) {
			const first = shadeRamp(anchor);
			const second = shadeRamp(anchor);
			expect(first).toEqual(second);
			expect(first).toHaveLength(SHADE_COUNT);
			expect(first.every((hex) => isHex(hex))).toBe(true);
			expect(first.filter((hex) => hex === anchor)).toEqual([anchor]);
			expect(new Set(first).size).toBe(SHADE_COUNT);
		}
	});

	it('orders rows from lightest to darkest', () => {
		const ramp = shadeRamp('2274a5');
		const lightness = ramp.map((hex) => hexToHsl(hex).l);
		for (let index = 1; index < lightness.length; index += 1) {
			expect(lightness[index]).toBeLessThan(lightness[index - 1]);
		}
	});

	it('throws for invalid anchors', () => {
		expect(() => shadeRamp('not-a-colour')).toThrow('bad hex:');
		expect(() => shadeRamp('')).toThrow('bad hex:');
	});
});

describe('shadeAnchorFor', () => {
	it('keeps a valid anchor when the current colour is a row of its ramp', () => {
		expect(shadeAnchorFor('#2684BA', '#2274A5')).toBe('2274a5');
		expect(shadeAnchorFor('2274a5', '2274a5')).toBe('2274a5');
	});

	it('falls back to the normalised current colour for missing, invalid or stale anchors', () => {
		expect(shadeAnchorFor('#E7EB90', '2274a5')).toBe('e7eb90');
		expect(shadeAnchorFor('#ABC', null)).toBe('aabbcc');
		expect(shadeAnchorFor('2684ba', undefined)).toBe('2684ba');
		expect(shadeAnchorFor('2684ba', 'not-a-colour')).toBe('2684ba');
	});

	it('throws for an invalid current colour', () => {
		expect(() => shadeAnchorFor('nope', '2274a5')).toThrow('bad hex:');
	});
});

describe('shadeLadder', () => {
	it('marks the selected base row and computes deltas relative to it', () => {
		const ladder = shadeLadder('2274a5', null);
		expect(ladder.anchorHex).toBe('2274a5');
		expect(ladder.selectedHex).toBe('2274a5');
		expect(ladder.rows.map((row) => row.hex)).toEqual(FIGMA_RAMP);
		expect(ladder.rows.filter((row) => row.selected)).toHaveLength(1);
		const selectedIndex = ladder.rows.findIndex((row) => row.selected);
		expect(selectedIndex).toBe(15);
		expect(ladder.rows[selectedIndex].hex).toBe('2274a5');
		expect(ladder.rows[selectedIndex].deltaL).toBe(0);

		const lighter = ladder.rows.find((row) => row.hex === '2684ba')!;
		const darker = ladder.rows.find((row) => row.hex === '1f6c98')!;
		expect(formatShadeDelta(lighter.deltaL)).toBe('+0.060');
		expect(formatShadeDelta(darker.deltaL)).toBe('-0.032');
	});

	it('keeps the stored anchor but computes delta from a pre-shifted selected shade', () => {
		const ladder = shadeLadder('#2684BA', '#2274A5');
		expect(ladder.anchorHex).toBe('2274a5');
		expect(ladder.selectedHex).toBe('2684ba');
		expect(ladder.rows.map((row) => row.hex)).toEqual(FIGMA_RAMP);
		expect(ladder.rows.filter((row) => row.selected)).toHaveLength(1);
		const selectedIndex = ladder.rows.findIndex((row) => row.selected);
		expect(selectedIndex).toBe(14);
		expect(ladder.rows[selectedIndex].hex).toBe('2684ba');
		expect(ladder.rows[selectedIndex].deltaL).toBe(0);

		const priorBase = ladder.rows.find((row) => row.hex === '2274a5')!;
		expect(formatShadeDelta(priorBase.deltaL)).toBe('-0.060');
		const selectedLab = hexToLab('2684ba')[0];
		expect(ladder.rows[0].deltaL).toBeCloseTo((hexToLab('ffffff')[0] - selectedLab) / 100, 12);
	});

	it('starts a fresh ramp around the current colour when there is no usable anchor', () => {
		for (const anchor of [null, undefined, 'not-a-colour']) {
			const ladder = shadeLadder('#E7EB90', anchor);
			expect(ladder.anchorHex).toBe('e7eb90');
			expect(ladder.selectedHex).toBe('e7eb90');
			expect(ladder.rows).toHaveLength(SHADE_COUNT);
			expect(ladder.rows.map((row) => row.hex)).toEqual(shadeRamp('e7eb90'));
			expect(ladder.rows.filter((row) => row.selected)).toHaveLength(1);
			expect(ladder.rows.find((row) => row.selected)?.hex).toBe('e7eb90');
		}
	});

	it('returns deterministic, finite results', () => {
		const first = shadeLadder('2274a5', '2274a5');
		const second = shadeLadder('2274a5', '2274a5');
		expect(first).toEqual(second);
		expect(first).not.toBe(second);
		expect(first.rows.every((row) => Number.isFinite(row.deltaL))).toBe(true);
		expect(first.rows.every((row) => isHex(row.hex))).toBe(true);
	});
});

describe('formatShadeDelta', () => {
	it('formats signed three-decimal deltas relative to a selected base', () => {
		expect(formatShadeDelta(0)).toBe('0.000');
		expect(formatShadeDelta(-0)).toBe('0.000');
		expect(formatShadeDelta(0.0597789)).toBe('+0.060');
		expect(formatShadeDelta(-0.031878)).toBe('-0.032');
		expect(formatShadeDelta(1.2)).toBe('+1.200');
		expect(formatShadeDelta(-1)).toBe('-1.000');
		expect(formatShadeDelta(0.1234)).toBe('+0.123');
		expect(formatShadeDelta(-0.1234)).toBe('-0.123');
	});

	it('renders rounded zero and non-finite values without a sign', () => {
		for (const value of [0.0001, -0.0001, Number.NaN, Number.POSITIVE_INFINITY, -Infinity]) {
			expect(formatShadeDelta(value)).toBe('0.000');
		}
	});
});

describe('formatShadeDeltaLabel', () => {
	it('prefixes the visible delta with ΔL while keeping the numeric formatting', () => {
		expect(formatShadeDeltaLabel(0)).toBe('ΔL 0.000');
		expect(formatShadeDeltaLabel(-0)).toBe('ΔL 0.000');
		expect(formatShadeDeltaLabel(0.0597789)).toBe('ΔL +0.060');
		expect(formatShadeDeltaLabel(-0.031878)).toBe('ΔL -0.032');
		expect(formatShadeDeltaLabel(1.2)).toBe('ΔL +1.200');
		expect(formatShadeDeltaLabel(-1)).toBe('ΔL -1.000');
	});

	it('renders rounded zero and non-finite labels without a sign', () => {
		for (const value of [0.0001, -0.0001, Number.NaN, Number.POSITIVE_INFINITY, -Infinity]) {
			expect(formatShadeDeltaLabel(value)).toBe('ΔL 0.000');
		}
	});
});
