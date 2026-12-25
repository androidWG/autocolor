import { describe, expect, it } from 'vitest';
import {
	clamp,
	dirichlet,
	gamma,
	hueDelta,
	hueDistance,
	meanSd,
	mulberry32,
	normal,
	normalClamped,
	quantile,
	symmetricDirichlet,
	weightedIndex,
	wrapHue
} from '#lib/generate/stats';

describe('mulberry32', () => {
	it('is deterministic for a given seed', () => {
		const a = mulberry32(42);
		const b = mulberry32(42);
		for (let i = 0; i < 10; i += 1) expect(a()).toBe(b());
	});

	it('produces different streams for different seeds', () => {
		expect(mulberry32(1)()).not.toBe(mulberry32(2)());
	});

	it('stays within [0, 1)', () => {
		const random = mulberry32(7);
		for (let i = 0; i < 1000; i += 1) {
			const value = random();
			expect(value).toBeGreaterThanOrEqual(0);
			expect(value).toBeLessThan(1);
		}
	});
});

describe('samplers', () => {
	it('weightedIndex respects zero weights', () => {
		const random = mulberry32(3);
		for (let i = 0; i < 100; i += 1) {
			expect(weightedIndex([0, 0, 1], random)).toBe(2);
		}
	});

	it('dirichlet components sum to one', () => {
		const random = mulberry32(11);
		for (let i = 0; i < 50; i += 1) {
			const parts = dirichlet([1, 2, 3, 0.5], random);
			const total = parts.reduce((sum, value) => sum + value, 0);
			expect(total).toBeCloseTo(1, 9);
			expect(parts.every((value) => value >= 0)).toBe(true);
		}
	});

	it('symmetricDirichlet returns length, non-negative components summing to one', () => {
		const random = mulberry32(5);
		for (let i = 0; i < 50; i += 1) {
			const parts = symmetricDirichlet(4, 0.7, random);
			expect(parts).toHaveLength(4);
			expect(parts.every((value) => value >= 0)).toBe(true);
			expect(parts.reduce((sum, value) => sum + value, 0)).toBeCloseTo(1, 9);
		}
	});

	it('gamma is positive and finite', () => {
		const random = mulberry32(9);
		for (let i = 0; i < 100; i += 1) {
			const value = gamma(2.5, 1, random);
			expect(Number.isFinite(value)).toBe(true);
			expect(value).toBeGreaterThanOrEqual(0);
		}
	});

	it('normalClamped stays in bounds', () => {
		const random = mulberry32(13);
		for (let i = 0; i < 200; i += 1) {
			const value = normalClamped(0.5, 0.4, 0, 1, random);
			expect(value).toBeGreaterThanOrEqual(0);
			expect(value).toBeLessThanOrEqual(1);
		}
	});

	it('normal has roughly the requested mean and standard deviation', () => {
		const random = mulberry32(17);
		const values = Array.from({ length: 2000 }, () => normal(10, 2, random));
		const stats = meanSd(values);
		expect(stats.mean).toBeCloseTo(10, 0);
		expect(stats.sd).toBeCloseTo(2, 1);
	});
});

describe('hue helpers', () => {
	it('computes the shortest signed delta', () => {
		expect(hueDelta(10, 350)).toBeCloseTo(20, 9);
		expect(hueDelta(350, 10)).toBeCloseTo(-20, 9);
		expect(hueDistance(0, 180)).toBeCloseTo(180, 9);
	});

	it('wraps hues into [0, 360)', () => {
		expect(wrapHue(-10)).toBeCloseTo(350, 9);
		expect(wrapHue(370)).toBeCloseTo(10, 9);
	});
});

describe('statistics helpers', () => {
	it('quantile interpolates', () => {
		expect(quantile([1, 2, 3, 4], 0)).toBe(1);
		expect(quantile([1, 2, 3, 4], 1)).toBe(4);
		expect(quantile([1, 2, 3, 4], 0.5)).toBeCloseTo(2.5, 9);
	});

	it('clamp bounds a value', () => {
		expect(clamp(5, 0, 3)).toBe(3);
		expect(clamp(-1, 0, 3)).toBe(0);
	});
});
