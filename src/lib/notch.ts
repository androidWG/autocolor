const KAPPA = 0.5522847498;

export interface SwatchShape {
	width: number;
	height: number;
	topRadius?: number;
	bottomRadius?: number;
	notchWidth?: number;
	notchDepth?: number;
	notchRadius?: number;
}

export const SWATCH_TOP_RADIUS = 18;
export const SWATCH_BOTTOM_RADIUS = 24;
export const SWATCH_NOTCH_DEPTH = 44;
export const SWATCH_NOTCH_RADIUS = 18;
export const SWATCH_NOTCH_WIDTH = {
	narrow: 48,
	medium: 95,
	wide: 150
} as const;

function clamp(value: number, min: number, max: number): number {
	return Math.min(Math.max(value, min), max);
}

function round(value: number): number {
	return Math.round(value * 1000) / 1000;
}

/**
 * Build the swatch silhouette as one continuous SVG path. The notch is a
 * parameterised cutout at the top edge, so its width and depth can be driven
 * by springs without swapping shapes.
 */
export function swatchPath({
	width,
	height,
	topRadius = SWATCH_TOP_RADIUS,
	bottomRadius = SWATCH_BOTTOM_RADIUS,
	notchWidth = 0,
	notchDepth = 0,
	notchRadius = SWATCH_NOTCH_RADIUS
}: SwatchShape): string {
	const w = Math.max(width, 0);
	const h = Math.max(height, 0);
	const rt = clamp(topRadius, 0, Math.min(w, h) / 2);
	const rb = clamp(bottomRadius, 0, Math.min(w, h) / 2);
	const center = w / 2;

	const availableHalfWidth = Math.max(0, center - rt);
	const half = clamp(notchWidth / 2, 0, availableHalfWidth);
	const depth = clamp(notchDepth, 0, Math.max(0, h - rb));
	const radius = Math.min(notchRadius, half, depth / 2);

	const p = (x: number, y: number) => `${round(x)} ${round(y)}`;
	const curve = (c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number) =>
		`C ${p(c1x, c1y)} ${p(c2x, c2y)} ${p(x, y)}`;

	const topRightStart = w - rt;
	const bottomRightStart = h - rb;
	const commands = [`M ${p(rt, 0)}`];

	if (half > 0 && depth > 0 && radius > 0) {
		const left = center - half;
		const right = center + half;
		const topLeft = left - radius;
		const topRight = right + radius;
		const k = radius * KAPPA;

		commands.push(
			`H ${round(topLeft)}`,
			curve(topLeft + k, 0, left, radius - k, left, radius),
			`V ${round(depth - radius)}`,
			curve(left, depth - radius + k, left + radius - k, depth, left + radius, depth),
			`H ${round(right - radius)}`,
			curve(right - radius + k, depth, right, depth - radius + k, right, depth - radius),
			`V ${round(radius)}`,
			curve(right, radius - k, topRight - k, 0, topRight, 0)
		);
	}

	const topCurveRight = rt * KAPPA;
	const bottomCurveRight = rb * KAPPA;
	const bottomCurveLeft = rb * KAPPA;
	const topCurveLeft = rt * KAPPA;

	commands.push(
		`H ${round(topRightStart)}`,
		curve(topRightStart + topCurveRight, 0, w, rt - topCurveRight, w, rt),
		`V ${round(bottomRightStart)}`,
		curve(w, bottomRightStart + bottomCurveRight, w - rb + bottomCurveRight, h, w - rb, h),
		`H ${round(rb)}`,
		curve(rb - bottomCurveLeft, h, 0, bottomRightStart + bottomCurveLeft, 0, bottomRightStart),
		`V ${round(rt)}`,
		curve(0, rt - topCurveLeft, rt - topCurveLeft, 0, rt, 0),
		'Z'
	);

	return commands.join(' ');
}
