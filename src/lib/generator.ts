/*
 * Palette generation.
 *
 * Two families of method:
 *
 *   AUTO        picks a ready-made five-colour row out of the cassette and
 *               keeps going with further rows when the palette is wider than
 *               five, or when colours are locked.
 *
 *   everything  derives new colours from an anchor colour's hue, saturation
 *   else        and value.
 *
 * generate() never mutates its input and never returns a colour already in
 * the palette.
 */

import { distance, hexToRgb, hsvToRgb, normaliseHex, randomHex, rgbToHex, rgbToHsv } from './color';
import type { Random } from './color';

export const METHODS = [
	'AUTO',
	'MONO',
	'ANALOGOUS',
	'COMPLEMENTARY',
	'SPLIT_COMPLEMENTARY',
	'TRIADIC',
	'TETRADIC',
	'SQUARE'
] as const;

export type Method = (typeof METHODS)[number];

export const HUE_OFFSETS = {
	COMPLEMENTARY: [0, 180],
	SPLIT_COMPLEMENTARY: [0, 140, 220],
	TRIADIC: [0, 120, 240],
	TETRADIC: [0, 60, 180, 240],
	SQUARE: [0, 90, 180, 270]
} as const;

export type WheelMethod = keyof typeof HUE_OFFSETS;

export interface Tuning {
	/** Minimum CIEDE2000 distance for an Auto candidate to be accepted. */
	autoSeparation: number;
	/** A row that contributes nothing is given up on after this many rolls. */
	autoPatience: number;
	/** Lower bound for the separation threshold when relaxing, in dE. */
	autoMinSeparation: number;
	/** How far saturation/value may drift for MONO, in percentage points. */
	monoSpread: number;
	/** How far saturation/value may drift for the other methods. */
	chromaSpread: number;
	/** How far hue may drift for ANALOGOUS, in degrees. */
	analogousSpread: number;
}

export const DEFAULT_TUNING: Tuning = {
	autoSeparation: 30,
	autoPatience: 40,
	autoMinSeparation: 1.5,
	monoSpread: 50,
	chromaSpread: 40,
	analogousSpread: 40
};

export interface GenerateOptions {
	method?: Method;
	random?: Random;
	tuning?: Partial<Tuning>;
	cassette?: readonly (readonly string[])[];
}

interface Context {
	cassette?: readonly (readonly string[])[];
	random: Random;
	tuning: Tuning;
	method: Method;
}

/* ------------------------------------------------------------------ */
/* small helpers                                                       */
/* ------------------------------------------------------------------ */

function pick<T>(list: readonly T[], random: Random): T {
	return list[Math.floor(random() * list.length)];
}

function integerBetween(random: Random, low: number, high: number): number {
	return Math.floor(random() * (high - low + 1)) + low;
}

/** Bounce a value back inside [low, high] instead of wrapping it. */
export function reflect(value: number, low: number, high: number): number {
	const span = high - low;
	if (span <= 0) return low;
	let offset = (value - low) % (2 * span);
	if (offset < 0) offset += 2 * span;
	return low + (offset <= span ? offset : 2 * span - offset);
}

export function wrapHue(degrees: number): number {
	return ((degrees % 360) + 360) % 360;
}

/** Distance from a candidate to the nearest colour already in the palette. */
function nearestDistance(hex: string, palette: readonly (string | null)[]): number {
	let nearest = Infinity;
	for (const other of palette) {
		if (other === null || other === undefined) continue;
		nearest = Math.min(nearest, distance(hex, other));
	}
	return nearest;
}

function firstFreeSlot(palette: readonly (string | null)[]): number {
	return palette.indexOf(null);
}

/* ------------------------------------------------------------------ */
/* AUTO                                                                */
/* ------------------------------------------------------------------ */

function fillAuto(palette: (string | null)[], ctx: Context): (string | null)[] {
	const { cassette, random, tuning } = ctx;
	const separation = tuning.autoSeparation;

	if (!cassette || cassette.length === 0) {
		throw new Error('AUTO needs a cassette of palettes to draw from');
	}

	const complete = () => firstFreeSlot(palette) === -1;

	/*
	 * Nothing locked: take one row as-is. Rows deliberately contain adjacent
	 * shades, so filtering here would flatten the look the palette is known
	 * for. This is also what makes a five-slot palette a pure lookup.
	 */
	if (!palette.some((colour) => colour !== null)) {
		const row = cassette[Math.floor(random() * cassette.length)];
		for (let i = 0; i < palette.length && i < row.length; i += 1) {
			palette[i] = row[i] ?? null;
		}
		if (complete()) return palette;
	}

	/*
	 * Every remaining colour comes from a row we have not used yet, and has
	 * to clear every colour already placed - not just the first three.
	 * If the cassette runs dry at the current threshold we soften it, which
	 * keeps generation finite for very wide palettes.
	 */
	let threshold = separation;
	let fruitless = 0;
	let guard = 0;

	while (!complete()) {
		if (guard++ > 20000) break;

		const row = cassette[Math.floor(random() * cassette.length)];
		let placed = 0;

		for (const candidate of row) {
			const slot = firstFreeSlot(palette);
			if (slot === -1 || placed + 1 > row.length) break;
			if (palette.indexOf(candidate) !== -1) continue;
			if (nearestDistance(candidate, palette) < threshold) continue;
			palette[slot] = candidate;
			placed += 1;
		}

		if (placed > 0) {
			fruitless = 0;
			threshold = separation;
			continue;
		}

		fruitless += 1;
		if (fruitless >= tuning.autoPatience) {
			fruitless = 0;
			threshold = Math.max(tuning.autoMinSeparation, threshold * 0.8);
		}
	}

	return palette;
}

/* ------------------------------------------------------------------ */
/* harmony methods                                                     */
/* ------------------------------------------------------------------ */

function hueOffsetFor(method: Method, random: Random, tuning: Tuning): number {
	if (method === 'MONO') return 0;
	if (method === 'ANALOGOUS') {
		return integerBetween(random, -tuning.analogousSpread, tuning.analogousSpread);
	}
	const offsets = HUE_OFFSETS[method as WheelMethod];
	return offsets ? pick(offsets, random) : 0;
}

function varyColour(
	base: { h: number; s: number; v: number },
	method: Method,
	random: Random,
	tuning: Tuning
): string {
	const spread = method === 'MONO' ? tuning.monoSpread : tuning.chromaSpread;
	const hue = wrapHue(base.h + hueOffsetFor(method, random, tuning));
	const saturation = reflect(base.s + integerBetween(random, -spread, spread), 0, 100);
	const value = reflect(base.v + integerBetween(random, -spread, spread), 0, 100);

	return rgbToHex(hsvToRgb({ h: hue, s: saturation, v: value }));
}

function fillHarmony(palette: (string | null)[], ctx: Context): (string | null)[] {
	const { method, random, tuning } = ctx;
	const anchors = palette.filter((colour): colour is string => colour !== null);

	/* Colour to build from: a locked one if there is one, else a random hex. */
	const anchorHex = anchors.length ? pick(anchors, random) : randomHex(random);
	const base = rgbToHsv(hexToRgb(anchorHex));

	const wanted = palette.filter((colour) => colour === null).length;
	const created: string[] = [];
	for (let i = 0; i < wanted; i += 1) {
		created.push(varyColour(base, method, random, tuning));
	}

	let next = 0;
	for (let i = 0; i < palette.length; i += 1) {
		if (palette[i] === null) {
			palette[i] = created[next];
			next += 1;
		}
	}

	return palette;
}

/* ------------------------------------------------------------------ */
/* public entry point                                                  */
/* ------------------------------------------------------------------ */

export function generate(
	slots: readonly (string | null | undefined)[],
	options?: GenerateOptions
): (string | null)[] {
	const opts = options ?? {};
	const method = opts.method ?? 'AUTO';
	const random = opts.random ?? Math.random;
	const tuning = { ...DEFAULT_TUNING, ...opts.tuning };

	if (!METHODS.includes(method)) {
		throw new Error('unknown method: ' + method);
	}

	/* Accept bare hex strings, "#hex", null and undefined for a free slot. */
	const palette: (string | null)[] = (slots ?? []).map((slot) => {
		if (slot === null || slot === undefined || slot === '') return null;
		return normaliseHex(slot);
	});

	const ctx: Context = { cassette: opts.cassette, random, tuning, method };

	if (method === 'AUTO') fillAuto(palette, ctx);
	else fillHarmony(palette, ctx);

	return palette;
}
