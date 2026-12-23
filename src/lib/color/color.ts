/*
 * Project colour API, backed by Culori (`culori/fn`, tree-shaken).
 *
 * Only the modes we use are registered: rgb, hsl, hsv, hwb, lab, lch, oklab,
 * oklch, plus lab65 and lrgb (needed by CIEDE2000 and WCAG luminance) and
 * xyz50/xyz65 (Lab and Oklab pipelines). Hue is in degrees, RGB channels are
 * 0..255 and HSV/HSL/CMYK percentages are 0..100 at this boundary; Culori's
 * 0..1 channels stay internal.
 *
 * Hex strings are stored bare as six lowercase digits ("f8fcda"). Format for
 * display with formatHex(); picker strings (Hex/HSB/HSL/RGB/CMYK/LAB) come
 * from formatPickerColor().
 */

import {
	converter,
	differenceCiede2000,
	formatHex as culoriFormatHex,
	inGamut,
	modeHsl,
	modeHsv,
	modeHwb,
	modeLab,
	modeLab65,
	modeLch,
	modeLrgb,
	modeOklab,
	modeOklch,
	modeRgb,
	modeXyz50,
	modeXyz65,
	serializeHex,
	toGamut,
	useMode,
	wcagLuminance,
	type Color
} from 'culori/fn';

/* Register the colour modes used anywhere in the app. */
for (const mode of [
	modeRgb,
	modeHsl,
	modeHsv,
	modeHwb,
	modeLab,
	modeLab65,
	modeLch,
	modeLrgb,
	modeOklab,
	modeOklch,
	modeXyz50,
	modeXyz65
]) {
	useMode(mode);
}

const toRgb = converter('rgb');
const toHsv = converter('hsv');
const toHsl = converter('hsl');
const toLab = converter('lab65');
const toCielab = converter('lab');
const toOklch = converter('oklch');
const oklchIntoRgbGamut = toGamut('rgb', 'oklch');
const labIntoRgbGamut = toGamut('rgb', 'lch');
const isInRgbGamut = inGamut('rgb');
const ciede2000 = differenceCiede2000();

export type Hex = string;

export interface Rgb {
	/** Red, 0..255. */
	r: number;
	/** Green, 0..255. */
	g: number;
	/** Blue, 0..255. */
	b: number;
}

/** HSB/HSV with hue 0..360 and saturation/value 0..100. */
export interface Hsv {
	h: number;
	s: number;
	v: number;
}

/** HSL with hue 0..360 and saturation/lightness 0..100. */
export interface Hsl {
	h: number;
	s: number;
	l: number;
}

/** Device CMYK percentages, 0..100 each. */
export interface Cmyk {
	c: number;
	m: number;
	y: number;
	k: number;
}

/** CIELAB as [L, a, b], D65 white point (Culori lab65). */
export type Lab = [number, number, number];

/** CIELAB D50 [L, a, b], used by the picker and its copy strings. */
export type PickerLab = [number, number, number];

/** Oklab as [L, a, b]. L is 0..1, a and b are roughly -0.4..0.4. */
export type Oklab = [number, number, number];

/**
 * Oklch, the cylindrical form of Oklab. `l` is 0..1, `c` is chroma (0..~0.4
 * for sRGB colours) and `h` is hue in degrees, 0..360. Achromatic colours use
 * hue 0.
 */
export interface Oklch {
	l: number;
	c: number;
	h: number;
}

export type Random = () => number;

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

const wrapHue = (hue: number) => ((hue % 360) + 360) % 360;

function requireColor(hex: string): Color {
	const parsed = toRgb(normaliseHex(hex));
	if (!parsed) throw new Error('bad hex: ' + hex);
	return parsed;
}

/* ---------------- hex <-> rgb ---------------- */

/** Project domain hex: 3/6 digits, optional leading `#`, normalised to bare lowercase. */
export function normaliseHex(value: string): string {
	let h = String(value).trim().replace(/^#/, '').toLowerCase();
	if (/^[0-9a-f]{3}$/.test(h)) {
		h = h
			.split('')
			.map((c) => c + c)
			.join('');
	}
	if (!/^[0-9a-f]{6}$/.test(h)) throw new Error('bad hex: ' + value);
	return h;
}

export function isHex(value: string): boolean {
	try {
		normaliseHex(value);
		return true;
	} catch {
		return false;
	}
}

/**
 * Normalise picker hex input: trim, strip one leading `#`, drop the alpha byte
 * from 8-digit input, expand 3-digit shorthand, uppercase. Returns null for
 * partial or invalid input so the field can keep the user's text and revert on
 * commit.
 */
export function normaliseHexInput(value: string): string | null {
	let h = String(value).trim().replace(/^#/, '');
	if (/^[0-9a-fA-F]{8}$/.test(h)) h = h.slice(0, 6);
	if (/^[0-9a-fA-F]{3}$/.test(h)) {
		h = h
			.split('')
			.map((c) => c + c)
			.join('');
	}
	return /^[0-9a-fA-F]{6}$/.test(h) ? h.toUpperCase() : null;
}

/** Display hex with a leading `#`, lowercase (`#f8fcda`). */
export function formatHex(hex: string): string {
	const formatted = culoriFormatHex(normaliseHex(hex));
	if (!formatted) throw new Error('bad hex: ' + hex);
	return formatted;
}

export function hexToRgb(value: string): Rgb {
	const rgb = requireColor(value) as { r: number; g: number; b: number };
	return { r: rgb.r * 255, g: rgb.g * 255, b: rgb.b * 255 };
}

/** Bare lowercase hex from RGB channels (0..255, clamped). */
export function rgbToHex({ r, g, b }: Rgb): string {
	const clamped = (channel: number) =>
		Number.isFinite(channel) ? clamp(channel, 0, 255) / 255 : 0;
	const formatted = serializeHex({ mode: 'rgb', r: clamped(r), g: clamped(g), b: clamped(b) });
	if (!formatted) throw new Error('bad rgb');
	return formatted.slice(1);
}

export function randomHex(random?: Random): string {
	const n = Math.floor((random ?? Math.random)() * 0x1000000);
	return n.toString(16).padStart(6, '0');
}

/* ---------------- hsv / hsl ---------------- */

export function hexToHsv(value: string): Hsv {
	const hsv = toHsv(requireColor(value)) as { h?: number; s: number; v: number };
	return { h: hsv.h ?? 0, s: hsv.s * 100, v: hsv.v * 100 };
}

/** Bare lowercase hex from HSB/HSV (hue degrees, saturation/value 0..100). */
export function hsvToHex({ h, s, v }: Hsv): string {
	const rgb = toRgb({
		mode: 'hsv',
		h: wrapHue(h),
		s: Number.isFinite(s) ? clamp(s, 0, 100) / 100 : 0,
		v: Number.isFinite(v) ? clamp(v, 0, 100) / 100 : 0
	});
	const formatted = serializeHex(rgb);
	if (!formatted) throw new Error('bad hsv');
	return formatted.slice(1);
}

export function hexToHsl(value: string): Hsl {
	const hsl = toHsl(requireColor(value)) as { h?: number; s: number; l: number };
	return { h: hsl.h ?? 0, s: hsl.s * 100, l: hsl.l * 100 };
}

/** Bare lowercase hex from HSL (hue degrees, saturation/lightness 0..100). */
export function hslToHex({ h, s, l }: Hsl): string {
	const rgb = toRgb({
		mode: 'hsl',
		h: wrapHue(h),
		s: Number.isFinite(s) ? clamp(s, 0, 100) / 100 : 0,
		l: Number.isFinite(l) ? clamp(l, 0, 100) / 100 : 0
	});
	const formatted = serializeHex(rgb);
	if (!formatted) throw new Error('bad hsl');
	return formatted.slice(1);
}

/* ---------------- lab / oklab / oklch ---------------- */

export function hexToLab(value: string): Lab {
	const lab = toLab(requireColor(value)) as { l: number; a: number; b: number };
	return [lab.l, lab.a, lab.b];
}

function labToRgb({ l, a, b }: { l: number; a: number; b: number }) {
	return serializeHex(toRgb({ mode: 'lab65', l, a, b }))?.slice(1);
}

/** Bare lowercase hex from D65 Lab, gamut-mapped into sRGB. */
export function labToHex([l, a, b]: Lab): string {
	const mapped = labIntoRgbGamut({ mode: 'lab65', l, a, b });
	const formatted = serializeHex(mapped);
	if (!formatted) throw new Error('bad lab');
	return formatted.slice(1);
}

/** CIELAB D50 [L, a, b] used by the picker and its copy strings. */
export function hexToPickerLab(value: string): PickerLab {
	const lab = toCielab(requireColor(value)) as { l: number; a: number; b: number };
	return [lab.l, lab.a, lab.b];
}

/**
 * Picker-only CIELAB D50 to sRGB hex, gamut-mapped into sRGB. Keeps the
 * general D65 `hexToLab`/`labToHex` contracts above unchanged.
 */
export function pickerLabToHex([l, a, b]: PickerLab): string {
	const mapped = labIntoRgbGamut({ mode: 'lab', l, a, b });
	const formatted = serializeHex(mapped);
	if (!formatted) throw new Error('bad picker lab');
	return formatted.slice(1);
}

/**
 * Blend two colours in Lab space (D65). A perceptual midpoint between
 * neighbouring swatches reads better than an sRGB average.
 */
export function mixHex(hexA: string, hexB: string, ratio = 0.5): string {
	const a = hexToLab(hexA);
	const b = hexToLab(hexB);
	const mixed = labToRgb({
		l: a[0] + (b[0] - a[0]) * ratio,
		a: a[1] + (b[1] - a[1]) * ratio,
		b: a[2] + (b[2] - a[2]) * ratio
	});
	if (!mixed) throw new Error('bad mix');
	return mixed;
}

export function hexToOklch(value: string): Oklch {
	const colour = toOklch(requireColor(value)) as { l: number; c: number; h?: number };
	return { l: colour.l, c: colour.c, h: colour.h ?? 0 };
}

export function oklchToLab(oklch: Oklch): Lab {
	const lab = toLab({ mode: 'oklch', l: oklch.l, c: oklch.c, h: oklch.h }) as {
		l: number;
		a: number;
		b: number;
	};
	return [lab.l, lab.a, lab.b];
}

export function isInGamut(oklch: Oklch): boolean {
	return isInRgbGamut({ mode: 'oklch', l: oklch.l, c: oklch.c, h: oklch.h });
}

/**
 * Convert an Oklch colour to bare lowercase hex, gamut-mapping out-of-sRGB
 * colours into sRGB by reducing chroma at the same lightness and hue.
 */
export function oklchToHex(oklch: Oklch): string {
	const mapped = oklchIntoRgbGamut({
		mode: 'oklch',
		l: oklch.l,
		c: oklch.c,
		h: oklch.h
	});
	const formatted = serializeHex(mapped);
	if (!formatted) throw new Error('bad oklch');
	return formatted.slice(1);
}

/* ---------------- perceptual distance & luminance ---------------- */

export function deltaE2000(labA: Lab, labB: Lab): number {
	return ciede2000(
		{ mode: 'lab65', l: labA[0], a: labA[1], b: labA[2] },
		{ mode: 'lab65', l: labB[0], a: labB[1], b: labB[2] }
	);
}

/** Perceptual CIEDE2000 distance between two hex colours, 0..~100. */
export function distance(hexA: string, hexB: string): number {
	if (normaliseHex(hexA) === normaliseHex(hexB)) return 0;
	return deltaE2000(hexToLab(hexA), hexToLab(hexB));
}

/** WCAG relative luminance, used to pick readable label colours. */
export function luminance(hex: string): number {
	return wcagLuminance(requireColor(hex));
}

export function isLight(hex: string): boolean {
	return luminance(hex) > 0.4;
}

/* ---------------- custom CMYK ----------------
 * Naive device CMYK (no ICC profile). See the research note in
 * REDESIGN_ROADMAP.md (Design notes, Step 1.2a) for the conventions:
 * K = 1 - max(R,G,B), C/M/Y derived from the remaining channels, and each
 * percentage rounded independently to the nearest integer.
 */

export function hexToCmyk(value: string): Cmyk {
	const { r, g, b } = hexToRgb(value);
	const rn = clamp(r, 0, 255) / 255;
	const gn = clamp(g, 0, 255) / 255;
	const bn = clamp(b, 0, 255) / 255;
	const max = Math.max(rn, gn, bn);
	const k = 1 - max;
	if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
	const pct = (channel: number) => Math.round(((1 - channel - k) / (1 - k)) * 100) || 0;
	return { c: pct(rn), m: pct(gn), y: pct(bn), k: Math.round(k * 100) || 0 };
}

export function cmykToHex({ c, m, y, k }: Cmyk): string {
	const pct = (value: number) => (Number.isFinite(value) ? clamp(value, 0, 100) / 100 : 0);
	const c1 = pct(c);
	const m1 = pct(m);
	const y1 = pct(y);
	const k1 = pct(k);
	return rgbToHex({
		r: 255 * (1 - c1) * (1 - k1),
		g: 255 * (1 - m1) * (1 - k1),
		b: 255 * (1 - y1) * (1 - k1)
	});
}

/* ---------------- picker format strings ---------------- */

export const COLOR_FORMATS = ['hex', 'hsb', 'hsl', 'rgb', 'cmyk', 'lab'] as const;
export type PickerColorFormat = (typeof COLOR_FORMATS)[number];

const integer = (value: number) => {
	const rounded = Math.round(value);
	return rounded === 0 ? 0 : rounded;
};

const decimal1 = (value: number) => {
	const rounded = Math.round(value * 10) / 10;
	return (rounded === 0 ? 0 : rounded).toFixed(1);
};

export function formatHsb(hex: string): string {
	const { h, s, v } = hexToHsv(hex);
	return `HSB(${integer(h)}, ${integer(s)}%, ${integer(v)}%)`;
}

export function formatHsl(hex: string): string {
	const { h, s, l } = hexToHsl(hex);
	return `HSL(${integer(h)}, ${integer(s)}%, ${integer(l)}%)`;
}

export function formatRgb(hex: string): string {
	const { r, g, b } = hexToRgb(hex);
	return `RGB(${integer(r)}, ${integer(g)}, ${integer(b)})`;
}

export function formatCmyk(hex: string): string {
	const { c, m, y, k } = hexToCmyk(hex);
	return `CMYK(${integer(c)}%, ${integer(m)}%, ${integer(y)}%, ${integer(k)}%)`;
}

export function formatLab(hex: string): string {
	const { l, a, b } = toCielab(requireColor(hex)) as { l: number; a: number; b: number };
	return `LAB(${decimal1(l)}, ${decimal1(a)}, ${decimal1(b)})`;
}

/** Copy string for the picker's selected format. */
export function formatPickerColor(hex: string, format: PickerColorFormat): string {
	switch (format) {
		case 'hex':
			return formatHex(hex).toUpperCase();
		case 'hsb':
			return formatHsb(hex);
		case 'hsl':
			return formatHsl(hex);
		case 'rgb':
			return formatRgb(hex);
		case 'cmyk':
			return formatCmyk(hex);
		case 'lab':
			return formatLab(hex);
	}
}
