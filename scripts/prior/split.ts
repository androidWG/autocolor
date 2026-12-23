/*
 * Deterministic train/test split for the training corpus.
 *
 * The split is stable for a given seed so evaluations and tests reproduce the
 * same held-out rows. Pure: no Node APIs, no Math.random.
 */

import { mulberry32 } from '../../src/lib/generate/stats.ts';

export interface Split {
	train: string[][];
	test: string[][];
}

/**
 * Shuffle the row indices with a seeded Fisher-Yates pass and hand the tail to
 * the test set. Returns fresh arrays; the input is not mutated.
 */
export function splitRows(rows: string[][], testFraction = 0.2, seed = 1): Split {
	const count = rows.length;
	const indices = Array.from({ length: count }, (_, index) => index);
	const random = mulberry32(seed);

	for (let i = count - 1; i > 0; i -= 1) {
		const j = Math.floor(random() * (i + 1));
		const tmp = indices[i];
		indices[i] = indices[j];
		indices[j] = tmp;
	}

	const testCount = Math.max(0, Math.min(count, Math.round(count * testFraction)));
	const testSet = new Set(indices.slice(count - testCount));

	const train: string[][] = [];
	const test: string[][] = [];
	for (let i = 0; i < count; i += 1) {
		(testSet.has(i) ? test : train).push(rows[i]);
	}

	return { train, test };
}
