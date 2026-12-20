/*
 * Palette-level measurements shared by the generator, the prior trainer, the
 * evaluation harness and the tests.
 *
 * A "palette" is a list of hex colours. The helpers here describe its
 * structure in Oklch terms: how many hue families it uses, how many neutrals
 * it contains, its tonal range, and its pairwise separation.
 */

import { deltaE2000, hexToLab, oklabToOklch, rgbToOklab, hexToRgb } from '../color';
import type { Oklch } from '../color';
import { hueDistance, meanSd, quantile } from '../stats';

/** Oklch chroma below which a colour reads as bare grey. */
export const NEUTRAL_CHROMA = 0.04;

/** Two hues belong to the same family when they are within this many degrees. */
export const HUE_FAMILY_GAP = 35;

export interface Family {
	/** Mean hue of the cluster, in degrees. */
	center: number;
	/** Indices of the colours in this family, in palette order. */
	members: number[];
	/** Smallest circular span that contains the members, in degrees. */
	width: number;
}

export function oklchOf(hex: string): Oklch {
	return oklabToOklch(rgbToOklab(hexToRgb(hex)));
}

export function isNeutral(hex: string, threshold = NEUTRAL_CHROMA): boolean {
	return oklchOf(hex).c < threshold;
}

export function lightnessOf(hex: string): number {
	return oklchOf(hex).l;
}

export function chromaOf(hex: string): number {
	return oklchOf(hex).c;
}

/** Circular mean of a set of hues (degrees). */
export function circularMean(hues: readonly number[]): number {
	let x = 0;
	let y = 0;
	for (const hue of hues) {
		const rad = (hue * Math.PI) / 180;
		x += Math.cos(rad);
		y += Math.sin(rad);
	}
	if (x === 0 && y === 0) return 0;
	const mean = (Math.atan2(y, x) * 180) / Math.PI;
	return ((mean % 360) + 360) % 360;
}

/**
 * Group the chromatic colours of a palette into hue families. Colours are
 * sorted by hue and split wherever the circular gap exceeds `gap` degrees,
 * exactly the rule the trainer uses when it fingerprints the cassette.
 */
export function hueFamilies(palette: readonly string[], gap = HUE_FAMILY_GAP): Family[] {
	const chromatic = palette
		.map((hex, index) => ({ index, ...oklchOf(hex) }))
		.filter((entry) => entry.c >= NEUTRAL_CHROMA)
		.sort((a, b) => a.h - b.h);

	if (chromatic.length === 0) return [];

	// Split at circular gaps larger than `gap`.
	const clusters: { index: number; h: number }[][] = [[chromatic[0]]];
	for (let i = 1; i < chromatic.length; i += 1) {
		if (chromatic[i].h - chromatic[i - 1].h > gap) clusters.push([]);
		clusters[clusters.length - 1].push(chromatic[i]);
	}
	// Merge the wrap-around cluster back into the first when they meet.
	if (clusters.length > 1 && 360 - chromatic[chromatic.length - 1].h + chromatic[0].h <= gap) {
		const wrapped = clusters.pop() as { index: number; h: number }[];
		clusters[0] = [...wrapped, ...clusters[0]];
	}

	return clusters.map((cluster) => {
		const hues = cluster.map((entry) => entry.h);
		const center = circularMean(hues);
		const width = hues.reduce((max, hue) => Math.max(max, hueDistance(hue, center)), 0) * 2;
		return {
			center,
			members: cluster.map((entry) => entry.index).sort((a, b) => a - b),
			width
		};
	});
}

export function neutralCount(palette: readonly string[], threshold = NEUTRAL_CHROMA): number {
	return palette.filter((hex) => isNeutral(hex, threshold)).length;
}

export interface PaletteStats {
	/** Number of Oklch hue families (neutrals excluded). */
	families: number;
	/** Number of near-grey colours. */
	neutrals: number;
	/** Lightness of the darkest and lightest colours, 0..1. */
	minL: number;
	maxL: number;
	/** Lightness spread, maxL - minL. */
	lRange: number;
	/** Mean and standard deviation of Oklch chroma. */
	chroma: { mean: number; sd: number };
	/** Pairwise CIEDE2000 distances: mean, quantiles and per-pair list. */
	distances: { values: number[]; mean: number; p10: number; median: number; p90: number };
}

export function paletteStats(palette: readonly string[]): PaletteStats {
	const oklabs = palette.map((hex) => rgbToOklab(hexToRgb(hex)));
	const chromas = oklabs.map((oklab) => Math.sqrt(oklab[1] * oklab[1] + oklab[2] * oklab[2]));
	const lightnesses = oklabs.map((oklab) => oklab[0]);

	const distances: number[] = [];
	const labs = palette.map((hex) => hexToLab(hex));
	for (let i = 0; i < palette.length; i += 1) {
		for (let j = i + 1; j < palette.length; j += 1) {
			distances.push(deltaE2000(labs[i], labs[j]));
		}
	}
	const chroma = meanSd(chromas);
	return {
		families: hueFamilies(palette).length,
		neutrals: neutralCount(palette),
		minL: lightnesses.length ? Math.min(...lightnesses) : 0,
		maxL: lightnesses.length ? Math.max(...lightnesses) : 0,
		lRange: lightnesses.length ? Math.max(...lightnesses) - Math.min(...lightnesses) : 0,
		chroma,
		distances: {
			values: distances,
			mean: distances.length
				? distances.reduce((sum, value) => sum + value, 0) / distances.length
				: 0,
			p10: quantile(distances, 0.1),
			median: quantile(distances, 0.5),
			p90: quantile(distances, 0.9)
		}
	};
}
