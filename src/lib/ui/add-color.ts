import { clamp } from '../generate/stats';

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

export const ADD_COLOR_WIDTH = 68;
export const ADD_COLOR_HEIGHT = 112.16;
export const ADD_COLOR_DISC_RADIUS = 34;
export const ADD_COLOR_TAIL_WIDTH = 55;
export const ADD_COLOR_TAIL_HEIGHT = 36;
/** Keeps the clipped silhouette away from the pixel-snapped background box edge. */
export const ADD_COLOR_CLIP_BLEED = 2;

const CENTER_X = ADD_COLOR_WIDTH / 2;
const CENTER_Y = ADD_COLOR_HEIGHT / 2;
const LEFT_BASE_X = CENTER_X - ADD_COLOR_TAIL_WIDTH / 2;
const RIGHT_BASE_X = CENTER_X + ADD_COLOR_TAIL_WIDTH / 2;
const TOP_BASE_Y = ADD_COLOR_TAIL_HEIGHT;

export interface AddColorShape {
	/** 0 collapses to the 68px disc; 1 reveals the full 68×112.16 connector silhouette. */
	progress?: number;
}

function point(x: number, y: number): Point {
	return { x, y };
}

function round(value: number): number {
	return Math.round(value * 1000) / 1000;
}

function reflectY(value: number): number {
	return ADD_COLOR_HEIGHT - value;
}

function reflectSegment(segment: Cubic): Cubic {
	return {
		p0: point(segment.p3.x, reflectY(segment.p3.y)),
		c1: point(segment.c2.x, reflectY(segment.c2.y)),
		c2: point(segment.c1.x, reflectY(segment.c1.y)),
		p3: point(segment.p0.x, reflectY(segment.p0.y))
	};
}

function mirrorSegmentX(segment: Cubic): Cubic {
	const mirrorX = (x: number) => ADD_COLOR_WIDTH - x;
	return {
		p0: point(mirrorX(segment.p0.x), segment.p0.y),
		c1: point(mirrorX(segment.c1.x), segment.c1.y),
		c2: point(mirrorX(segment.c2.x), segment.c2.y),
		p3: point(mirrorX(segment.p3.x), segment.p3.y)
	};
}

function reverseSegment(segment: Cubic): Cubic {
	return {
		p0: segment.p3,
		c1: segment.c2,
		c2: segment.c1,
		p3: segment.p0
	};
}

function averageSegment(left: Cubic, right: Cubic): Cubic {
	const average = (a: Point, b: Point) => point((a.x + b.x) / 2, (a.y + b.y) / 2);
	return {
		p0: average(left.p0, right.p0),
		c1: average(left.c1, right.c1),
		c2: average(left.c2, right.c2),
		p3: average(left.p3, right.p3)
	};
}

function normalize(vector: Point): Point {
	const length = Math.hypot(vector.x, vector.y);
	return length > 0 ? point(vector.x / length, vector.y / length) : point(0, 0);
}

function arcSegment(center: Point, radius: number, startAngle: number, endAngle: number): Cubic {
	const sweep = Math.abs(endAngle - startAngle);
	const handle = (4 / 3) * Math.tan(sweep / 4) * radius;
	const at = (angle: number) =>
		point(center.x + radius * Math.cos(angle), center.y + radius * Math.sin(angle));
	const tangent = (angle: number) => point(Math.sin(angle), -Math.cos(angle));
	const p0 = at(startAngle);
	const p3 = at(endAngle);
	const startTangent = tangent(startAngle);
	const endTangent = tangent(endAngle);
	return {
		p0,
		c1: point(p0.x + handle * startTangent.x, p0.y + handle * startTangent.y),
		c2: point(p3.x - handle * endTangent.x, p3.y - handle * endTangent.y),
		p3
	};
}

function topExpandedSegments(): Cubic[] {
	// App 96:4275 connector contour symmetrized around x=34: its exported stems span
	// x=30.5..38.5 (centre 34.5), which drifts half a pixel against the 8px gap on
	// fractional swatch widths. Average each mirrored pair, then mirror the left half
	// exactly so the stems span x=30..38 around the gap centre.
	const rightBaseRaw: Cubic = {
		p0: point(RIGHT_BASE_X, TOP_BASE_Y),
		c1: point(53.6091, 25.5652),
		c2: point(54.1308, 29.3221),
		p3: point(46.5, 22)
	};
	const rightBaseMirrored: Cubic = reverseSegment(
		mirrorSegmentX({
			p0: point(21.5, 22),
			c1: point(13.74425, 28.9047),
			c2: point(15.72706, 25.2522),
			p3: point(LEFT_BASE_X, TOP_BASE_Y)
		})
	);
	const rightBase = averageSegment(rightBaseRaw, rightBaseMirrored);

	const rightApproachRaw: Cubic = {
		p0: point(46.5, 22),
		c1: point(38.8692, 14.6779),
		c2: point(38.5, 0),
		p3: point(38.5, 0)
	};
	const rightApproachMirrored: Cubic = reverseSegment(
		mirrorSegmentX({
			p0: point(30.5, 0),
			c1: point(30.5, 0),
			c2: point(29.2557, 15.0953),
			p3: point(21.5, 22)
		})
	);
	const rightApproach = averageSegment(rightApproachRaw, rightApproachMirrored);

	const stem: Cubic = {
		p0: rightApproach.p3,
		c1: point(35.333333, 0),
		c2: point(32.666667, 0),
		p3: point(ADD_COLOR_WIDTH - rightApproach.p3.x, 0)
	};
	const leftApproach = reverseSegment(mirrorSegmentX(rightApproach));
	const leftBase = reverseSegment(mirrorSegmentX(rightBase));
	return [rightBase, rightApproach, stem, leftApproach, leftBase];
}

function expandedSegments(): Cubic[] {
	const top = topExpandedSegments();
	const bottom = top.slice().reverse().map(reflectSegment);
	const theta = Math.asin((CENTER_Y - TOP_BASE_Y) / ADD_COLOR_DISC_RADIUS);
	const handle = (4 / 3) * Math.tan(theta / 4) * ADD_COLOR_DISC_RADIUS;

	const leftIncoming = normalize({
		x: top[4].p3.x - top[4].c2.x,
		y: top[4].p3.y - top[4].c2.y
	});
	const leftOutgoing = normalize({
		x: bottom[0].c1.x - bottom[0].p0.x,
		y: bottom[0].c1.y - bottom[0].p0.y
	});
	const rightIncoming = normalize({
		x: bottom[4].p3.x - bottom[4].c2.x,
		y: bottom[4].p3.y - bottom[4].c2.y
	});
	const rightOutgoing = normalize({
		x: top[0].c1.x - top[0].p0.x,
		y: top[0].c1.y - top[0].p0.y
	});

	const leftTopBase = top[4].p3;
	const leftBottomBase = bottom[0].p0;
	const leftMost = point(0, CENTER_Y);
	const rightTopBase = top[0].p0;
	const rightBottomBase = bottom[4].p3;
	const rightMost = point(ADD_COLOR_WIDTH, CENTER_Y);

	const leftUpper: Cubic = {
		p0: leftTopBase,
		c1: point(leftTopBase.x + leftIncoming.x * handle, leftTopBase.y + leftIncoming.y * handle),
		c2: point(leftMost.x, leftMost.y - handle),
		p3: leftMost
	};
	const leftLower: Cubic = {
		p0: leftMost,
		c1: point(leftMost.x, leftMost.y + handle),
		c2: point(
			leftBottomBase.x - leftOutgoing.x * handle,
			leftBottomBase.y - leftOutgoing.y * handle
		),
		p3: leftBottomBase
	};
	const rightLower: Cubic = {
		p0: rightBottomBase,
		c1: point(
			rightBottomBase.x + rightIncoming.x * handle,
			rightBottomBase.y + rightIncoming.y * handle
		),
		c2: point(rightMost.x, rightMost.y + handle),
		p3: rightMost
	};
	const rightUpper: Cubic = {
		p0: rightMost,
		c1: point(rightMost.x, rightMost.y - handle),
		c2: point(rightTopBase.x - rightOutgoing.x * handle, rightTopBase.y - rightOutgoing.y * handle),
		p3: rightTopBase
	};

	return [...top, leftUpper, leftLower, ...bottom, rightLower, rightUpper];
}

function collapsedSegments(): Cubic[] {
	const radius = ADD_COLOR_DISC_RADIUS;
	const center = point(CENTER_X, CENTER_Y);
	const verticalOffset = CENTER_Y - TOP_BASE_Y;
	const halfChord = Math.sqrt(radius * radius - verticalOffset * verticalOffset);
	const theta = Math.atan2(verticalOffset, halfChord);
	const angles = [
		-theta,
		-Math.PI + theta,
		-Math.PI,
		-Math.PI - theta,
		-2 * Math.PI + theta,
		-2 * Math.PI,
		-2 * Math.PI - theta
	] as const;
	const [upperRight, upperLeft, leftMost, lowerLeft, lowerRight, rightMost, upperRightNext] =
		angles;
	const upperCap = Array.from({ length: 5 }, (_, index) =>
		arcSegment(
			center,
			radius,
			upperRight + ((upperLeft - upperRight) * index) / 5,
			upperRight + ((upperLeft - upperRight) * (index + 1)) / 5
		)
	);
	const lowerCap = Array.from({ length: 5 }, (_, index) =>
		arcSegment(
			center,
			radius,
			lowerLeft + ((lowerRight - lowerLeft) * index) / 5,
			lowerLeft + ((lowerRight - lowerLeft) * (index + 1)) / 5
		)
	);
	return [
		...upperCap,
		arcSegment(center, radius, upperLeft, leftMost),
		arcSegment(center, radius, leftMost, lowerLeft),
		...lowerCap,
		arcSegment(center, radius, lowerRight, rightMost),
		arcSegment(center, radius, rightMost, upperRightNext)
	];
}

function lerpPoint(from: Point, to: Point, progress: number): Point {
	return point(from.x + (to.x - from.x) * progress, from.y + (to.y - from.y) * progress);
}

function lerpSegment(from: Cubic, to: Cubic, progress: number): Cubic {
	return {
		p0: lerpPoint(from.p0, to.p0, progress),
		c1: lerpPoint(from.c1, to.c1, progress),
		c2: lerpPoint(from.c2, to.c2, progress),
		p3: lerpPoint(from.p3, to.p3, progress)
	};
}

/**
 * Build the Add Color bubble silhouette as one continuous closed SVG path.
 * Progress interpolates every cubic segment from the collapsed 68px disc to
 * the full 68×112.16 App connector silhouette, mirroring `swatchPath` so the
 * shape can be driven frame-by-frame by a persistent tween instead of separate
 * disc and vector transitions.
 */
export function addColorPath({ progress = 1 }: AddColorShape = {}): string {
	const value = Number.isFinite(progress) ? clamp(progress, 0, 1) : 0;
	const collapsed = collapsedSegments();
	const expanded = expandedSegments();
	const segments = expanded.map((segment, index) => lerpSegment(collapsed[index], segment, value));
	const formatPoint = (value: Point) => `${round(value.x)} ${round(value.y)}`;
	const commands = [`M ${formatPoint(segments[0].p0)}`];
	for (const segment of segments) {
		commands.push(
			`C ${formatPoint(segment.c1)} ${formatPoint(segment.c2)} ${formatPoint(segment.p3)}`
		);
	}
	commands.push('Z');
	return commands.join(' ');
}

/**
 * The same silhouette as `addColorPath`, shifted by `ADD_COLOR_CLIP_BLEED` on
 * both axes so a CSS `clip-path` element can extend past the bubble box without
 * letting its pixel-snapped background edge clip fractional outline pixels.
 */
export function addColorClipPath(options: AddColorShape = {}): string {
	const offset = ADD_COLOR_CLIP_BLEED;
	return addColorPath(options).replace(/-?\d+(?:\.\d+)?/g, (token) =>
		String(round(Number(token) + offset))
	);
}
