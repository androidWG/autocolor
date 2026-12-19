/**
 * App-theme helpers (distinct from swatch-overlay tone in overlay.ts).
 * Persistence lives in state v2 (src/lib/state.ts).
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

export function applyAppTheme(theme: AppTheme, root: HTMLElement): void {
	root.dataset.theme = theme;
	root.style.colorScheme = theme;
}

export function systemPrefersDark(): boolean {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
	return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function watchSystemTheme(onChange: (prefersDark: boolean) => void): () => void {
	if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
	const media = window.matchMedia('(prefers-color-scheme: dark)');
	const listener = (event: MediaQueryListEvent) => onChange(event.matches);
	media.addEventListener('change', listener);
	return () => media.removeEventListener('change', listener);
}

let activePreference: ThemePreference = 'system';
let stopWatching: (() => void) | null = null;

/** Preference currently applied to the document root. */
export function currentThemePreference(): ThemePreference {
	return activePreference;
}

/** Resolve and apply a preference to the document root. */
export function applyThemePreference(
	preference: ThemePreference,
	root: HTMLElement = document.documentElement
): AppTheme {
	activePreference = preference;
	const theme = resolveTheme(preference, systemPrefersDark());
	applyAppTheme(theme, root);
	return theme;
}

/** Runtime theme switch; callers persist the preference through state v2. */
export function setThemePreference(
	preference: ThemePreference,
	root: HTMLElement = document.documentElement
): AppTheme {
	return applyThemePreference(preference, root);
}

/**
 * Apply the initial preference on startup and follow system changes while the
 * preference is "system". Returns a cleanup for the media-query listener.
 */
export function initAppTheme(
	initialPreference: ThemePreference = activePreference,
	root: HTMLElement = document.documentElement
): () => void {
	stopWatching?.();
	activePreference = initialPreference;

	const applyCurrent = (): void => {
		applyAppTheme(resolveTheme(activePreference, systemPrefersDark()), root);
	};
	applyCurrent();

	const stop = watchSystemTheme(() => {
		if (activePreference === 'system') applyCurrent();
	});
	stopWatching = stop;
	return () => {
		stop();
		if (stopWatching === stop) stopWatching = null;
	};
}
