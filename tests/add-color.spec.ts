import { describe, expect, it } from 'vitest';
import {
	ADD_COLOR_DISC_RADIUS,
	ADD_COLOR_HEIGHT,
	ADD_COLOR_TAIL_HEIGHT,
	ADD_COLOR_TAIL_WIDTH,
	ADD_COLOR_WIDTH,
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

	it('settles into a single symmetric silhouette matching the exact App connector curves', () => {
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

		// Top and bottom connector contours keep the exact Figma 96:4275 cubic anchors/controls.
		expect(path).toContain('M 61.5 36');
		expect(path).toContain('C 53.609 25.565 54.131 29.322 46.5 22');
		expect(path).toContain('C 38.869 14.678 38.5 0 38.5 0');
		expect(path).toContain('C 30.5 0 29.256 15.095 21.5 22');
		expect(path).toContain('C 13.744 28.905 15.727 25.252 6.5 36');
		expect(path).toContain('C 15.727 86.908 13.744 83.255 21.5 90.16');
		expect(path).toContain('C 29.256 97.065 30.5 112.16 30.5 112.16');
		expect(path).toContain('C 38.5 112.16 38.869 97.482 46.5 90.16');
		expect(path).toContain('C 54.131 82.838 53.609 86.595 61.5 76.16');

		// Every sampled boundary point has a matching reflection across the group midline.
		const samples = cubics.flatMap((segment) =>
			Array.from({ length: 11 }, (_, index) => cubicPoint(segment, index / 10))
		);
		for (const point of samples) {
			const mirrorY = ADD_COLOR_HEIGHT - point.y;
			expect(
				samples.some(
					(candidate) =>
						Math.abs(candidate.x - point.x) < 1e-3 && Math.abs(candidate.y - mirrorY) < 1e-3
				)
			).toBe(true);
		}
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
