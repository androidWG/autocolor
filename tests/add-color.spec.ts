import { describe, expect, it } from 'vitest';
import {
	ADD_COLOR_CLIP_BLEED,
	ADD_COLOR_DISC_RADIUS,
	ADD_COLOR_HEIGHT,
	ADD_COLOR_TAIL_HEIGHT,
	ADD_COLOR_TAIL_WIDTH,
	ADD_COLOR_WIDTH,
	addColorClipPath,
	addColorPath
} from '#lib/ui/add-color';

interface Point {
	x: number;
	y: number;
}

interface Cubic {
	p0: Point;
	c1: Point;
	c2: Point;
	p3: Point;
}

function parsePath(path: string): Cubic[] {
	const numbers = path.match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
	expect(path).toMatch(/^M /);
	expect(path.endsWith(' Z')).toBe(true);
	expect((path.match(/C /g) ?? []).length).toBeGreaterThan(0);
	const cubics: Cubic[] = [];
	let index = 0;
	let current: Point = { x: numbers[index++], y: numbers[index++] };
	while (index < numbers.length) {
		const c1 = { x: numbers[index++], y: numbers[index++] };
		const c2 = { x: numbers[index++], y: numbers[index++] };
		const p3 = { x: numbers[index++], y: numbers[index++] };
		const previous = current;
		cubics.push({ p0: previous, c1, c2, p3 });
		current = p3;
	}
	return cubics;
}

function cubicPoint(segment: Cubic, t: number): Point {
	const u = 1 - t;
	const a = u * u * u;
	const b = 3 * u * u * t;
	const c = 3 * u * t * t;
	const d = t * t * t;
	return {
		x: a * segment.p0.x + b * segment.c1.x + c * segment.c2.x + d * segment.p3.x,
		y: a * segment.p0.y + b * segment.c1.y + c * segment.c2.y + d * segment.p3.y
	};
}

function boundsOf(path: string) {
	const cubics = parsePath(path);
	const points = cubics.flatMap((segment) =>
		Array.from({ length: 41 }, (_, index) => cubicPoint(segment, index / 40))
	);
	const xs = points.map((point) => point.x);
	const ys = points.map((point) => point.y);
	return {
		minX: Math.min(...xs),
		maxX: Math.max(...xs),
		minY: Math.min(...ys),
		maxY: Math.max(...ys),
		width: Math.max(...xs) - Math.min(...xs),
		height: Math.max(...ys) - Math.min(...ys)
	};
}

function expectFinitePath(path: string) {
	expect(path).not.toMatch(/NaN|undefined|Infinity/);
	expect(path).toMatch(/^M /);
	expect(path.endsWith(' Z')).toBe(true);
}

describe('addColorPath', () => {
	it('defines the approved 68×112.16 App group and connector constants', () => {
		expect(ADD_COLOR_WIDTH).toBe(68);
		expect(ADD_COLOR_HEIGHT).toBe(112.16);
		expect(ADD_COLOR_DISC_RADIUS).toBe(34);
		expect(ADD_COLOR_TAIL_WIDTH).toBe(55);
		expect(ADD_COLOR_TAIL_HEIGHT).toBe(36);
	});

	it('settles into a single silhouette symmetric around x=34 and the horizontal midline', () => {
		const path = addColorPath({ progress: 1 });
		const cubics = parsePath(path);
		expect(cubics).toHaveLength(14);
		expectFinitePath(path);

		const bounds = boundsOf(path);
		expect(bounds.minX).toBeCloseTo(0, 2);
		expect(bounds.maxX).toBeCloseTo(68, 2);
		expect(bounds.minY).toBeCloseTo(0, 2);
		expect(bounds.maxY).toBeCloseTo(112.16, 2);
		expect(bounds.width).toBeCloseTo(68, 2);
		expect(bounds.height).toBeCloseTo(112.16, 2);

		// Connector contours average the Figma 96:4275 exports across the group centre,
		// making the top/bottom stems exactly 8px wide and centred on x=34 (30..38).
		expect(path).toContain('M 61.5 36');
		expect(path).toContain('C 52.941 25.409 54.193 29.113 46.5 22');
		expect(path).toContain('C 38.807 14.887 38 0 38 0');
		expect(path).toContain('C 35.333 0 32.667 0 30 0');
		expect(path).toContain('C 30 0 29.193 14.887 21.5 22');
		expect(path).toContain('C 13.807 29.113 15.059 25.409 6.5 36');
		expect(path).not.toContain('38.5 0');
		expect(path).not.toContain('30.5 0');

		// Every sampled boundary point has matching reflections across both midlines.
		const samples = cubics.flatMap((segment) =>
			Array.from({ length: 21 }, (_, index) => cubicPoint(segment, index / 20))
		);
		for (const point of samples) {
			const mirrorX = ADD_COLOR_WIDTH - point.x;
			const mirrorY = ADD_COLOR_HEIGHT - point.y;
			expect(
				samples.some(
					(candidate) =>
						Math.abs(candidate.x - mirrorX) < 0.003 && Math.abs(candidate.y - point.y) < 0.003
				)
			).toBe(true);
			expect(
				samples.some(
					(candidate) =>
						Math.abs(candidate.x - point.x) < 0.003 && Math.abs(candidate.y - mirrorY) < 0.003
				)
			).toBe(true);
		}
		const topStem = samples.filter((point) => Math.abs(point.y) < 0.003);
		expect(Math.min(...topStem.map((point) => point.x))).toBeCloseTo(30, 2);
		expect(Math.max(...topStem.map((point) => point.x))).toBeCloseTo(38, 2);
		const bottomStem = samples.filter((point) => Math.abs(point.y - ADD_COLOR_HEIGHT) < 0.003);
		expect(Math.min(...bottomStem.map((point) => point.x))).toBeCloseTo(30, 2);
		expect(Math.max(...bottomStem.map((point) => point.x))).toBeCloseTo(38, 2);
	});

	it('offsets the CSS clip silhouette by the bleed while keeping its geometry and symmetry', () => {
		expect(ADD_COLOR_CLIP_BLEED).toBeGreaterThanOrEqual(1);
		for (const progress of [0, 0.5, 1]) {
			const base = parsePath(addColorPath({ progress }));
			const shifted = parsePath(addColorClipPath({ progress }));
			expect(shifted).toHaveLength(base.length);
			const baseBounds = boundsOf(addColorPath({ progress }));
			const shiftedBounds = boundsOf(addColorClipPath({ progress }));
			expect(shiftedBounds.minX).toBeCloseTo(baseBounds.minX + ADD_COLOR_CLIP_BLEED, 2);
			expect(shiftedBounds.maxX).toBeCloseTo(baseBounds.maxX + ADD_COLOR_CLIP_BLEED, 2);
			expect(shiftedBounds.minY).toBeCloseTo(baseBounds.minY + ADD_COLOR_CLIP_BLEED, 2);
			expect(shiftedBounds.maxY).toBeCloseTo(baseBounds.maxY + ADD_COLOR_CLIP_BLEED, 2);
			expect(shiftedBounds.width).toBeCloseTo(baseBounds.width, 2);
			expect(shiftedBounds.height).toBeCloseTo(baseBounds.height, 2);
			for (const [index, segment] of shifted.entries()) {
				const reference = base[index];
				expect(segment.p0.x - reference.p0.x).toBeCloseTo(ADD_COLOR_CLIP_BLEED, 2);
				expect(segment.p0.y - reference.p0.y).toBeCloseTo(ADD_COLOR_CLIP_BLEED, 2);
				expect(segment.p3.y - reference.p3.y).toBeCloseTo(ADD_COLOR_CLIP_BLEED, 2);
			}
			// Shifting both axes preserves mirror symmetry around the shifted centre.
			const samples = shifted.flatMap((segment) =>
				Array.from({ length: 11 }, (_, index) => cubicPoint(segment, index / 10))
			);
			for (const point of samples) {
				const mirrorX = ADD_COLOR_WIDTH + ADD_COLOR_CLIP_BLEED * 2 - point.x;
				expect(
					samples.some(
						(candidate) =>
							Math.abs(candidate.x - mirrorX) < 0.004 && Math.abs(candidate.y - point.y) < 0.004
					)
				).toBe(true);
			}
		}
		expect(addColorClipPath()).toBe(addColorClipPath({ progress: 1 }));
		expectFinitePath(addColorClipPath({ progress: Number.NaN }));
	});

	it('collapses to the 68px disc centred on the 8px gap and interpolates smoothly', () => {
		const collapsed = addColorPath({ progress: 0 });
		const collapsedBounds = boundsOf(collapsed);
		expectFinitePath(collapsed);
		expect(collapsedBounds.width).toBeCloseTo(68, 2);
		expect(collapsedBounds.height).toBeCloseTo(68, 2);
		expect(collapsedBounds.minX).toBeCloseTo(0, 2);
		expect(collapsedBounds.maxX).toBeCloseTo(68, 2);
		expect(collapsedBounds.minY).toBeCloseTo(22.08, 2);
		expect(collapsedBounds.maxY).toBeCloseTo(90.08, 2);
		expect(collapsedBounds.minY + collapsedBounds.maxY).toBeCloseTo(112.16, 2);
		expect(parsePath(collapsed)).toHaveLength(14);

		const progressSteps = [0, 0.25, 0.5, 0.75, 1];
		const paths = progressSteps.map((progress) => addColorPath({ progress }));
		const heights = paths.map((path) => boundsOf(path).height);
		for (let index = 0; index < progressSteps.length; index++) {
			expectFinitePath(paths[index]);
			expect(boundsOf(paths[index]).minY + boundsOf(paths[index]).maxY).toBeCloseTo(112.16, 2);
			if (index > 0) {
				expect(heights[index]).toBeGreaterThan(heights[index - 1]);
				expect(paths[index]).not.toBe(paths[index - 1]);
			}
		}
		expect(heights[0]).toBeCloseTo(68, 2);
		expect(heights[heights.length - 1]).toBeCloseTo(112.16, 2);

		expect(addColorPath()).toBe(addColorPath({ progress: 1 }));
		expect(addColorPath({ progress: -2 })).toBe(collapsed);
		expect(addColorPath({ progress: 3 })).toBe(addColorPath({ progress: 1 }));
		expectFinitePath(addColorPath({ progress: Number.NaN }));
	});
});
