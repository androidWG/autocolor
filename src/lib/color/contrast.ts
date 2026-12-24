import { hexToLab, hexToRgb, luminance } from './color';

/**
 * WCAG contrast helpers. Relative luminance is shared with the overlay-tone
 * choice and the Contrast Check view so both use one threshold definition.
 */

export const LIGHT_INK = '#f5f5f5';
export const DARK_INK = '#191919';

export const WCAG_BLACK = '#000000';
export const WCAG_WHITE = '#ffffff';

export type WcagLevel = 'AA' | 'AAA';
export type WcagTextKind = 'normal' | 'large' | 'ui';

/**
 * WCAG 2.2 minimum contrast ratios. AAA defines enhanced text criteria only;
 * non-text/UI keeps the 3:1 AA floor for consistency in pass/fail checks.
 */
export const WCAG_THRESHOLDS: Record<WcagLevel, Record<WcagTextKind, number>> = {
	AA: { normal: 4.5, large: 3, ui: 3 },
	AAA: { normal: 7, large: 4.5, ui: 3 }
};

export function wcagThreshold(kind: WcagTextKind, level: WcagLevel = 'AA'): number {
	return WCAG_THRESHOLDS[level][kind];
}

/** Contrast pass is inclusive at the WCAG threshold; non-finite ratios fail. */
export function passesWcag(ratio: number, kind: WcagTextKind, level: WcagLevel = 'AA'): boolean {
	return Number.isFinite(ratio) && ratio >= wcagThreshold(kind, level);
}

/** Relative luminance (WCAG) of a hex colour, via the shared colour engine. */
export function relativeLuminance(hex: string): number {
	return luminance(hex);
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

export interface InkChoice {
	ink: string;
	contrast: number;
}

const DEFAULT_INK: InkOption = { light: LIGHT_INK, dark: DARK_INK };

/**
 * Pick the ink with the higher contrast against `background` (hex or a
 * pre-computed luminance). Ties prefer light ink.
 */
export function chooseInk(background: string | number, ink: InkOption = DEFAULT_INK): InkChoice {
	const bgLuminance = typeof background === 'number' ? background : relativeLuminance(background);
	const lightContrast = contrastRatioFromLuminance(bgLuminance, relativeLuminance(ink.light));
	const darkContrast = contrastRatioFromLuminance(bgLuminance, relativeLuminance(ink.dark));
	return lightContrast >= darkContrast
		? { ink: ink.light, contrast: lightContrast }
		: { ink: ink.dark, contrast: darkContrast };
}

export type ForegroundMode = 'auto' | 'black' | 'white' | 'current';

export interface ForegroundOptions {
	/** Selection rule; defaults to `'auto'` (best of pure black and white). */
	mode?: ForegroundMode;
	/** Current preview foreground, used only by `mode: 'current'`. */
	current?: string;
}

/**
 * Pick a foreground colour against `background`. Automatic mode compares pure
 * black and white, preferring black at an exact tie. Explicit black/white modes
 * return that candidate. Current mode uses the supplied preview colour and
 * falls back to automatic selection when it is absent.
 */
export function chooseForeground(
	background: string | number,
	{ mode = 'auto', current }: ForegroundOptions = {}
): InkChoice {
	const bgLuminance = typeof background === 'number' ? background : relativeLuminance(background);
	const blackContrast = contrastRatioFromLuminance(bgLuminance, 0);

	if (mode === 'black') return { ink: WCAG_BLACK, contrast: blackContrast };
	if (mode === 'current' && current !== undefined) {
		return {
			ink: current,
			contrast: contrastRatioFromLuminance(bgLuminance, relativeLuminance(current))
		};
	}

	const whiteContrast = contrastRatioFromLuminance(bgLuminance, 1);
	if (mode === 'white') return { ink: WCAG_WHITE, contrast: whiteContrast };
	return blackContrast >= whiteContrast
		? { ink: WCAG_BLACK, contrast: blackContrast }
		: { ink: WCAG_WHITE, contrast: whiteContrast };
}

export interface ContrastStats {
	/** Shortest circular CIELAB hue separation, degrees (0..180). */
	deltaH: number;
	/** Normalised CIELAB lightness difference, magnitude (0..1). */
	deltaL: number;
	/** Signed APCA 0.1.9 lightness contrast, text over background. */
	lc: number;
}

function labHue(hex: string): number | null {
	const [, a, b] = hexToLab(hex);
	if (Math.hypot(a, b) < 1e-4) return null;
	return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
}

/** Shortest circular CIELAB hue separation between two colours, in degrees. */
export function deltaH(hexA: string, hexB: string): number {
	const hueA = labHue(hexA);
	const hueB = labHue(hexB);
	if (hueA === null || hueB === null) return 0;
	const raw = Math.abs(hueA - hueB) % 360;
	return raw > 180 ? 360 - raw : raw;
}

/** Normalised magnitude of the CIELAB lightness difference (|ΔL*| / 100). */
export function deltaL(hexA: string, hexB: string): number {
	return Math.abs(hexToLab(hexA)[0] - hexToLab(hexB)[0]) / 100;
}

/* APCA W3 0.1.9 (Myndex) constants and signed polarity:
 * positive = dark text on light background, negative = light text on dark. */
const APCA = {
	mainTrc: 2.4,
	rCo: 0.2126729,
	gCo: 0.7151522,
	bCo: 0.072175,
	normBg: 0.56,
	normTxt: 0.57,
	revTxt: 0.62,
	revBg: 0.65,
	blkThrs: 0.022,
	blkClmp: 1.414,
	scaleBoW: 1.14,
	scaleWoB: 1.14,
	loBoWOffset: 0.027,
	loWoBOffset: 0.027,
	deltaYmin: 0.0005,
	loClip: 0.1
} as const;

function apcaLuminance(hex: string): number {
	const { r, g, b } = hexToRgb(hex);
	const channel = (value: number) =>
		Math.pow(Math.min(255, Math.max(0, value)) / 255, APCA.mainTrc);
	return APCA.rCo * channel(r) + APCA.gCo * channel(g) + APCA.bCo * channel(b);
}

function softClampApca(y: number): number {
	return y > APCA.blkThrs ? y : y + Math.pow(APCA.blkThrs - y, APCA.blkClmp);
}

/** Signed APCA lightness contrast (`Lc`) for `textHex` over `backgroundHex`. */
export function apcaContrast(textHex: string, backgroundHex: string): number {
	const textY = softClampApca(apcaLuminance(textHex));
	const backgroundY = softClampApca(apcaLuminance(backgroundHex));
	if (Math.abs(backgroundY - textY) < APCA.deltaYmin) return 0;

	let sapc: number;
	let output: number;
	if (backgroundY > textY) {
		sapc = (Math.pow(backgroundY, APCA.normBg) - Math.pow(textY, APCA.normTxt)) * APCA.scaleBoW;
		output = sapc < APCA.loClip ? 0 : sapc - APCA.loBoWOffset;
	} else {
		sapc = (Math.pow(backgroundY, APCA.revBg) - Math.pow(textY, APCA.revTxt)) * APCA.scaleWoB;
		output = sapc > -APCA.loClip ? 0 : sapc + APCA.loWoBOffset;
	}
	return output * 100;
}

/** Hue, lightness, and APCA statistics for a text/background colour pair. */
export function contrastStats(textHex: string, backgroundHex: string): ContrastStats {
	return {
		deltaH: deltaH(textHex, backgroundHex),
		deltaL: deltaL(textHex, backgroundHex),
		lc: apcaContrast(textHex, backgroundHex)
	};
}
