/*
 * Tuning constants for the runtime Auto generator. Kept in one place so the
 * evaluation harness and the tests can reason about them.
 */

import type { AutoTuning } from './types';

export const DEFAULT_AUTO_TUNING: AutoTuning = {
	wHue: 1,
	wHueL: 1,
	wTone: 1,
	wPair: 0.35,
	wSep: 1.4,
	minSeparation: 8,
	targetSeparation: 32,
	maxSeparation: 70,
	jitter: { l: 0.05, c: 0.03, h: 8 },
	iterationsPerColour: 700,
	minIterations: 1500,
	maxIterations: 5000,
	stagnation: 400,
	temperature: { start: 1, end: 0.02 },
	novelty: 0.08
};
