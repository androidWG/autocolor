/*
 * Colour primitives: sRGB <-> HSV, sRGB <-> CIELAB (D65), CIEDE2000.
 *
 * Hex strings are bare six lowercase digits ("f8fcda"). Format with formatHex().
 */

export type Hex = string;

export interface Rgb {
	r: number;
	g: number;
	b: number;
}

export interface Hsv {
	/** Hue in degrees, 0..360. */
	h: number;
	/** Saturation, 0..100. */
	s: number;
	/** Value, 0..100. */
	v: number;
}

/** CIELAB as [L, a, b]. */
export type Lab = [number, number, number];

export type Random = () => number;

const D65 = { x: 0.95047, y: 1.0, z: 1.08883 };
const POW25_7 = 6103515625; // 25^7, the CIEDE2000 constant
const toRad = (deg: number) => (deg * Math.PI) / 180;

/* ---------------- hex <-> rgb ---------------- */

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

export function formatHex(hex: string): string {
	return '#' + normaliseHex(hex);
}

export function hexToRgb(value: string): Rgb {
	const h = normaliseHex(value);
	return {
		r: parseInt(h.slice(0, 2), 16),
		g: parseInt(h.slice(2, 4), 16),
		b: parseInt(h.slice(4, 6), 16)
	};
}

export function rgbToHex({ r, g, b }: Rgb): string {
	const part = (n: number) =>
		Math.max(0, Math.min(255, Math.round(n)))
			.toString(16)
			.padStart(2, '0');
	return part(r) + part(g) + part(b);
}

export function randomHex(random?: Random): string {
	const n = Math.floor((random ?? Math.random)() * 0x1000000);
	return n.toString(16).padStart(6, '0');
}

/* ---------------- rgb <-> hsv (a.k.a. hsb) ----------------
 * hue 0..360, saturation and value 0..100.
 */

export function rgbToHsv({ r, g, b }: Rgb): Hsv {
	const rn = r / 255;
	const gn = g / 255;
	const bn = b / 255;
	const max = Math.max(rn, gn, bn);
	const min = Math.min(rn, gn, bn);
	const delta = max - min;

	let hue = 0;
	if (delta !== 0) {
		if (max === rn) hue = 60 * (((gn - bn) / delta) % 6);
		else if (max === gn) hue = 60 * ((bn - rn) / delta + 2);
		else hue = 60 * ((rn - gn) / delta + 4);
	}
	if (hue < 0) hue += 360;

	return {
		h: hue,
		s: max === 0 ? 0 : (delta / max) * 100,
		v: max * 100
	};
}

export function hsvToRgb({ h, s, v }: Hsv): Rgb {
	const sat = s / 100;
	const val = v / 100;
	const chroma = val * sat;
	const sector = (((h % 360) + 360) % 360) / 60;
	const second = chroma * (1 - Math.abs((sector % 2) - 1));
	const match = val - chroma;

	let rgb: [number, number, number];
	if (sector < 1) rgb = [chroma, second, 0];
	else if (sector < 2) rgb = [second, chroma, 0];
	else if (sector < 3) rgb = [0, chroma, second];
	else if (sector < 4) rgb = [0, second, chroma];
	else if (sector < 5) rgb = [second, 0, chroma];
	else rgb = [chroma, 0, second];

	return {
		r: (rgb[0] + match) * 255,
		g: (rgb[1] + match) * 255,
		b: (rgb[2] + match) * 255
	};
}

/* ---------------- rgb -> lab ---------------- */

function srgbToLinear(channel: number): number {
	const c = channel / 255;
	return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

export function rgbToLab({ r, g, b }: Rgb): Lab {
	const rl = srgbToLinear(r);
	const gl = srgbToLinear(g);
	const bl = srgbToLinear(b);

	const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / D65.x;
	const y = (0.2126729 * rl + 0.7151522 * gl + 0.072175 * bl) / D65.y;
	const z = (0.0193339 * rl + 0.119192 * gl + 0.9503041 * bl) / D65.z;

	const pivot = (t: number) => (t > 0.008856 ? Math.cbrt(t) : (903.3 * t + 16) / 116);
	const fx = pivot(x);
	const fy = pivot(y);
	const fz = pivot(z);

	return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export function hexToLab(hex: string): Lab {
	return rgbToLab(hexToRgb(hex));
}

export function labToRgb([L, a, b]: Lab): Rgb {
	const fy = (L + 16) / 116;
	const fx = fy + a / 500;
	const fz = fy - b / 200;

	/* Inverse of the cbrt/linear pivot used above. */
	const inv = (t: number) => {
		const cube = t * t * t;
		return cube > 0.008856 ? cube : (116 * t - 16) / 903.3;
	};

	const x = inv(fx) * D65.x;
	const y = inv(fy) * D65.y;
	const z = inv(fz) * D65.z;

	const rl = 3.2404542 * x - 1.5371385 * y - 0.4985314 * z;
	const gl = -0.969266 * x + 1.8760108 * y + 0.041556 * z;
	const bl = 0.0556434 * x - 0.2040259 * y + 1.0572252 * z;

	const encode = (channel: number) => {
		const c = channel <= 0.0031308 ? 12.92 * channel : 1.055 * Math.pow(channel, 1 / 2.4) - 0.055;
		return c * 255;
	};

	return { r: encode(rl), g: encode(gl), b: encode(bl) };
}

/**
 * Blend two colours in Lab space. A perceptual midpoint between neighbouring
 * swatches reads better than an sRGB average, which tends to go muddy.
 */
export function mixHex(hexA: string, hexB: string, ratio?: number): string {
	const t = ratio === undefined ? 0.5 : ratio;
	const a = labOf(hexA);
	const b = labOf(hexB);
	return rgbToHex(
		labToRgb([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t])
	);
}

/* ---------------- CIEDE2000 ---------------- */

function hueAngle(b: number, a: number): number {
	if (a === 0 && b === 0) return 0;
	const deg = (Math.atan2(b, a) * 180) / Math.PI;
	return deg >= 0 ? deg : deg + 360;
}

export function deltaE2000(labA: Lab, labB: Lab): number {
	const [L1, a1, b1] = labA;
	const [L2, a2, b2] = labB;

	const C1 = Math.sqrt(a1 * a1 + b1 * b1);
	const C2 = Math.sqrt(a2 * a2 + b2 * b2);
	const Cbar = (C1 + C2) / 2;
	const chromaBar7 = Math.pow(Cbar, 7);

	// G stretches the a axis for low-chroma colours
	const G = 0.5 * (1 - Math.sqrt(chromaBar7 / (chromaBar7 + POW25_7)));
	const a1p = a1 * (1 + G);
	const a2p = a2 * (1 + G);

	const C1p = Math.sqrt(a1p * a1p + b1 * b1);
	const C2p = Math.sqrt(a2p * a2p + b2 * b2);

	const h1p = hueAngle(b1, a1p);
	const h2p = hueAngle(b2, a2p);

	const dLp = L2 - L1;
	const dCp = C2p - C1p;

	let dhp = 0;
	if (C1p * C2p !== 0) {
		dhp = h2p - h1p;
		if (dhp > 180) dhp -= 360;
		else if (dhp < -180) dhp += 360;
	}
	const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(toRad(dhp) / 2);

	const Lbarp = (L1 + L2) / 2;
	const Cbarp = (C1p + C2p) / 2;

	let hbarp: number;
	if (C1p * C2p === 0) hbarp = h1p + h2p;
	else if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
	else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
	else hbarp = (h1p + h2p - 360) / 2;

	const T =
		1 -
		0.17 * Math.cos(toRad(hbarp - 30)) +
		0.24 * Math.cos(toRad(2 * hbarp)) +
		0.32 * Math.cos(toRad(3 * hbarp + 6)) -
		0.2 * Math.cos(toRad(4 * hbarp - 63));

	const dTheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
	const Cbarp7 = Math.pow(Cbarp, 7);
	const Rc = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + POW25_7));
	const L50 = Math.pow(Lbarp - 50, 2);
	const Sl = 1 + (0.015 * L50) / Math.sqrt(20 + L50);
	const Sc = 1 + 0.045 * Cbarp;
	const Sh = 1 + 0.015 * Cbarp * T;
	const Rt = -Math.sin(toRad(2 * dTheta)) * Rc;

	const dl = dLp / Sl;
	const dc = dCp / Sc;
	const dh = dHp / Sh;

	return Math.sqrt(dl * dl + dc * dc + dh * dh + Rt * dc * dh);
}

/* ---------------- convenience ---------------- */

const labCache = new Map<string, Lab>();

export function labOf(hex: string): Lab {
	const key = normaliseHex(hex);
	let lab = labCache.get(key);
	if (!lab) {
		lab = hexToLab(key);
		labCache.set(key, lab);
	}
	return lab;
}

/** Perceptual distance between two hex colours, 0..~100. */
export function distance(hexA: string, hexB: string): number {
	if (normaliseHex(hexA) === normaliseHex(hexB)) return 0;
	return deltaE2000(labOf(hexA), labOf(hexB));
}

/** WCAG relative luminance, used to pick readable label colours. */
export function luminance(hex: string): number {
	const { r, g, b } = hexToRgb(hex);
	return 0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
}

export function isLight(hex: string): boolean {
	return luminance(hex) > 0.4;
}
