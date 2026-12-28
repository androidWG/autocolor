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
	rowOutFade: 'cubic-bezier(0.5, 0, 0.91, 0.45)'
} as const;

/** Named durations in milliseconds mirrored by `--motion-duration-*` in tokens.css. */
export const MOTION_DURATION = {
	fast: 150,
	controls: 300,
	contrast: 400,
	contrastGroup: 480,
	contrastTag: 720
} as const;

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
