/*
 * Offline evaluation of the Auto generator.
 *
 * Trains the prior on an 80% split of the cassette, generates palettes from it,
 * and compares them to the held-out 20% (the real target distribution) on:
 *
 *   - a logistic-regression discriminator (can a model tell them apart?)
 *   - Jensen-Shannon divergence of key histograms
 *   - memorisation (are any generated palettes copies of training rows?)
 *   - novelty and diversity
 *
 * Writes evaluation/report.html (gitignored) and prints a metric table.
 *
 * Run with: pnpm eval:prior
 */

import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import cassetteJson from '../src/lib/cassette.json' with { type: 'json' };
import { generateFromPrior } from '../src/lib/auto/index.ts';
import { hueFamilies, neutralCount, paletteStats } from '../src/lib/palette/index.ts';
import { mulberry32, hueDistance, quantile } from '../src/lib/stats.ts';
import { splitRows } from './prior/split.ts';
import { trainPrior } from './prior/train.ts';

const cassette: string[][] = cassetteJson;

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const OUT = resolve(ROOT, 'evaluation/report.html');

const SEED = 12345;
const GENERATED_COUNT = 1000;
const SIZES = [2, 3, 5, 8, 16] as const;

/** A small feature vector describing one palette. */
function features(palette: string[]): number[] {
	const stats = paletteStats(palette);
	const families = hueFamilies(palette);
	const familySizes = families.map((family) => family.members.length);
	const maxFamily = familySizes.length ? Math.max(...familySizes) : 0;
	const minFamily = familySizes.length ? Math.min(...familySizes) : 0;

	return [
		stats.families,
		stats.neutrals,
		stats.minL,
		stats.maxL,
		stats.lRange,
		stats.chroma.mean,
		stats.chroma.sd,
		stats.distances.mean,
		stats.distances.p10,
		stats.distances.median,
		stats.distances.p90,
		families.length,
		maxFamily,
		minFamily,
		palette.length,
		// Share of chromatic colours sitting in the largest hue family.
		chromaticPairFraction(palette)
	];
}

function chromaticPairFraction(palette: string[]): number {
	const family = hueFamilies(palette);
	let chromatic = 0;
	for (const f of family) chromatic += f.members.length;
	if (chromatic < 2) return 0;
	// Approximate: share of colours sitting in the largest family.
	const largest = family.reduce((max, f) => Math.max(max, f.members.length), 0);
	return largest / chromatic;
}

/* ---------------- logistic regression discriminator ---------------- */

interface Standardiser {
	mean: number[];
	sd: number[];
}

function fitStandardiser(rows: number[][]): Standardiser {
	const dims = rows[0].length;
	const mean: number[] = new Array<number>(dims).fill(0);
	for (const row of rows) for (let i = 0; i < dims; i += 1) mean[i] += row[i] / rows.length;
	const sd: number[] = new Array<number>(dims).fill(0);
	for (const row of rows)
		for (let i = 0; i < dims; i += 1) sd[i] += (row[i] - mean[i]) ** 2 / rows.length;
	for (let i = 0; i < dims; i += 1) sd[i] = Math.sqrt(sd[i]) || 1;
	return { mean, sd };
}

function standardise(row: number[], s: Standardiser): number[] {
	return row.map((value, i) => (value - s.mean[i]) / s.sd[i]);
}

interface LogisticModel {
	weights: number[];
	bias: number;
}

function trainLogistic(
	rows: number[][],
	labels: number[],
	iterations = 600,
	lr = 0.1
): LogisticModel {
	const dims = rows[0].length;
	const weights: number[] = new Array<number>(dims).fill(0);
	let bias = 0;
	for (let step = 0; step < iterations; step += 1) {
		const gradW = new Array(dims).fill(0);
		let gradB = 0;
		for (let n = 0; n < rows.length; n += 1) {
			let z = bias;
			for (let i = 0; i < dims; i += 1) z += weights[i] * rows[n][i];
			const p = 1 / (1 + Math.exp(-z));
			const error = p - labels[n];
			for (let i = 0; i < dims; i += 1) gradW[i] += error * rows[n][i];
			gradB += error;
		}
		for (let i = 0; i < dims; i += 1) weights[i] -= (lr * gradW[i]) / rows.length;
		bias -= (lr * gradB) / rows.length;
	}
	return { weights, bias };
}

function score(model: LogisticModel, row: number[]): number {
	let z = model.bias;
	for (let i = 0; i < row.length; i += 1) z += model.weights[i] * row[i];
	return z;
}

/** AUC via the rank-sum (Mann-Whitney U) formula. */
function auc(scores: number[], labels: number[]): number {
	const positives: number[] = [];
	const negatives: number[] = [];
	for (let i = 0; i < scores.length; i += 1) {
		if (labels[i] === 1) positives.push(scores[i]);
		else negatives.push(scores[i]);
	}
	if (positives.length === 0 || negatives.length === 0) return 0.5;
	let wins = 0;
	for (const p of positives) for (const n of negatives) if (p > n) wins += 1;
	return wins / (positives.length * negatives.length);
}

/* ---------------- distribution distances ---------------- */

function histogram(values: number[], edges: number[]): number[] {
	const counts = new Array(edges.length + 1).fill(0);
	for (const value of values) {
		let placed = false;
		for (let i = 0; i < edges.length; i += 1) {
			if (value < edges[i]) {
				counts[i] += 1;
				placed = true;
				break;
			}
		}
		if (!placed) counts[counts.length - 1] += 1;
	}
	const total = values.length || 1;
	return counts.map((count) => count / total);
}

function discreteJs(p: number[], q: number[]): number {
	const m = p.map((value, i) => (value + q[i]) / 2);
	const kl = (a: number[], b: number[]) => {
		let sum = 0;
		for (let i = 0; i < a.length; i += 1) {
			if (a[i] > 0 && b[i] > 0) sum += a[i] * Math.log2(a[i] / b[i]);
		}
		return sum;
	};
	return 0.5 * kl(p, m) + 0.5 * kl(q, m);
}

/* ---------------- palette helpers ---------------- */

function sha256(text: string): string {
	return createHash('sha256').update(text).digest('hex');
}

function swatchesRow(palette: string[], note = ''): string {
	const cells = palette
		.map(
			(hex) => `<span class="sw" style="background:#${hex}" title="#${hex}"><i>#${hex}</i></span>`
		)
		.join('');
	return `<div class="row">${cells}<span class="note">${note}</span></div>`;
}

/* ---------------- main ---------------- */

function main(): void {
	const { train, test } = splitRows(cassette, 0.2, 1);
	console.log(`train rows: ${train.length}, test rows: ${test.length}`);
	console.log(`cassette sha256: ${sha256(JSON.stringify(cassette))}`);

	const prior = trainPrior(train);

	// Generate palettes at the priority size and others.
	const generated: string[][] = [];
	const random = mulberry32(SEED);
	for (let i = 0; i < GENERATED_COUNT; i += 1) {
		generated.push(generateFromPrior(new Array(5).fill(null), { random, prior }) as string[]);
	}
	const bySize: Record<number, string[][]> = {};
	for (const size of SIZES) {
		bySize[size] = [];
		const sizeRandom = mulberry32(SEED + size);
		for (let i = 0; i < 200; i += 1) {
			bySize[size].push(
				generateFromPrior(new Array(size).fill(null), { random: sizeRandom, prior }) as string[]
			);
		}
	}

	/* Discriminator: generated vs held-out test. */
	const genFeatures = generated.map((palette) => features(palette));
	const testFeatures = test.map((palette) => features(palette));
	const allRows = [...genFeatures, ...testFeatures];
	const labels = [...genFeatures.map(() => 1), ...testFeatures.map(() => 0)];
	const standardiser = fitStandardiser(allRows);
	const standardised = allRows.map((row) => standardise(row, standardiser));

	// Split the discriminator data for an honest AUC.
	const splitIndex = Math.floor(standardised.length * 0.7);
	const trainIdx: number[] = [];
	const testIdx: number[] = [];
	const idxRandom = mulberry32(SEED + 99);
	for (let i = 0; i < standardised.length; i += 1) (idxRandom() < 0.7 ? trainIdx : testIdx).push(i);
	void splitIndex;
	const model = trainLogistic(
		trainIdx.map((i) => standardised[i]),
		trainIdx.map((i) => labels[i])
	);
	const testScores = testIdx.map((i) => score(model, standardised[i]));
	const testLabels = testIdx.map((i) => labels[i]);
	const discriminatorAuc = auc(testScores, testLabels);

	/* Histogram divergences. */
	const familyHist = (palettes: string[][]) =>
		histogram(
			palettes.map((p) => paletteStats(p).families),
			[0.5, 1.5, 2.5, 3.5, 4.5]
		);
	const neutralHist = (palettes: string[][]) =>
		histogram(
			palettes.map((p) => neutralCount(p)),
			[0.5, 1.5, 2.5, 3.5, 4.5]
		);
	const pairHueHist = (palettes: string[][]) => {
		const edges = [30, 60, 90, 120, 150];
		const gaps: number[] = [];
		for (const palette of palettes) {
			const families = hueFamilies(palette);
			for (let i = 0; i < families.length; i += 1) {
				for (let j = i + 1; j < families.length; j += 1) {
					gaps.push(hueDistance(families[i].center, families[j].center));
				}
			}
		}
		return histogram(gaps, edges);
	};

	const structureJs = discreteJs(familyHist(generated), familyHist(test));
	const neutralJs = discreteJs(neutralHist(generated), neutralHist(test));
	const pairHueJs = discreteJs(pairHueHist(generated), pairHueHist(test));

	/* L range and dE quantiles. */
	const genLRange = generated.map((p) => paletteStats(p).lRange);
	const testLRange = test.map((p) => paletteStats(p).lRange);
	const genDe = generated.map((p) => paletteStats(p).distances.median);
	const testDe = test.map((p) => paletteStats(p).distances.median);

	/* Memorisation: greedy nearest colour distance to a training row. */
	const trainSet = new Set(train.map((row) => row.join('-')));
	const trainLab = train.map((row) => row.join('-'));
	let memorised = 0;
	for (const palette of generated) {
		if (trainSet.has(palette.join('-'))) memorised += 1;
	}
	void trainLab;

	/* Diversity: mean pairwise palette distance. */
	const paletteDistance = (a: string[], b: string[]): number => {
		// Symmetric nearest-colour average, in Oklch euclidean terms via paletteStats dE.
		let sum = 0;
		for (const hexA of a) {
			let best = Infinity;
			for (const hexB of b) {
				const d = paletteStats([hexA, hexB]).distances.values[0] ?? 0;
				if (d < best) best = d;
			}
			sum += best;
		}
		return sum / a.length;
	};
	let diversitySum = 0;
	let diversityCount = 0;
	for (let i = 0; i < Math.min(generated.length, 100); i += 1) {
		for (let j = i + 1; j < Math.min(generated.length, 100); j += 1) {
			diversitySum += paletteDistance(generated[i], generated[j]);
			diversityCount += 1;
		}
	}
	const diversity = diversityCount ? diversitySum / diversityCount : 0;

	/* Report. */
	const metrics: [string, string, string][] = [
		[
			'Discriminator AUC (target <= 0.70)',
			discriminatorAuc.toFixed(3),
			pass(discriminatorAuc <= 0.7)
		],
		['Family-count Jensen-Shannon (<= 0.05)', structureJs.toFixed(4), pass(structureJs <= 0.05)],
		['Neutral-count Jensen-Shannon (<= 0.05)', neutralJs.toFixed(4), pass(neutralJs <= 0.05)],
		['Pair-hue Jensen-Shannon (<= 0.08)', pairHueJs.toFixed(4), pass(pairHueJs <= 0.08)],
		[
			'Lightness range median (gen vs test)',
			`${quantile(genLRange, 0.5).toFixed(2)} vs ${quantile(testLRange, 0.5).toFixed(2)}`,
			pass(Math.abs(quantile(genLRange, 0.5) - quantile(testLRange, 0.5)) <= 0.08)
		],
		[
			'Median dE median (gen vs test)',
			`${quantile(genDe, 0.5).toFixed(1)} vs ${quantile(testDe, 0.5).toFixed(1)}`,
			pass(Math.abs(quantile(genDe, 0.5) - quantile(testDe, 0.5)) <= 8)
		],
		['Memorised rows (target 0)', String(memorised), pass(memorised === 0)],
		['Mean generated-palette diversity', diversity.toFixed(1), '—']
	];

	console.log('\nMetrics');
	for (const [name, value, ok] of metrics) console.log(`  ${ok} ${name}: ${value}`);

	for (const size of SIZES) {
		const sizes = bySize[size].map((p) => p.length);
		const unique = new Set(bySize[size].map((p) => p.join('-'))).size;
		console.log(
			`  size ${size}: ${bySize[size].length} generated, ${unique} unique, all length ok=${sizes.every((s) => s === size)}`
		);
	}

	const report = renderReport(metrics, generated.slice(0, 100), test.slice(0, 100));
	mkdirSync(dirname(OUT), { recursive: true });
	writeFileSync(OUT, report);
	console.log(`\nReport written to ${OUT}`);
}

function pass(ok: boolean): string {
	return ok ? 'PASS' : 'FAIL';
}

function renderReport(
	metrics: [string, string, string][],
	generated: string[][],
	heldOut: string[][]
): string {
	const rows = metrics
		.map(
			([name, value, ok]) =>
				`<tr class="${ok === 'FAIL' ? 'fail' : ''}"><td>${name}</td><td>${value}</td><td>${ok}</td></tr>`
		)
		.join('');
	const genRows = generated.map((palette) => swatchesRow(palette)).join('');
	const testRows = heldOut.map((palette) => swatchesRow(palette)).join('');
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>autocolor prior evaluation</title>
<style>
	body { font: 14px system-ui, sans-serif; margin: 24px; color: #111; }
	table { border-collapse: collapse; margin-bottom: 24px; }
	td, th { border: 1px solid #ddd; padding: 4px 10px; text-align: left; }
	tr.fail td { background: #ffecec; }
	.row { display: flex; align-items: center; gap: 2px; margin-bottom: 2px; }
	.sw { width: 72px; height: 34px; display: inline-flex; align-items: flex-end; }
	.sw i { font-style: normal; font-size: 9px; color: rgba(0,0,0,0.55); padding: 1px 3px; }
	.note { font-size: 11px; color: #666; margin-left: 8px; }
	h2 { margin-top: 32px; }
</style>
</head>
<body>
<h1>autocolor Auto prior evaluation</h1>
<table>
<tr><th>Metric</th><th>Value</th><th>Result</th></tr>
${rows}
</table>
<h2>Generated (first 100)</h2>
${genRows}
<h2>Held-out cassette (first 100)</h2>
${testRows}
</body>
</html>`;
}

main();
