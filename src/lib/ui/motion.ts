/** Shared motion language from the Figma Animation page and redesign prototype. */
export interface SpringPreset {
	stiffness: number;
	damping: number;
	precision: number;
}

/** Named cubic-bezier curves mirrored by `--motion-ease-*` in tokens.css. */
export const MOTION_EASE = {
	out: 'cubic-bezier(0, 0, 0.58, 1)',
	swift: 'cubic-bezier(0.514, -0.002, 0.251, 1)',
	settle: 'cubic-bezier(0, 0, 0.58, 1)',
	content: 'cubic-bezier(0.05, 0.4, 0.5, 1)',
	fade: 'cubic-bezier(0.5, 0, 0.5, 1)',
	drag: 'cubic-bezier(0.42, 0, 0.24, 1)',
	overshoot: 'cubic-bezier(0.45, 1.45, 0.8, 1)',
	pop: 'cubic-bezier(0.15, 0.52, 0.5, 1)',
	rise: 'cubic-bezier(0.3, -1.2, 0.45, 1)',
	reveal: 'cubic-bezier(0.09, 0.55, 0.5, 1)',
	exit: 'cubic-bezier(0.6, 0, 0.5, 0.9)',
	collapse: 'cubic-bezier(0.5, 0, 0.95, 0.6)',
	actionOut: 'cubic-bezier(0.5, 0, 0.7, 0.7)',
	panelIn: 'cubic-bezier(0, -1.338, 0.127, 1.02)',
	panelScale: 'cubic-bezier(0.15, 0.52, 0.501, 0.997)',
	panelFade: 'cubic-bezier(0.232, 0.531, 0.5, 1)',
	menuIn: 'cubic-bezier(0, 0.209, 0.158, 1.159)',
	menuOut: 'cubic-bezier(0.842, -0.159, 1, 0.791)',
	in: 'cubic-bezier(0.42, 0, 1, 1)',
	rowOut: 'cubic-bezier(0.55, 0, 0.7, 2.2)',
	rowOutScale: 'cubic-bezier(0.5, 0, 0.85, 0.48)',
	rowOutFade: 'cubic-bezier(0.5, 0, 0.91, 0.45)',
	addBubbleIn: 'cubic-bezier(0, 0, 0.206, 0.995)',
	addVectorIn: 'cubic-bezier(0, 0, 0.189, 0.991)',
	addBubbleOut: 'cubic-bezier(0, 0, 0.409, 0.994)',
	addVectorOut: 'cubic-bezier(0.002, 0, 0, 1.005)',
	pickerControlRise: 'cubic-bezier(0.3, -1.2, 0.16, 1.01)',
	pickerControlsCollapse: 'cubic-bezier(0.42, 0, 0.174, 0.992)',
	pickerControlsFill: 'cubic-bezier(0, 0, 0.139, 0.999)',
	formatMorph: 'cubic-bezier(0.42, 0, 0.58, 1)'
} as const;

/** Convert a CSS cubic-bezier token into a JS easing function for tweened geometry. */
export function cubicBezierEasing(definition: string): (t: number) => number {
	const match =
		/^cubic-bezier\(\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*,\s*(-?\d*\.?\d+)\s*\)$/.exec(
			definition.trim()
		);
	if (!match) throw new Error(`Unsupported cubic-bezier definition: ${definition}`);
	const [x1, y1, x2, y2] = match.slice(1).map(Number);
	const cx = 3 * x1;
	const bx = 3 * (x2 - x1) - cx;
	const ax = 1 - cx - bx;
	const cy = 3 * y1;
	const by = 3 * (y2 - y1) - cy;
	const ay = 1 - cy - by;
	const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
	const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
	const sampleDerivativeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;

	return (t: number) => {
		if (t <= 0) return 0;
		if (t >= 1) return 1;
		let guess = t;
		for (let index = 0; index < 8; index++) {
			const current = sampleX(guess);
			const error = current - t;
			if (Math.abs(error) < 1e-6) return sampleY(guess);
			const derivative = sampleDerivativeX(guess);
			if (Math.abs(derivative) < 1e-6) break;
			guess -= error / derivative;
			if (guess < 0 || guess > 1) break;
		}
		let low = 0;
		let high = 1;
		guess = t;
		for (let index = 0; index < 40; index++) {
			const current = sampleX(guess);
			if (Math.abs(current - t) < 1e-6) break;
			if (current < t) low = guess;
			else high = guess;
			guess = (low + high) / 2;
		}
		return sampleY(guess);
	};
}

/** Named durations in milliseconds mirrored by `--motion-duration-*` in tokens.css. */
export const MOTION_DURATION = {
	fast: 150,
	controls: 300,
	contrast: 300,
	contrastGroup: 360,
	contrastPreviewFade: 240,
	contrastTag: 300,
	contrastTagRise: 300,
	contrastTagScale: 260,
	contrastTagFade: 140,
	addBubble: 180,
	addVector: 140,
	addPlus: 180,
	addRotate: 180,
	addFadeOut: 150,
	pickerFrame: 300,
	pickerFrameFade: 300,
	pickerCardOut: 160,
	pickerHandleSlide: 450,
	pickerHandleScale: 350,
	pickerHandleFade: 180,
	pickerControlSlide: 420,
	pickerControlScale: 330,
	pickerControlFade: 165,
	pickerCloseMorph: 300,
	pickerCloseSurface: 400,
	pickerControls: 400,
	pickerControlsOut: 120,
	pickerControlsReturn: 200,
	pickerControlReturn: 80,
	pickerFormat: 220,
	pickerSliderExit: 80,
	pickerSliderSlide: 220,
	pickerSliderScale: 200,
	pickerSliderFade: 110
} as const;

/** Named delays in milliseconds mirrored by `--motion-delay-*` in tokens.css. */
export const MOTION_DELAY = {
	contrastPreviewBody: 40,
	contrastPreviewUi: 70,
	contrastTag: 70,
	contrastStats: 20,
	contrastStat1: 30,
	contrastStat2: 40,
	contrastStat3: 60,
	contrastStat4: 80,
	addRotate: 30,
	pickerControl: 30,
	pickerCardIn: 130,
	pickerControlsReturn: 180,
	pickerControlReturn: 280,
	pickerControlExit1: 0,
	pickerControlExit2: 30,
	pickerControlExit3: 60,
	pickerSlider2: 40,
	pickerSlider3: 80,
	pickerSlider4: 120
} as const;

/** Format-change slider stagger delays (ms), indexed by slider slot (1-based in CSS). */
export const PICKER_SLIDER_DELAYS = [
	0,
	MOTION_DELAY.pickerSlider2,
	MOTION_DELAY.pickerSlider3,
	MOTION_DELAY.pickerSlider4
] as const;

/** Persistent Svelte spring presets from the redesign prototype. */
export const SPRING_PRESETS = {
	notch: { stiffness: 0.26, damping: 0.86, precision: 0.001 },
	controls: { stiffness: 0.24, damping: 0.82, precision: 0.001 },
	card: { stiffness: 0.22, damping: 0.78, precision: 0.001 },
	bubble: { stiffness: 0.3, damping: 0.7, precision: 0.001 }
} satisfies Record<string, SpringPreset>;

export type SpringPresetName = keyof typeof SPRING_PRESETS;

export function springOptions(name: SpringPresetName = 'notch'): SpringPreset {
	return SPRING_PRESETS[name];
}

/** Figma Animation page spring bounce presets (0–1); swatch moves use soft, Add Color uses pop. */
export const SPRING_BOUNCE = {
	soft: 0.25,
	pop: 0.423
} as const;

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

/** Manual attribute check shared by DOM and pure helpers (`data-reduce-motion='true'`). */
export function isReducedMotionAttribute(value: string | undefined | null): boolean {
	return value === 'true';
}

/** Combine the OS query and manual app setting in one place. */
export function resolveReducedMotion(
	osPrefersReduced: boolean,
	manualAttribute: string | undefined | null
): boolean {
	return osPrefersReduced || isReducedMotionAttribute(manualAttribute);
}

/** Reduced motion when either the OS query or the manual app attribute requests it. */
export function reducedMotionActive(osPrefersReduced: boolean): boolean {
	const root = typeof document === 'undefined' ? undefined : document.documentElement;
	return resolveReducedMotion(osPrefersReduced, root?.dataset.reduceMotion);
}

/** App-level reduced-motion override (manual setting, independent of the OS query). */
export function forcedReducedMotion(): boolean {
	return (
		typeof document !== 'undefined' &&
		isReducedMotionAttribute(document.documentElement.dataset.reduceMotion)
	);
}

export function prefersReducedMotion(): boolean {
	const osPrefersReduced =
		typeof window !== 'undefined' &&
		typeof window.matchMedia === 'function' &&
		window.matchMedia(REDUCED_MOTION_QUERY).matches;
	return reducedMotionActive(osPrefersReduced);
}

/** Reduced motion collapses transitions to an instant state change. */
export function effectiveDuration(durationMs: number, reducedMotion: boolean): number {
	return reducedMotion ? 0 : durationMs;
}

/** Reduced motion collapses stagger/delay schedules to instant. */
export function effectiveDelay(delayMs: number, reducedMotion: boolean): number {
	return reducedMotion ? 0 : delayMs;
}

/** Tuned rolling-number timing (seconds) for app hex readouts; edit these to retune. */
export const ROLLING_NUMBER_MOTION = {
	duration: 0.16,
	bounce: 0.1,
	stagger: 0.018,
	speed: 1
} as const;

/** Glyph drum used by app hex readouts in scramble rolling mode. */
export const ROLLING_HEX_SCRAMBLE = '0123456789ABCDEF' as const;

/** Hard bound for every motion sequence from trigger to settled state. */
export const MOTION_SEQUENCE_CAP_MS = 450;

/** Add Color is smaller interaction choreography inside this target window. */
export const ADD_COLOR_SEQUENCE_MIN_MS = 180;
export const ADD_COLOR_SEQUENCE_MAX_MS = 250;

export interface MotionSequencePart {
	duration: number;
	delay?: number;
}

/** Longest trigger-relative end time among a sequence's parts (delays counted). */
export function sequenceSpanMs(parts: readonly MotionSequencePart[]): number {
	return parts.reduce((span, part) => Math.max(span, (part.delay ?? 0) + part.duration), 0);
}

/** Whether a sequence settles within `cap` milliseconds (delays and staggers counted). */
export function sequenceWithinCap(
	parts: readonly MotionSequencePart[],
	cap: number = MOTION_SEQUENCE_CAP_MS
): boolean {
	return sequenceSpanMs(parts) <= cap;
}

/** Figma Color Picker frame enters/exits from this vertical offset (px). */
export const PICKER_FRAME_OFFSET_PX = 40;

/**
 * Leaving picker frame retention. Frame translate, card fade and close X handoff
 * finish by 300ms; the returning pill and its buttons settle by 420ms, and the
 * inert frame stays mounted until 450ms so the Remove handoff and mid-close
 * reopen retarget are continuous.
 */
export const PICKER_FRAME_EXIT_MS = 450;

/** Reduced motion unmounts the leaving picker frame immediately. */
export function pickerFrameExitMs(reducedMotion: boolean): number {
	return effectiveDuration(PICKER_FRAME_EXIT_MS, reducedMotion);
}

/** Dropdown row stagger delays (ms) from the Figma Animation page. */
export const DROPDOWN_ROW_DELAYS = [0, 30, 60, 90, 120, 150, 180, 220] as const;

/** Delay for row `index` in a dropdown with `count` rows. */
export function dropdownRowDelay(index: number, count: number): number {
	if (count === DROPDOWN_ROW_DELAYS.length) {
		return DROPDOWN_ROW_DELAYS[Math.max(0, Math.min(index, count - 1))];
	}
	return Math.max(0, index) * 30;
}

/** Reverse stagger delay when a dropdown closes. */
export function dropdownRowCloseDelay(index: number, count: number): number {
	return dropdownRowDelay(Math.max(0, count - 1 - Math.max(0, index)), count);
}
