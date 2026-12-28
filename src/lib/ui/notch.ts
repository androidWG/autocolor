import { clamp } from '../generate/stats';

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

export const SWATCH_TOP_RADIUS = 24;
export const SWATCH_BOTTOM_RADIUS = 24;
export const SWATCH_NOTCH_DEPTH = 44;
export const SWATCH_NOTCH_RADIUS = 18;
export const SWATCH_NOTCH_WIDTH = {
	narrow: 48,
	medium: 95,
	wide: 150
} as const;

export const SPLIT_SWATCH_GAP = 8;
export const SPLIT_SWATCH_RADIUS = 24;
export const SPLIT_NOTCH_WIDTH = 49;
export const SPLIT_NOTCH_DEPTH = 39;
export const SPLIT_NOTCH_MOUTH_RADIUS = 18;
export const SPLIT_NOTCH_TIP_RADIUS = 24.5;
/** Picker-open circular facing notch radius: 46px close button + 16px clearance per side. */
export const SPLIT_ROUND_NOTCH_RADIUS = 39;
/** Figma Hover Split top outer notch: 49px core, 18px shoulders, 22px bottom corners, 43px depth. */
export const SPLIT_OUTER_NOTCH_WIDTH = 49;
export const SPLIT_OUTER_NOTCH_DEPTH = 43;
export const SPLIT_OUTER_NOTCH_SHOULDER_RADIUS = 18;
export const SPLIT_OUTER_NOTCH_BOTTOM_RADIUS = 22;

export interface SplitOuterNotch {
	width?: number;
	depth?: number;
	radius?: number;
	bottomRadius?: number;
}

export interface SplitSwatchShape {
	width: number;
	height: number;
	side: 'top' | 'bottom';
	radius?: number;
	notchWidth?: number;
	notchDepth?: number;
	mouthRadius?: number;
	tipRadius?: number;
	roundRadius?: number;
	notch?: SplitOuterNotch | null;
	facing?: 'notch' | 'round';
}

interface RoundFacingNotch {
	centerX: number;
	radius: number;
	fillet: number;
	gapHalf: number;
	depth: number;
	flareHalf: number;
	tangentX: number;
	tangentInset: number;
}

function round(value: number): number {
	return Math.round(value * 1000) / 1000;
}

/**
 * Geometry for the picker-open close-button cutout: a circle centred in the
 * split gap, with concave fillets tangent to both the facing edge and the
 * circle. Uses the dedicated round-notch radius and existing mouth fillet
 * radius; stays finite when clamped to small cards.
 */
function roundFacingNotch(
	width: number,
	height: number,
	cornerRadius: number,
	roundRadius: number,
	mouthRadius: number
): RoundFacingNotch | null {
	const gapHalf = SPLIT_SWATCH_GAP / 2;
	const availableHalf = Math.max(0, width / 2 - cornerRadius);
	const radius = Math.min(roundRadius, availableHalf, gapHalf + height);
	if (height <= 0 || radius <= gapHalf || mouthRadius <= 0) return null;
	const depth = radius - gapHalf;
	const maxFilletByWidth =
		(availableHalf * availableHalf - radius * radius + gapHalf * gapHalf) / (2 * depth);
	const fillet = Math.min(mouthRadius, maxFilletByWidth, height);
	if (!(fillet > 0)) return null;
	const flareHalf = Math.sqrt(radius * radius - gapHalf * gapHalf + 2 * fillet * depth);
	if (!Number.isFinite(flareHalf) || flareHalf > availableHalf + 1e-6) return null;
	return {
		centerX: width / 2,
		radius,
		fillet,
		gapHalf,
		depth,
		flareHalf,
		tangentX: (radius * flareHalf) / (radius + fillet),
		tangentInset: (fillet * depth) / (radius + fillet)
	};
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

/**
 * Build one half of the split swatch silhouette. Both halves are rounded
 * rectangles with a facing-edge Figma notch (49px core, 39px depth, 18px mouth
 * fillets, 24.5px semicircular tip). The top side also accepts the Hover Split
 * top-edge notch (49px core, 18px shoulders, 22px bottom corners, 43px depth);
 * the bottom side ignores it.
 */
export function splitSwatchPath({
	width,
	height,
	side,
	radius = SPLIT_SWATCH_RADIUS,
	notchWidth = SPLIT_NOTCH_WIDTH,
	notchDepth = SPLIT_NOTCH_DEPTH,
	mouthRadius = SPLIT_NOTCH_MOUTH_RADIUS,
	tipRadius = SPLIT_NOTCH_TIP_RADIUS,
	roundRadius = SPLIT_ROUND_NOTCH_RADIUS,
	notch = null,
	facing = 'notch'
}: SplitSwatchShape): string {
	const w = Math.max(width, 0);
	const h = Math.max(height, 0);
	const r = clamp(radius, 0, Math.min(w, h) / 2);
	const k = r * KAPPA;

	const p = (x: number, y: number) => `${round(x)} ${round(y)}`;
	const curve = (c1x: number, c1y: number, c2x: number, c2y: number, x: number, y: number) =>
		`C ${p(c1x, c1y)} ${p(c2x, c2y)} ${p(x, y)}`;
	const arc = (
		centerX: number,
		centerY: number,
		arcRadius: number,
		startX: number,
		startY: number,
		endX: number,
		endY: number,
		direction: 1 | -1
	): string => {
		const startAngle = Math.atan2(startY - centerY, startX - centerX);
		const endAngle = Math.atan2(endY - centerY, endX - centerX);
		let delta = endAngle - startAngle;
		if (direction > 0) {
			if (delta <= 0) delta += Math.PI * 2;
		} else if (delta >= 0) {
			delta -= Math.PI * 2;
		}
		const alpha = (4 / 3) * Math.tan(delta / 4);
		const handle = alpha * arcRadius;
		const startTangentX = -Math.sin(startAngle);
		const startTangentY = Math.cos(startAngle);
		const endTangentX = -Math.sin(endAngle);
		const endTangentY = Math.cos(endAngle);
		return curve(
			startX + handle * startTangentX,
			startY + handle * startTangentY,
			endX - handle * endTangentX,
			endY - handle * endTangentY,
			endX,
			endY
		);
	};

	const commands = [`M ${p(r, 0)}`];

	// Facing-notch geometry shared by both sides.
	const half = clamp(notchWidth / 2, 0, Math.max(0, w / 2 - r));
	const coreWidth = half * 2;
	const left = Math.floor((w - coreWidth) / 2);
	const centerX = left + half;
	const right = left + coreWidth;
	const depth = clamp(notchDepth, 0, h);
	const tip = clamp(tipRadius, 0, Math.min(half, depth));
	const mouth = clamp(mouthRadius, 0, Math.max(0, Math.min(left - r, w - r - right, depth)));
	const hasFacingNotch = facing === 'notch' && half > 0 && depth > 0 && tip > 0;
	const roundNotch =
		facing === 'round' ? roundFacingNotch(w, h, r, roundRadius, mouthRadius) : null;
	const kMouth = mouth * KAPPA;
	const kTip = tip * KAPPA;
	const flareLeft = left - mouth;
	const flareRight = right + mouth;

	const outerHalf = clamp((notch?.width ?? 0) / 2, 0, Math.max(0, w / 2 - r));
	const outerCoreWidth = outerHalf * 2;
	const outerLeft = Math.floor((w - outerCoreWidth) / 2);
	const outerRight = outerLeft + outerCoreWidth;
	const outerDepth = clamp(notch?.depth ?? 0, 0, Math.max(0, h - r));
	const outerShoulder = clamp(
		notch?.radius ?? SPLIT_OUTER_NOTCH_SHOULDER_RADIUS,
		0,
		Math.min(outerHalf, outerDepth, outerLeft - r, w - r - outerRight)
	);
	const outerBottom = clamp(
		notch?.bottomRadius ?? SPLIT_OUTER_NOTCH_BOTTOM_RADIUS,
		0,
		Math.min(outerHalf, Math.max(0, outerDepth - outerShoulder))
	);
	const hasOuterNotch =
		side === 'top' && outerCoreWidth > 0 && outerDepth > 0 && outerShoulder > 0 && outerBottom > 0;

	// Top edge.
	if (side === 'bottom' && roundNotch) {
		const edgeY = 0;
		const inward = 1;
		const circleY = edgeY - inward * roundNotch.gapHalf;
		const tangentY = edgeY + inward * roundNotch.tangentInset;
		const tipY = edgeY + inward * roundNotch.depth;
		const filletY = edgeY + inward * roundNotch.fillet;
		const leftFilletX = roundNotch.centerX - roundNotch.flareHalf;
		const rightFilletX = roundNotch.centerX + roundNotch.flareHalf;
		const leftTangentX = roundNotch.centerX - roundNotch.tangentX;
		const rightTangentX = roundNotch.centerX + roundNotch.tangentX;
		commands.push(
			`H ${round(leftFilletX)}`,
			arc(leftFilletX, filletY, roundNotch.fillet, leftFilletX, edgeY, leftTangentX, tangentY, 1),
			arc(
				roundNotch.centerX,
				circleY,
				roundNotch.radius,
				leftTangentX,
				tangentY,
				roundNotch.centerX,
				tipY,
				-1
			),
			arc(
				roundNotch.centerX,
				circleY,
				roundNotch.radius,
				roundNotch.centerX,
				tipY,
				rightTangentX,
				tangentY,
				-1
			),
			arc(rightFilletX, filletY, roundNotch.fillet, rightTangentX, tangentY, rightFilletX, edgeY, 1)
		);
	} else if (side === 'bottom' && hasFacingNotch) {
		const tipY = depth;
		const centerY = depth - tip;
		commands.push(
			`H ${round(flareLeft)}`,
			curve(flareLeft + kMouth, 0, left, mouth - kMouth, left, mouth),
			`V ${round(centerY)}`,
			curve(left, centerY + kTip, centerX - kTip, tipY, centerX, tipY),
			curve(centerX + kTip, tipY, right, centerY + kTip, right, centerY),
			`V ${round(mouth)}`,
			curve(right, mouth - kMouth, flareRight - kMouth, 0, flareRight, 0)
		);
	} else if (hasOuterNotch) {
		const outerTopLeft = outerLeft - outerShoulder;
		const outerTopRight = outerRight + outerShoulder;
		const kOuterTop = outerShoulder * KAPPA;
		const kOuterBottom = outerBottom * KAPPA;
		const outerSideBottom = outerDepth - outerBottom;
		commands.push(
			`H ${round(outerTopLeft)}`,
			curve(
				outerTopLeft + kOuterTop,
				0,
				outerLeft,
				outerShoulder - kOuterTop,
				outerLeft,
				outerShoulder
			),
			`V ${round(outerSideBottom)}`,
			curve(
				outerLeft,
				outerSideBottom + kOuterBottom,
				outerLeft + outerBottom - kOuterBottom,
				outerDepth,
				outerLeft + outerBottom,
				outerDepth
			),
			`H ${round(outerRight - outerBottom)}`,
			curve(
				outerRight - outerBottom + kOuterBottom,
				outerDepth,
				outerRight,
				outerSideBottom + kOuterBottom,
				outerRight,
				outerSideBottom
			),
			`V ${round(outerShoulder)}`,
			curve(outerRight, outerShoulder - kOuterTop, outerTopRight - kOuterTop, 0, outerTopRight, 0)
		);
	}
	commands.push(`H ${round(w - r)}`);

	// Top-right corner, right edge and bottom-right corner.
	commands.push(
		curve(w - r + k, 0, w, r - k, w, r),
		`V ${round(h - r)}`,
		curve(w, h - r + k, w - r + k, h, w - r, h)
	);

	// Bottom edge.
	if (side === 'top' && roundNotch) {
		const edgeY = h;
		const inward = -1;
		const circleY = edgeY - inward * roundNotch.gapHalf;
		const tangentY = edgeY + inward * roundNotch.tangentInset;
		const tipY = edgeY + inward * roundNotch.depth;
		const filletY = edgeY + inward * roundNotch.fillet;
		const leftFilletX = roundNotch.centerX - roundNotch.flareHalf;
		const rightFilletX = roundNotch.centerX + roundNotch.flareHalf;
		const leftTangentX = roundNotch.centerX - roundNotch.tangentX;
		const rightTangentX = roundNotch.centerX + roundNotch.tangentX;
		commands.push(
			`H ${round(rightFilletX)}`,
			arc(
				rightFilletX,
				filletY,
				roundNotch.fillet,
				rightFilletX,
				edgeY,
				rightTangentX,
				tangentY,
				1
			),
			arc(
				roundNotch.centerX,
				circleY,
				roundNotch.radius,
				rightTangentX,
				tangentY,
				roundNotch.centerX,
				tipY,
				-1
			),
			arc(
				roundNotch.centerX,
				circleY,
				roundNotch.radius,
				roundNotch.centerX,
				tipY,
				leftTangentX,
				tangentY,
				-1
			),
			arc(leftFilletX, filletY, roundNotch.fillet, leftTangentX, tangentY, leftFilletX, edgeY, 1)
		);
	} else if (side === 'top' && hasFacingNotch) {
		const tipY = h - depth;
		const centerY = h - depth + tip;
		commands.push(
			`H ${round(flareRight)}`,
			curve(flareRight - kMouth, h, right, h - mouth + kMouth, right, h - mouth),
			`V ${round(centerY)}`,
			curve(right, centerY - kTip, centerX + kTip, tipY, centerX, tipY),
			curve(centerX - kTip, tipY, left, centerY - kTip, left, centerY),
			`V ${round(h - mouth)}`,
			curve(left, h - mouth + kMouth, flareLeft + kMouth, h, flareLeft, h)
		);
	}
	commands.push(`H ${round(r)}`);

	// Bottom-left corner, left edge, top-left corner.
	commands.push(
		curve(r - k, h, 0, h - r + k, 0, h - r),
		`V ${round(r)}`,
		curve(0, r - k, r - k, 0, r, 0),
		'Z'
	);

	return commands.join(' ');
}
