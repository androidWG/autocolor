/*
 * Seeded randomness and simple statistical samplers.
 *
 * Everything here is deterministic for a given seed so that tests and the
 * evaluation harness can reproduce a palette from a number.
 */

import type { Random } from '../color/color';

/**
 * mulberry32: a small, fast, well-distributed 32-bit PRNG. Returns a function
 * that yields numbers in [0, 1).
 */
export function mulberry32(seed: number): Random {
	let state = seed >>> 0;
	return function next(): number {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** A Gaussian sampler (mean 0, sd 1) backed by the given uniform source. */
export function gaussian(random: Random): number {
	// Box-Muller. Guard against log(0).
	let u = 0;
	while (u === 0) u = random();
	const v = random();
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Sample from a categorical distribution given non-negative weights. */
export function weightedIndex(weights: readonly number[], random: Random): number {
	let total = 0;
	for (const weight of weights) total += weight;
	if (total <= 0) return 0;
	let roll = random() * total;
	for (let i = 0; i < weights.length; i += 1) {
		roll -= weights[i];
		if (roll <= 0) return i;
	}
	return weights.length - 1;
}

/** Sample from a normal distribution with the given mean and standard deviation. */
export function normal(mean: number, sd: number, random: Random): number {
	if (sd <= 0) return mean;
	return mean + gaussian(random) * sd;
}

/**
 * Sample a value from a normal distribution, clamped to [low, high]. Useful for
 * quantities that only make sense inside a range, such as lightness.
 */
export function normalClamped(
	mean: number,
	sd: number,
	low: number,
	high: number,
	random: Random
): number {
	return Math.max(low, Math.min(high, normal(mean, sd, random)));
}

/**
 * Draw a Dirichlet sample over `count` components using the supplied
 * concentration parameters (all > 0). Components sum to 1.
 */
export function dirichlet(alpha: readonly number[], random: Random): number[] {
	const draw = alpha.map((a) => gamma(a, 1, random));
	const total = draw.reduce((sum, value) => sum + value, 0);
	if (total <= 0) return alpha.map(() => 1 / alpha.length);
	return draw.map((value) => value / total);
}

/**
 * Draw `count` proportions that sum to 1 from a symmetric Dirichlet with the
 * given concentration. A concentration below 1 concentrates weight on a few
 * components; above 1 spreads it out.
 */
export function symmetricDirichlet(count: number, concentration: number, random: Random): number[] {
	const alpha = new Array<number>(count).fill(Math.max(concentration, 1e-3));
	return dirichlet(alpha, random);
}

/**
 * Sample from a Gamma(shape, scale) distribution. Uses the Marsaglia-Tsang
 * method for shape >= 1 and boosts smaller shapes up.
 */
export function gamma(shape: number, scale: number, random: Random): number {
	if (shape < 1) {
		// Boost: Gamma(a) = Gamma(a+1) * U^(1/a).
		let u = 0;
		while (u === 0) u = random();
		return gamma(shape + 1, scale, random) * Math.pow(u, 1 / shape);
	}
	const d = shape - 1 / 3;
	const c = 1 / Math.sqrt(9 * d);
	for (;;) {
		let x: number;
		let v: number;
		do {
			x = gaussian(random);
			v = 1 + c * x;
		} while (v <= 0);
		v = v * v * v;
		const u = random();
		if (u < 1 - 0.0331 * x * x * x * x) return d * v * scale;
		if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * scale;
	}
}

/** Shortest signed distance between two hues, in degrees (-180, 180]. */
export function hueDelta(a: number, b: number): number {
	let d = ((((a - b) % 360) + 540) % 360) - 180;
	if (d === -180) d = 180;
	return d;
}

/** Absolute shortest distance between two hues, in degrees (0..180). */
export function hueDistance(a: number, b: number): number {
	return Math.abs(hueDelta(a, b));
}

/** Wrap a hue into [0, 360). */
export function wrapHue(degrees: number): number {
	return ((degrees % 360) + 360) % 360;
}

/** Mean and standard deviation of a list of numbers. */
export function meanSd(values: readonly number[]): { mean: number; sd: number } {
	if (values.length === 0) return { mean: 0, sd: 0 };
	const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
	const variance =
		values.reduce((sum, value) => sum + (value - mean) * (value - mean), 0) / values.length;
	return { mean, sd: Math.sqrt(variance) };
}

/** Empirical quantile of a list (linear interpolation, `q` in 0..1). */
export function quantile(values: readonly number[], q: number): number {
	if (values.length === 0) return 0;
	const sorted = [...values].sort((a, b) => a - b);
	const position = (sorted.length - 1) * q;
	const low = Math.floor(position);
	const high = Math.ceil(position);
	if (low === high) return sorted[low];
	return sorted[low] + (sorted[high] - sorted[low]) * (position - low);
}

/** Clamp `value` into [low, high]. */
export function clamp(value: number, low: number, high: number): number {
	return Math.max(low, Math.min(high, value));
}
