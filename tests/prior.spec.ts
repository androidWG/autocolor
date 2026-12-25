import { describe, expect, it } from 'vitest';
import { prior } from '#lib/generate/auto/prior';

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
