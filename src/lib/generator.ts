/*
 * Palette generation.
 *
 * Two families of method:
 *
 *   AUTO        samples a curated-feel palette from a statistical prior that
 *               was mined offline from the training cassette. Colours are
 *               instantiated in Oklch and repaired against the prior plus a
 *               perceptual separation term. No cassette is shipped at runtime.
 *
 *   everything  derives new colours from an anchor colour's hue, saturation
 *   else        and value.
 *
 * generate() never mutates its input and never returns a colour already in
 * the palette.
 */

import { hexToRgb, hsvToRgb, normaliseHex, randomHex, rgbToHex, rgbToHsv } from './color';
import type { Random } from './color';
import { generateFromPrior } from './auto/index';
import type { AutoTuning } from './auto/types';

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
	/** How far saturation/value may drift for MONO, in percentage points. */
	monoSpread: number;
	/** How far saturation/value may drift for the other methods. */
	chromaSpread: number;
	/** How far hue may drift for ANALOGOUS, in degrees. */
	analogousSpread: number;
}

export const DEFAULT_TUNING: Tuning = {
	monoSpread: 50,
	chromaSpread: 40,
	analogousSpread: 40
};

export interface GenerateOptions {
	method?: Method;
	random?: Random;
	tuning?: Partial<Tuning>;
	/** Override the Auto generator tuning (tests, evaluation). */
	autoTuning?: Partial<AutoTuning>;
}

interface Context {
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

	if (method === 'AUTO') {
		return generateFromPrior(palette, { random, tuning: opts.autoTuning });
	}

	return fillHarmony(palette, { random, tuning, method });
}
