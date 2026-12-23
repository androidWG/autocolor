/*
 * Offline prior trainer: mines a list of five-colour rows from the training
 * corpus into the compact statistical fingerprint described by Prior
 * (src/lib/generate/auto/types.ts).
 *
 * Pure and deterministic: no Node APIs, no Math.random. The CLI wrapper
 * (scripts/build-prior.ts) fills source.sha256 and writes the artifact.
 *
 * Node type-stripping runs this file as-is, so relative imports carry an
 * explicit .ts extension and we import type-only modules with `import type`.
 */

import { hueDistance, wrapHue, meanSd, clamp } from '../../src/lib/generate/stats.ts';
import {
	HUE_BINS,
	HUE_BIN_WIDTH,
	PRIOR_NEUTRAL_CHROMA,
	type ChromaBand,
	type ChromaCell,
	type HueLightness,
	type Prior,
	type Recipe
} from '../../src/lib/generate/auto/types.ts';
import { circularMean, hueFamilies, oklchOf } from '../../src/lib/palette/index.ts';

/** Number of bins used by the 0..180-degree pairwise gap histograms. */
const GAP_BINS = 24;
const GAP_WIDTH = 180 / GAP_BINS;

/** Chroma floor for the log-chroma statistics. */
const CHROMA_EPS = 1e-4;

/** Smoothing mass added to each raw co-occurrence count. */
const PAIR_SMOOTH = 0.5;
/** Shrinkage strength for the shrunk log-PMI estimate. */
const PMI_SHRINK = 20;
/** Integer quantization scale for the stored PMI values. */
const PMI_SCALE = 1000;
/** Symmetric value the PMI matrix is clipped to before quantization. */
const PMI_CLIP = 4;

function round(value: number, digits = 6): number {
	const factor = 10 ** digits;
	return Math.round(value * factor) / factor;
}

function mean(values: readonly number[]): number {
	if (values.length === 0) return 0;
	let sum = 0;
	for (const value of values) sum += value;
	return sum / values.length;
}

function variance(values: readonly number[]): number {
	if (values.length < 2) return 0;
	const m = mean(values);
	let sum = 0;
	for (const value of values) sum += (value - m) * (value - m);
	return sum / values.length;
}

function normalise(values: readonly number[]): number[] {
	const total = values.reduce((sum, value) => sum + value, 0);
	if (total <= 0) return values.map(() => (values.length ? 1 / values.length : 0));
	return values.map((value) => value / total);
}

/** Bin index in 0..23 for a hue in degrees. */
function hueBin(hue: number): number {
	const index = Math.floor(wrapHue(hue) / HUE_BIN_WIDTH);
	return index >= HUE_BINS ? HUE_BINS - 1 : index;
}

/** Bin index in 0..23 for a gap in 0..180 degrees. */
function gapBin(gap: number): number {
	const index = Math.floor(clamp(gap, 0, 180) / GAP_WIDTH);
	return index >= GAP_BINS ? GAP_BINS - 1 : index;
}

/**
 * The three circular arcs between three hues, sorted ascending. The three arcs
 * sum to 360, and at most one can exceed 180, so the two smallest always fit
 * the 0..180 histogram range.
 */
function circularGaps3(hues: readonly [number, number, number]): [number, number, number] {
	const sorted = [...hues].sort((a, b) => a - b);
	const arcs: [number, number, number] = [
		sorted[1] - sorted[0],
		sorted[2] - sorted[1],
		360 - sorted[2] + sorted[0]
	];
	return arcs.sort((a, b) => a - b);
}

/**
 * Largest gap from one family centre to the nearest other family centre for a
 * row. Returns 0 when the row has fewer than two families.
 */
function largestNearestGap(centers: readonly number[]): number {
	if (centers.length < 2) return 0;
	let largest = 0;
	for (let i = 0; i < centers.length; i += 1) {
		let nearest = Infinity;
		for (let j = 0; j < centers.length; j += 1) {
			if (i === j) continue;
			nearest = Math.min(nearest, hueDistance(centers[i], centers[j]));
		}
		largest = Math.max(largest, nearest);
	}
	return largest;
}

function uniqueRows(rows: readonly (readonly string[])[]): string[] {
	const seen = new Set<string>();
	for (const row of rows) seen.add(row.join(','));
	return [...seen];
}

export function trainPrior(rows: string[][]): Prior {
	const rowCount = rows.length;

	/* ---------------- intermediate per-row measurements ---------------- */

	interface RowMeasure {
		families: ReturnType<typeof hueFamilies>;
		neutral: number;
		lSorted: number[];
	}

	const measures: RowMeasure[] = rows.map((row) => {
		const families = hueFamilies(row);
		const oklchs = row.map((hex) => oklchOf(hex));
		const neutral = oklchs.filter((value) => value.c < PRIOR_NEUTRAL_CHROMA).length;
		const lSorted = oklchs.map((value) => value.l).sort((a, b) => a - b);
		return { families, neutral, lSorted };
	});

	/* ---------------- hue ---------------- */

	const familyCount = new Array<number>(6).fill(0);
	for (const measure of measures) {
		familyCount[Math.min(5, measure.families.length)] += 1;
	}

	// centreBins: density of chromatic family centres.
	const centerCounts = new Array<number>(HUE_BINS).fill(0);
	for (const measure of measures) {
		for (const family of measure.families) centerCounts[hueBin(family.center)] += 1;
	}
	const centerBins = normalise(centerCounts);

	// gap2Bins: pairwise hue gap for rows with exactly two families.
	const gap2Counts = new Array<number>(GAP_BINS).fill(0);
	for (const measure of measures) {
		if (measure.families.length !== 2) continue;
		const gap = hueDistance(measure.families[0].center, measure.families[1].center);
		gap2Counts[gapBin(gap)] += 1;
	}
	const gap2Bins = normalise(gap2Counts);

	// gap3Bins: joint density of the two sorted gaps for exactly three families.
	const gap3Counts = new Array<number>(GAP_BINS * GAP_BINS).fill(0);
	for (const measure of measures) {
		if (measure.families.length !== 3) continue;
		const gaps = circularGaps3([
			measure.families[0].center,
			measure.families[1].center,
			measure.families[2].center
		]);
		const sorted = [gaps[0], gaps[1]].sort((a, b) => a - b);
		gap3Counts[gapBin(sorted[0]) * GAP_BINS + gapBin(sorted[1])] += 1;
	}
	const gap3Bins = normalise(gap3Counts);

	// arcWidth: distribution of family widths over every family.
	const widths: number[] = [];
	for (const measure of measures) {
		for (const family of measure.families) widths.push(family.width);
	}
	const arcWidth = meanSd(widths);

	// tailRate: a single far-out accent, measured as the largest nearest gap.
	let tailCount = 0;
	for (const measure of measures) {
		const centers = measure.families.map((family) => family.center);
		if (largestNearestGap(centers) > 120) tailCount += 1;
	}
	const tailRate = rowCount ? tailCount / rowCount : 0;

	/* ---------------- tone ---------------- */

	const minLs = measures.map((measure) => (measure.lSorted.length ? measure.lSorted[0] : 0));
	const maxLs = measures.map((measure) =>
		measure.lSorted.length ? measure.lSorted[measure.lSorted.length - 1] : 0
	);
	const minL = meanSd(minLs);
	const maxL = meanSd(maxLs);

	const ranges = measures
		.map((measure, index) => maxLs[index] - minLs[index])
		.sort((a, b) => a - b);
	const minRange = quantileSorted(ranges, 0.1);

	// gapShape: mean-normalized mean gaps between sorted lightnesses for 5-colour rows.
	const gapAccum = new Array<number>(4).fill(0);
	let gapRows = 0;
	for (const measure of measures) {
		if (measure.lSorted.length !== 5) continue;
		const gaps = [
			measure.lSorted[1] - measure.lSorted[0],
			measure.lSorted[2] - measure.lSorted[1],
			measure.lSorted[3] - measure.lSorted[2],
			measure.lSorted[4] - measure.lSorted[3]
		];
		for (let i = 0; i < 4; i += 1) gapAccum[i] += gaps[i];
		gapRows += 1;
	}
	// Mean-normalize the gaps so they read as proportions that sum to ~1 while
	// preserving the decreasing ladder (largest gap first).
	const gapMeans = gapAccum.map((value) => (gapRows ? value / gapRows : 0));
	const gapTotal = gapMeans.reduce((sum, value) => sum + value, 0);
	const gapShape = gapTotal > 0 ? gapMeans.map((value) => value / gapTotal) : gapMeans;

	// gapConcentration: Dirichlet fit by method of moments on gap proportions.
	const proportionRows: number[][] = [];
	for (const measure of measures) {
		if (measure.lSorted.length !== 5) continue;
		const gaps = [
			measure.lSorted[1] - measure.lSorted[0],
			measure.lSorted[2] - measure.lSorted[1],
			measure.lSorted[3] - measure.lSorted[2],
			measure.lSorted[4] - measure.lSorted[3]
		];
		const total = gaps.reduce((sum, value) => sum + value, 0);
		if (total <= 0) continue;
		proportionRows.push(gaps.map((value) => value / total));
	}
	const alphaEstimates: number[] = [];
	for (let i = 0; i < 4; i += 1) {
		const values = proportionRows.map((proportions) => proportions[i]);
		const m = mean(values);
		const v = variance(values);
		if (v <= 0) {
			if (m > 0) alphaEstimates.push((m * (1 - m)) / 1e-6);
			continue;
		}
		alphaEstimates.push((m * (1 - m)) / v - 1);
	}
	const gapConcentration = Math.max(0.5, alphaEstimates.length ? mean(alphaEstimates) : 0.5);

	// chromaByL: chroma statistics within five lightness bands.
	const bandEdges = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
	const chromaByL: ChromaBand[] = [];
	for (let b = 0; b < 5; b += 1) {
		const lo = bandEdges[b];
		const hi = bandEdges[b + 1];
		const logChromas: number[] = [];
		let bandTotal = 0;
		let bandNeutral = 0;
		for (const row of rows) {
			for (const hex of row) {
				const { l, c } = oklchOf(hex);
				const inBand = b === 4 ? l >= lo && l <= hi : l >= lo && l < hi;
				if (!inBand) continue;
				bandTotal += 1;
				if (c < PRIOR_NEUTRAL_CHROMA) {
					bandNeutral += 1;
					continue;
				}
				logChromas.push(Math.log(c + CHROMA_EPS));
			}
		}
		const stats = meanSd(logChromas);
		chromaByL.push({
			lo,
			hi,
			meanLog: round(stats.mean),
			sdLog: round(stats.sd),
			neutral: round(bandTotal ? bandNeutral / bandTotal : 0)
		});
	}

	/* ---------------- family sibling spread ---------------- */

	// How far apart the members of one hue family sit. Measured on the same
	// clustering the generator uses, so it is directly comparable.
	const siblingWidths: number[] = [];
	for (const row of rows) {
		for (const family of hueFamilies(row)) {
			if (family.members.length >= 2) siblingWidths.push(family.width);
		}
	}
	const siblingStats = meanSd(siblingWidths);
	const siblingSpread = {
		mean: round(siblingWidths.length ? siblingStats.mean : 24),
		sd: round(siblingWidths.length > 1 ? siblingStats.sd : 10)
	};

	/* ---------------- neutral placement ---------------- */

	// The corpus puts most neutrals in the light half (pale backgrounds, off
	// whites), so a rule that sends the odd neutral to the dark end over-produces
	// dark greys.
	let neutralTotal = 0;
	let neutralLightCount = 0;
	for (const row of rows) {
		for (const hex of row) {
			const { l, c } = oklchOf(hex);
			if (c >= PRIOR_NEUTRAL_CHROMA) continue;
			neutralTotal += 1;
			if (l >= 0.45) neutralLightCount += 1;
		}
	}
	const neutralLight = round(neutralTotal ? neutralLightCount / neutralTotal : 0.5);

	/* ---------------- chroma by hue and lightness ---------------- */

	// chromaByHueL: the same log-chroma statistics, split by hue bin as well as
	// lightness. A hue-blind target systematically under-saturates warm hues
	// (whose gamut ceiling is high) and over-saturates cool ones (whose ceiling
	// is low), which reads as "washed-out reds and electric blues".
	// Each cell is shrunk toward its lightness band so sparse cells stay sane.
	const HUE_SHRINK = 10;
	const bandCells: number[][][] = [];
	for (let b = 0; b < 5; b += 1) {
		const perHue: number[][] = [];
		for (let h = 0; h < HUE_BINS; h += 1) perHue.push([]);
		const lo = bandEdges[b];
		const hi = bandEdges[b + 1];
		for (const row of rows) {
			for (const hex of row) {
				const { l, c, h: hue } = oklchOf(hex);
				const inBand = b === 4 ? l >= lo && l <= hi : l >= lo && l < hi;
				if (!inBand || c < PRIOR_NEUTRAL_CHROMA) continue;
				perHue[hueBin(hue)].push(Math.log(c + CHROMA_EPS));
			}
		}
		bandCells.push(perHue);
	}
	const chromaByHueL: ChromaCell[] = [];
	for (let h = 0; h < HUE_BINS; h += 1) {
		for (let b = 0; b < 5; b += 1) {
			const values = bandCells[b][h];
			const band = chromaByL[b];
			const n = values.length;
			const blend = n / (n + HUE_SHRINK);
			const stats = meanSd(values);
			chromaByHueL.push({
				meanLog: round(blend * stats.mean + (1 - blend) * band.meanLog),
				sdLog: round(Math.max(0.05, blend * stats.sd + (1 - blend) * band.sdLog))
			});
		}
	}

	/* ---------------- hue-conditioned lightness ---------------- */

	// hueL: for each hue bin, the lightness and within-palette lightness rank
	// that chromatic colours in that bin take. This is the structure a hue-blind
	// ladder throws away (greens sit light, warm/olive tones sit dark).
	const hueLStats: { l: number[]; rank: number[]; weight: number }[] = [];
	for (let b = 0; b < HUE_BINS; b += 1) hueLStats.push({ l: [], rank: [], weight: 0 });
	for (const row of rows) {
		const chromatic = row
			.map((hex) => oklchOf(hex))
			.map((value, index) => ({ ...value, index }))
			.filter((value) => value.c >= PRIOR_NEUTRAL_CHROMA);
		if (chromatic.length < 2) continue;
		const sorted = [...chromatic].sort((a, b) => a.l - b.l);
		const rankOf = new Map<number, number>();
		sorted.forEach((value, i) => rankOf.set(value.index, i / (sorted.length - 1)));
		for (const value of chromatic) {
			const bin = hueBin(value.h);
			hueLStats[bin].l.push(value.l);
			hueLStats[bin].rank.push(rankOf.get(value.index) ?? 0.5);
			hueLStats[bin].weight += 1;
		}
	}
	const totalHueL = hueLStats.reduce((sum, entry) => sum + entry.weight, 0);
	const fallbackL = mean(measures.flatMap((measure) => measure.lSorted));
	const hueL: HueLightness[] = hueLStats.map((entry) => {
		const stats = meanSd(entry.l);
		const rankStats = meanSd(entry.rank);
		return {
			mean: round(entry.l.length ? stats.mean : fallbackL),
			sd: round(entry.l.length > 1 ? stats.sd : 0.15),
			rank: round(entry.rank.length ? rankStats.mean : 0.5),
			weight: round(totalHueL > 0 ? entry.weight / totalHueL : 0)
		};
	});

	/* ---------------- neutral tint ---------------- */

	// Neutrals in the corpus are not pure greys: they carry faint chroma, usually
	// tinted toward one of the palette's own hue families. Capture both the
	// amount of tint and how close it sits to the palette.
	const neutralChromas: number[] = [];
	const tintGaps: number[] = [];
	for (const row of rows) {
		const values = row.map((hex) => oklchOf(hex));
		const chromatic = values.filter((value) => value.c >= PRIOR_NEUTRAL_CHROMA);
		const neutrals = values.filter((value) => value.c < PRIOR_NEUTRAL_CHROMA);
		if (chromatic.length === 0) continue;
		const familyHue = circularMean(chromatic.map((value) => value.h));
		for (const neutral of neutrals) {
			neutralChromas.push(neutral.c);
			if (neutral.c < 1e-4) continue;
			tintGaps.push(hueDistance(neutral.h, familyHue));
		}
	}
	const neutralChromaStats = meanSd(neutralChromas);
	const tintStats = meanSd(tintGaps);
	const neutralTint = {
		mean: round(neutralChromas.length ? neutralChromaStats.mean : 0.02),
		sd: round(neutralChromas.length > 1 ? neutralChromaStats.sd : 0.012),
		gap: round(tintGaps.length ? tintStats.mean : 90)
	};

	/* ---------------- structure ---------------- */

	const neutralCountHist = new Array<number>(6).fill(0);
	for (const measure of measures) {
		neutralCountHist[Math.min(5, measure.neutral)] += 1;
	}

	// recipes5: exact empirical catalog of five-colour rows.
	const recipeMap = new Map<string, Recipe>();
	for (const measure of measures) {
		if (measure.lSorted.length !== 5) continue;
		const counts = measure.families.map((family) => family.members.length).sort((a, b) => b - a);
		const key = `${measure.neutral}|${measure.families.length}|${counts.join(',')}`;
		const existing = recipeMap.get(key);
		if (existing) existing.w += 1;
		else
			recipeMap.set(key, {
				w: 1,
				neutrals: measure.neutral,
				families: measure.families.length,
				counts
			});
	}
	const recipes5 = [...recipeMap.values()].sort((a, b) => {
		if (a.families !== b.families) return a.families - b.families;
		if (a.neutrals !== b.neutrals) return a.neutrals - b.neutrals;
		if (a.counts.length !== b.counts.length) return a.counts.length - b.counts.length;
		for (let i = 0; i < a.counts.length; i += 1) {
			if (a.counts[i] !== b.counts[i]) return a.counts[i] - b.counts[i];
		}
		return 0;
	});

	/* ---------------- pair co-occurrence ---------------- */

	const pairSize = HUE_BINS + 1; // 24 chromatic bins + 1 neutral bucket
	const pairCounts = new Array<number>(pairSize * pairSize).fill(0);
	// Ordered within-row pairs (i != j); hueBin index per colour.
	for (const row of rows) {
		const bins = row.map((hex) => {
			const { c, h } = oklchOf(hex);
			return c < PRIOR_NEUTRAL_CHROMA ? HUE_BINS : hueBin(h);
		});
		for (let i = 0; i < bins.length; i += 1) {
			for (let j = 0; j < bins.length; j += 1) {
				if (i === j) continue;
				pairCounts[bins[i] * pairSize + bins[j]] += 1;
			}
		}
	}

	const pmi = buildPmi(pairCounts, pairSize);

	/* ---------------- assemble ---------------- */

	return {
		version: 1,
		source: {
			rows: rowCount,
			unique: uniqueRows(rows).length,
			sha256: ''
		},
		hue: {
			familyCount: normalise(familyCount).map((value) => round(value)),
			centerBins: centerBins.map((value) => round(value)),
			gap2Bins: gap2Bins.map((value) => round(value)),
			gap3Bins: gap3Bins.map((value) => round(value)),
			arcWidth: { mean: round(arcWidth.mean), sd: round(arcWidth.sd) },
			tailRate: round(tailRate),
			neutralChroma: round(PRIOR_NEUTRAL_CHROMA),
			neutralTint,
			siblingSpread
		},
		tone: {
			minL: { mean: round(minL.mean), sd: round(minL.sd) },
			maxL: { mean: round(maxL.mean), sd: round(maxL.sd) },
			minRange: round(minRange),
			gapShape: gapShape.map((value) => round(value)),
			gapConcentration: round(gapConcentration),
			chromaByL,
			chromaByHueL,
			neutralLight
		},
		hueL,
		structure: {
			neutralCount: normalise(neutralCountHist).map((value) => round(value)),
			recipes5
		},
		pair: {
			hueBins: HUE_BINS,
			pmi,
			pmiScale: PMI_SCALE
		},
		novelty: {
			wildRate: 0.08
		}
	};
}

/**
 * Smoothed, shrunk, quantized log-PMI over the (24 + 1) x (24 + 1) hue
 * co-occurrence matrix. Row-major, length 625.
 */
function buildPmi(pairCounts: readonly number[], size: number): number[] {
	const raw = pairCounts.map((value) => value / (1 + 2 * PAIR_SMOOTH));
	const smoothed = raw.map((value) => value + PAIR_SMOOTH);
	const total = smoothed.reduce((sum, value) => sum + value, 0);

	const rowSums = new Array<number>(size).fill(0);
	for (let i = 0; i < size; i += 1) {
		let sum = 0;
		for (let j = 0; j < size; j += 1) sum += smoothed[i * size + j];
		rowSums[i] = sum;
	}
	const colSums = new Array<number>(size).fill(0);
	for (let j = 0; j < size; j += 1) {
		let sum = 0;
		for (let i = 0; i < size; i += 1) sum += smoothed[i * size + j];
		colSums[j] = sum;
	}

	const out = new Array<number>(size * size).fill(0);
	for (let i = 0; i < size; i += 1) {
		for (let j = 0; j < size; j += 1) {
			const count = pairCounts[i * size + j];
			if (count <= 0) continue;
			const observed = smoothed[i * size + j] / total;
			const expected = Math.max((rowSums[i] / total) * (colSums[j] / total), 1e-12);
			const rawPmi = Math.log(observed / expected);
			const shrunk = rawPmi * (count / (count + PMI_SHRINK));
			out[i * size + j] = Math.round(clamp(shrunk, -PMI_CLIP, PMI_CLIP) * PMI_SCALE);
		}
	}
	return out;
}

/** Empirical quantile of a pre-sorted list. */
function quantileSorted(sorted: readonly number[], q: number): number {
	if (sorted.length === 0) return 0;
	const position = (sorted.length - 1) * q;
	const low = Math.floor(position);
	const high = Math.ceil(position);
	if (low === high) return sorted[low];
	return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}
