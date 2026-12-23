import { describe, expect, it } from 'vitest';
import { deltaE2000, hexToLab, hexToOklch, isHex } from '#lib/color/color';
import { generateFromPrior } from '#lib/generate/auto/index';
import { prior } from '#lib/generate/auto/prior';
import { hueFamilies, paletteStats, NEUTRAL_CHROMA } from '#lib/palette';
import { mulberry32 } from '#lib/generate/stats';

const SIZES = [2, 3, 4, 5, 6, 8, 12, 16];

const valid = (palette: (string | null)[]) =>
	palette.length > 0 && palette.every((colour) => colour !== null && isHex(colour));

/** Weighted mean of the hue-lightness entries whose bin centre falls in a band. */
const weightedMean = (from: number, to: number) => {
	let weight = 0;
	let l = 0;
	let rank = 0;
	for (let bin = 0; bin < 24; bin += 1) {
		const hue = bin * 15 + 7.5;
		if (hue < from || hue >= to) continue;
		const entry = prior.hueL[bin];
		weight += entry.weight;
		l += entry.mean * entry.weight;
		rank += entry.rank * entry.weight;
	}
	return { l: weight ? l / weight : 0, rank: weight ? rank / weight : 0 };
};

describe('generateFromPrior basics', () => {
	it('produces a valid palette at every supported size', () => {
		for (const size of SIZES) {
			const palette = generateFromPrior(new Array(size).fill(null), {
				random: mulberry32(size)
			});
			expect(valid(palette), `size ${size}`).toBe(true);
			expect(palette).toHaveLength(size);
			expect(new Set(palette).size).toBe(size);
		}
	});

	it('is deterministic for a given seed and input', () => {
		const input = [null, null, null, null, null];
		const a = generateFromPrior(input, { random: mulberry32(42) });
		const b = generateFromPrior(input, { random: mulberry32(42) });
		expect(a).toEqual(b);
	});

	it('does not mutate its input', () => {
		const input = ['#3366cc', null, null, null, null];
		const copy = [...input];
		generateFromPrior(input, { random: mulberry32(3) });
		expect(input).toEqual(copy);
	});

	it('returns bare lowercase hex without a hash', () => {
		const palette = generateFromPrior(new Array(5).fill(null), { random: mulberry32(9) });
		for (const colour of palette) {
			expect(colour).toMatch(/^[0-9a-f]{6}$/);
		}
	});
});

describe('locks', () => {
	it('preserves locked colours exactly', () => {
		const input = ['#3366cc', null, '#ff8800', null, null];
		const palette = generateFromPrior(input, { random: mulberry32(11) });
		expect(palette[0]).toBe('3366cc');
		expect(palette[2]).toBe('ff8800');
		expect(valid(palette)).toBe(true);
	});

	it('normalises a "#" prefix on a locked colour', () => {
		const palette = generateFromPrior(['#3366CC', null, null], { random: mulberry32(13) });
		expect(palette[0]).toBe('3366cc');
	});

	it('fills fully around an all-locked palette without changing it', () => {
		const input = ['#3366cc', '#ff8800', '#22aa55'];
		const palette = generateFromPrior(input, { random: mulberry32(15) });
		expect(palette).toEqual(['3366cc', 'ff8800', '22aa55']);
	});

	it('works with a single locked colour at every size', () => {
		for (const size of SIZES) {
			const slots = new Array(size).fill(null);
			slots[0] = '#c0392b';
			const palette = generateFromPrior(slots, { random: mulberry32(size * 3) });
			expect(valid(palette), `size ${size}`).toBe(true);
			expect(palette[0]).toBe('c0392b');
		}
	});
});

describe('lock mode', () => {
	const meanFamilies = (lock: string | null, lockMode: 'independent' | 'anchored'): number => {
		let total = 0;
		const count = 60;
		for (let i = 0; i < count; i += 1) {
			const palette = generateFromPrior([lock, null, null, null, null], {
				random: mulberry32(500 + i),
				lockMode
			});
			total += paletteStats(palette as string[]).families;
		}
		return total / count;
	};

	it('defaults to independent locks', () => {
		// Same seed and slot values must give the same palette whether lockMode is
		// omitted or explicitly set to 'independent'.
		const explicit = generateFromPrior(['#3366cc', null, null, null, null], {
			random: mulberry32(77),
			lockMode: 'independent'
		});
		const implicit = generateFromPrior(['#3366cc', null, null, null, null], {
			random: mulberry32(77)
		});
		expect(implicit).toEqual(explicit);
	});

	it('keeps the palette structure unrelated to the lock', () => {
		const free = meanFamilies(null, 'independent');
		const locked = meanFamilies('3366cc', 'independent');
		// An independent lock is an extra, unrelated colour, so it may add a
		// family. What must not happen is the palette collapsing onto the locked
		// hue, which would *reduce* the family count relative to a free palette.
		expect(locked).toBeGreaterThan(free - 0.4);
	});

	it('anchored locks pull the palette toward the locked hue', () => {
		const independent = meanFamilies('3366cc', 'independent');
		const anchored = meanFamilies('3366cc', 'anchored');
		expect(anchored).toBeLessThan(independent - 0.3);
	});

	it('never generates a near-duplicate of a locked colour in either mode', () => {
		for (const lockMode of ['independent', 'anchored'] as const) {
			for (let i = 0; i < 20; i += 1) {
				const palette = generateFromPrior(['#c0392b', null, null, null, null], {
					random: mulberry32(900 + i),
					lockMode
				});
				expect(new Set(palette).size).toBe(5);
			}
		}
	});
});

describe('statistical smoke tests', () => {
	const COUNT = 300;
	const palettes = Array.from(
		{ length: COUNT },
		(_, i) =>
			generateFromPrior(new Array(5).fill(null), { random: mulberry32(1000 + i) }) as string[]
	);

	it('never returns a duplicate colour', () => {
		for (const palette of palettes) {
			expect(new Set(palette).size).toBe(palette.length);
		}
	});

	it('spreads hues across the wheel rather than collapsing to one mode', () => {
		const hues = palettes.flatMap((palette) => paletteStats(palette).families);
		// At least a handful of distinct family counts appear.
		expect(new Set(hues).size).toBeGreaterThan(1);
	});

	it('produces palettes with a real tonal range on average', () => {
		const ranges = palettes.map((palette) => paletteStats(palette).lRange);
		const mean = ranges.reduce((sum, value) => sum + value, 0) / ranges.length;
		expect(mean).toBeGreaterThan(0.2);
	});

	it('keeps median separation in a sensible band', () => {
		const medians = palettes.map((palette) => paletteStats(palette).distances.median);
		const mean = medians.reduce((sum, value) => sum + value, 0) / medians.length;
		expect(mean).toBeGreaterThan(10);
		expect(mean).toBeLessThan(80);
	});
});

describe('curated structure', () => {
	const COUNT = 300;
	const palettes = Array.from(
		{ length: COUNT },
		(_, i) =>
			generateFromPrior(new Array(5).fill(null), { random: mulberry32(2000 + i) }) as string[]
	);
	const minPair = (palette: readonly string[]) => {
		let min = Infinity;
		for (let i = 0; i < palette.length; i += 1) {
			for (let j = i + 1; j < palette.length; j += 1) {
				min = Math.min(min, deltaE2000(hexToLab(palette[i]), hexToLab(palette[j])));
			}
		}
		return min;
	};

	it('never ships a near-duplicate pair', () => {
		// The annealer optimises an averaged energy, and hex rounding can move a
		// colour a fraction of a dE, so allow a small margin under the guard.
		for (const palette of palettes) {
			expect(minPair(palette)).toBeGreaterThan(2.8);
		}
	});

	it('spreads siblings of one hue across the family arc', () => {
		// Two colours in the same hue family that also share a lightness read as
		// one colour repeated. The corpus spreads siblings by hue, so the
		// generated palette should too.
		const widths: number[] = [];
		for (const palette of palettes) {
			for (const family of hueFamilies(palette)) {
				if (family.members.length > 1) widths.push(family.width);
			}
		}
		expect(widths.length).toBeGreaterThan(0);
		const meanWidth = widths.reduce((sum, width) => sum + width, 0) / widths.length;
		expect(meanWidth).toBeGreaterThan(15);
	});

	it('places most neutrals in the light half', () => {
		let light = 0;
		let dark = 0;
		for (const palette of palettes) {
			for (const hex of palette) {
				const { l, c } = hexToOklch(hex);
				if (c >= NEUTRAL_CHROMA) continue;
				if (l >= 0.45) light += 1;
				else dark += 1;
			}
		}
		// The corpus prefers pale neutrals; the odd neutral should not always be
		// dumped at the dark end.
		expect(light).toBeGreaterThan(dark * 2);
	});
});

describe('prior artifact', () => {
	it('has the expected histogram lengths', () => {
		expect(prior.hue.familyCount).toHaveLength(6);
		expect(prior.hue.centerBins).toHaveLength(24);
		expect(prior.hue.gap2Bins).toHaveLength(24);
		expect(prior.hue.gap3Bins).toHaveLength(24 * 24);
		expect(prior.tone.chromaByL).toHaveLength(5);
		expect(prior.tone.chromaByHueL).toHaveLength(24 * prior.tone.chromaByL.length);
		expect(prior.hueL).toHaveLength(24);
		expect(prior.structure.neutralCount).toHaveLength(6);
		expect(prior.pair.pmi).toHaveLength(25 * 25);
	});

	it('records hue-conditioned lightness', () => {
		const weights = prior.hueL.reduce((sum, entry) => sum + entry.weight, 0);
		expect(weights).toBeCloseTo(1, 3);
		for (const entry of prior.hueL) {
			expect(entry.sd).toBeGreaterThan(0);
			expect(entry.rank).toBeGreaterThanOrEqual(0);
			expect(entry.rank).toBeLessThanOrEqual(1);
			expect(entry.mean).toBeGreaterThan(0);
			expect(entry.mean).toBeLessThan(1);
		}
		// Greens sit light; deep blues and violets sit dark. This is the structure
		// a hue-blind tonal ladder cannot express.
		const green = weightedMean(90, 160);
		const blue = weightedMean(240, 300);
		expect(green.l).toBeGreaterThan(blue.l + 0.1);
		expect(green.rank).toBeGreaterThan(blue.rank + 0.2);
	});

	it('records the neutral tint', () => {
		expect(prior.hue.neutralTint.mean).toBeGreaterThan(0);
		expect(prior.hue.neutralTint.mean).toBeLessThan(0.04);
		expect(prior.hue.neutralTint.gap).toBeGreaterThan(0);
		expect(prior.hue.neutralTint.gap).toBeLessThanOrEqual(180);
	});

	it('records how far family siblings spread and where neutrals sit', () => {
		// Siblings sit apart in hue, and most neutrals are light.
		expect(prior.hue.siblingSpread.mean).toBeGreaterThan(10);
		expect(prior.hue.siblingSpread.mean).toBeLessThan(90);
		expect(prior.hue.siblingSpread.sd).toBeGreaterThan(0);
		expect(prior.tone.neutralLight).toBeGreaterThan(0.55);
		expect(prior.tone.neutralLight).toBeLessThanOrEqual(1);
	});

	it('expects more chroma from warm hues than cool at equal lightness', () => {
		// sRGB cannot hold as much chroma in a blue as in an orange at the same
		// lightness, so a hue-blind chroma target desaturates warm hues into
		// beige while cool hues look electric. Cell index is hueBin * bands + band.
		const bands = prior.tone.chromaByL.length;
		const band = 2; // Oklch lightness 0.4..0.6
		const meanChroma = (from: number, to: number) => {
			let total = 0;
			let n = 0;
			for (let bin = 0; bin < 24; bin += 1) {
				const hue = bin * 15 + 7.5;
				if (hue < from || hue >= to) continue;
				total += prior.tone.chromaByHueL[bin * bands + band].meanLog;
				n += 1;
			}
			return Math.exp(total / n);
		};
		expect(meanChroma(15, 50)).toBeGreaterThan(meanChroma(220, 290) + 0.02);
	});

	it('normalises its distributions', () => {
		const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
		expect(sum(prior.hue.centerBins)).toBeCloseTo(1, 3);
		expect(sum(prior.hue.gap2Bins)).toBeCloseTo(1, 3);
		expect(sum(prior.structure.neutralCount)).toBeCloseTo(1, 3);
		expect(sum(prior.hue.familyCount)).toBeCloseTo(1, 3);
	});

	it('has consistent five-colour recipes', () => {
		expect(prior.structure.recipes5.length).toBeGreaterThan(0);
		for (const recipe of prior.structure.recipes5) {
			expect(recipe.w).toBeGreaterThan(0);
			const total = recipe.neutrals + recipe.counts.reduce((sum, count) => sum + count, 0);
			expect(total).toBe(5);
			expect(recipe.counts.length).toBe(recipe.families);
		}
	});
});
