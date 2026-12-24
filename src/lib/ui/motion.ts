/** Shared motion configuration from the Figma Animation page. */
export interface SpringPreset {
	stiffness: number;
	damping: number;
	precision: number;
}

export const MOTION_EASE = {
	swift: 'cubic-bezier(0.514, -0.002, 0.251, 1)',
	settle: 'cubic-bezier(0, 0, 0.58, 1)'
} as const;

export const MOTION_DURATION = {
	fast: 150,
	controls: 500,
	card: 550,
	fade: 400,
	addBubble: 600,
	tag: 900
} as const;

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

/** Reduced motion collapses transitions to an instant state change. */
export function effectiveDuration(durationMs: number, reducedMotion: boolean): number {
	return reducedMotion ? 0 : durationMs;
}

/** App-level reduced-motion override (manual setting, independent of the OS query). */
export function forcedReducedMotion(): boolean {
	return (
		typeof document !== 'undefined' && document.documentElement.dataset.reduceMotion === 'true'
	);
}

export function prefersReducedMotion(): boolean {
	if (forcedReducedMotion()) return true;
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
