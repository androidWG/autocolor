import { luminance, normaliseHex } from './color';

/**
 * Swatch-overlay tone is derived from the color underneath, independent of the
 * app theme. "light" means light ink/glass for dark swatches; "dark" means
 * dark ink/glass for light swatches.
 */
export type OverlayTone = 'light' | 'dark';

export const OVERLAY_LIGHT_INK = '#f5f5f5';
export const OVERLAY_DARK_INK = '#191919';

const LIGHT_INK_LUMINANCE = luminance(OVERLAY_LIGHT_INK);
const DARK_INK_LUMINANCE = luminance(OVERLAY_DARK_INK);

function contrastRatio(a: number, b: number): number {
	const lighter = Math.max(a, b);
	const darker = Math.min(a, b);
	return (lighter + 0.05) / (darker + 0.05);
}

/** Pick the overlay ink/glass tone with the higher WCAG contrast against `hex`. */
export function overlayToneFor(hex: string): OverlayTone {
	const background = luminance(normaliseHex(hex));
	const lightContrast = contrastRatio(background, LIGHT_INK_LUMINANCE);
	const darkContrast = contrastRatio(background, DARK_INK_LUMINANCE);
	return lightContrast >= darkContrast ? 'light' : 'dark';
}

/** Ink hex chosen for a swatch, useful for contrast checks and tests. */
export function overlayInkFor(hex: string): string {
	return overlayToneFor(hex) === 'light' ? OVERLAY_LIGHT_INK : OVERLAY_DARK_INK;
}

/** WCAG contrast ratio of the chosen overlay ink over the swatch color. */
export function overlayContrastFor(hex: string): number {
	const background = luminance(normaliseHex(hex));
	const ink = overlayToneFor(hex) === 'light' ? LIGHT_INK_LUMINANCE : DARK_INK_LUMINANCE;
	return contrastRatio(background, ink);
}
