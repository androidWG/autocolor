import { chooseInk, DARK_INK, LIGHT_INK, relativeLuminance } from '../color/contrast';

/**
 * Swatch-overlay tone is derived from the color underneath, independent of the
 * app theme. "light" means light ink/glass for dark swatches; "dark" means
 * dark ink/glass for light swatches.
 */
export type OverlayTone = 'light' | 'dark';

export const OVERLAY_LIGHT_INK = LIGHT_INK;
export const OVERLAY_DARK_INK = DARK_INK;

const INK = { light: OVERLAY_LIGHT_INK, dark: OVERLAY_DARK_INK };

/** Pick the overlay ink/glass tone with the higher WCAG contrast against `hex`. */
export function overlayToneFor(hex: string): OverlayTone {
	return chooseInk(hex, INK).ink === OVERLAY_LIGHT_INK ? 'light' : 'dark';
}

/** Ink hex chosen for a swatch, useful for contrast checks and tests. */
export function overlayInkFor(hex: string): string {
	return chooseInk(hex, INK).ink;
}

/** WCAG contrast ratio of the chosen overlay ink over the swatch color. */
export function overlayContrastFor(hex: string): number {
	return chooseInk(relativeLuminance(hex), INK).contrast;
}
