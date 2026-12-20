import { hexToRgb, normaliseHex } from './color';

/**
 * WCAG contrast helpers. Relative luminance is shared with the overlay-tone
 * choice and the Contrast Check view so both use one threshold definition.
 */

export const LIGHT_INK = '#f5f5f5';
export const DARK_INK = '#191919';

/** Relative luminance (WCAG) of an sRGB channel triplet. */
export function luminanceFromRgb(r: number, g: number, b: number): number {
	const linear = (channel: number): number => {
		const c = channel / 255;
		return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
	};
	return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}

/** Relative luminance of a hex colour. */
export function relativeLuminance(hex: string): number {
	const { r, g, b } = hexToRgb(normaliseHex(hex));
	return luminanceFromRgb(r, g, b);
}

/** WCAG 2 contrast ratio between two relative luminances. */
export function contrastRatioFromLuminance(a: number, b: number): number {
	const lighter = Math.max(a, b);
	const darker = Math.min(a, b);
	return (lighter + 0.05) / (darker + 0.05);
}

/** WCAG 2 contrast ratio between two hex colours. */
export function contrastRatio(hexA: string, hexB: string): number {
	return contrastRatioFromLuminance(relativeLuminance(hexA), relativeLuminance(hexB));
}

export interface InkOption {
	light: string;
	dark: string;
}

const DEFAULT_INK: InkOption = { light: LIGHT_INK, dark: DARK_INK };

/**
 * Pick the ink with the higher contrast against `background` (hex or a
 * pre-computed luminance). Ties prefer light ink.
 */
export function chooseInk(
	background: string | number,
	ink: InkOption = DEFAULT_INK
): { ink: string; contrast: number } {
	const bgLuminance = typeof background === 'number' ? background : relativeLuminance(background);
	const lightContrast = contrastRatioFromLuminance(bgLuminance, relativeLuminance(ink.light));
	const darkContrast = contrastRatioFromLuminance(bgLuminance, relativeLuminance(ink.dark));
	return lightContrast >= darkContrast
		? { ink: ink.light, contrast: lightContrast }
		: { ink: ink.dark, contrast: darkContrast };
}
