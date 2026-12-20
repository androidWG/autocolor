/**
 * App-theme helpers (distinct from swatch-overlay tone in overlay.ts).
 * Persistence lives in state v2 (src/lib/state/storage.ts).
 */

export type ThemePreference = 'system' | 'light' | 'dark';
export type AppTheme = 'light' | 'dark';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['system', 'light', 'dark'];

export function isThemePreference(value: unknown): value is ThemePreference {
	return typeof value === 'string' && (THEME_PREFERENCES as readonly string[]).includes(value);
}

export function resolveTheme(preference: ThemePreference, systemPrefersDark: boolean): AppTheme {
	if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
	return preference;
}

/** Single apply API: writes the resolved theme and color-scheme on `root`. */
export function applyAppTheme(theme: AppTheme, root: HTMLElement): void {
	root.dataset.theme = theme;
	root.style.colorScheme = theme;
}

export function systemPrefersDark(): boolean {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
	return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

let activePreference: ThemePreference = 'system';
let stopWatching: (() => void) | null = null;

/** Preference currently applied to the document root. */
export function currentThemePreference(): ThemePreference {
	return activePreference;
}

/**
 * Single watch API: follows system colour-scheme changes while the preference
 * is "system" and re-applies through the one apply path.
 */
export function watchAppTheme(
	preference: ThemePreference,
	root: HTMLElement = document.documentElement
): () => void {
	stopWatching?.();
	activePreference = preference;

	const applyCurrent = (): void => {
		applyAppTheme(resolveTheme(activePreference, systemPrefersDark()), root);
	};
	applyCurrent();

	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
		stopWatching = null;
		return () => {};
	}
	const media = window.matchMedia('(prefers-color-scheme: dark)');
	const listener = (): void => {
		if (activePreference === 'system') applyCurrent();
	};
	media.addEventListener('change', listener);
	const stop = (): void => {
		media.removeEventListener('change', listener);
		if (stopWatching === stop) stopWatching = null;
	};
	stopWatching = stop;
	return stop;
}

/** Resolve and apply a preference through the single apply path. */
export function setThemePreference(
	preference: ThemePreference,
	root: HTMLElement = document.documentElement
): AppTheme {
	activePreference = preference;
	const theme = resolveTheme(preference, systemPrefersDark());
	applyAppTheme(theme, root);
	return theme;
}

/** Alias kept for callers that only apply once without watching. */
export const applyThemePreference = setThemePreference;

/**
 * Apply the initial preference on startup and follow system changes while the
 * preference is "system". Returns a cleanup for the media-query listener.
 */
export function initAppTheme(
	initialPreference: ThemePreference = activePreference,
	root: HTMLElement = document.documentElement
): () => void {
	return watchAppTheme(initialPreference, root);
}
