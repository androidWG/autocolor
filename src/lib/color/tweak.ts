import { hexToHsv, hexToLab, hsvToHex, labToHex, normaliseHex, type Hex } from './color';

/** Global Tweak Palette deltas; all four sliders are signed around zero. */
export interface TweakValues {
	hue: number;
	saturation: number;
	brightness: number;
	temperature: number;
}

export interface TweakLimit {
	min: number;
	max: number;
}

/**
 * Figma Tweak slider ranges. These are independent of the Color Picker ranges
 * (picker Hue 0..360, saturation/brightness 0..100); Tweak Hue is a signed
 * -180..180 degree rotation and the others are signed percentage-point deltas.
 */
export const TWEAK_LIMITS: Record<keyof TweakValues, TweakLimit> = {
	hue: { min: -180, max: 180 },
	saturation: { min: -100, max: 100 },
	brightness: { min: -100, max: 100 },
	temperature: { min: -100, max: 100 }
};

export const DEFAULT_TWEAK: Readonly<TweakValues> = Object.freeze({
	hue: 0,
	saturation: 0,
	brightness: 0,
	temperature: 0
});

/*
 * Temperature convention: a project-defined warm/cool axis, not a black-body
 * Kelvin conversion. It shifts CIE 1976 L*a*b* (D65) b*, the blue(−)/yellow(+)
 * opponent axis (CIE 15:2018 Colorimetry;
 * https://cie.co.at/publications/colorimetry-4th-edition), through the shared
 * Culori-backed lab65 conversion. Positive temperature warms (+b*), negative
 * cools (-b*); ±100 maps to ±30 b* units.
 */
const TEMPERATURE_B_SPAN = 30;

function clampDelta(delta: number, limit: TweakLimit): number {
	if (!Number.isFinite(delta)) return 0;
	return Math.max(limit.min, Math.min(limit.max, delta));
}

function normaliseTweak(tweak: TweakValues): TweakValues {
	return {
		hue: clampDelta(tweak.hue, TWEAK_LIMITS.hue),
		saturation: clampDelta(tweak.saturation, TWEAK_LIMITS.saturation),
		brightness: clampDelta(tweak.brightness, TWEAK_LIMITS.brightness),
		temperature: clampDelta(tweak.temperature, TWEAK_LIMITS.temperature)
	};
}

function isNeutral(tweak: TweakValues): boolean {
	return (
		tweak.hue === 0 && tweak.saturation === 0 && tweak.brightness === 0 && tweak.temperature === 0
	);
}

/**
 * Whether a Tweak draft is neutral after the same normalisation the transform
 * uses: non-finite deltas become zero and out-of-range deltas clamp.
 */
export function isNeutralTweak(value: TweakValues): boolean {
	return isNeutral(normaliseTweak(value));
}

function adjustValue(value: number, brightness: number): number {
	if (brightness > 0) return value + (100 - value) * (brightness / 100);
	if (brightness < 0) return value * (1 + brightness / 100);
	return value;
}

/**
 * Apply one normalised tweak to one project hex colour.
 * Hue/saturation are additive HSV/HSB deltas (hue wraps degrees, saturation is
 * percentage points clamped to 0..100 by hsvToHex). Brightness maps HSV value
 * through remaining headroom: positive deltas lift `v` toward 100 as
 * `v + (100 - v) * (brightness / 100)` and negative deltas scale
 * `v * (1 + brightness / 100)`, without white blending or desaturation. The
 * temperature Lab b* shift follows. Output is bare lowercase six-digit hex.
 */
function applyTweak(hex: Hex, tweak: TweakValues): Hex {
	let colour = hex;

	if (tweak.hue !== 0 || tweak.saturation !== 0 || tweak.brightness !== 0) {
		const hsv = hexToHsv(colour);
		colour = hsvToHex({
			h: hsv.h + tweak.hue,
			s: hsv.s + tweak.saturation,
			v: adjustValue(hsv.v, tweak.brightness)
		});
	}

	if (tweak.temperature !== 0) {
		const [l, a, b] = hexToLab(colour);
		colour = labToHex([l, a, b + (tweak.temperature / 100) * TEMPERATURE_B_SPAN]);
	}

	return colour;
}

/**
 * Transform one colour from a base palette. Non-finite deltas are treated as
 * zero; out-of-range deltas clamp to the Figma Tweak ranges. A neutral tweak
 * returns the normalised input hex.
 */
export function tweakColour(hex: Hex, tweak: TweakValues): Hex {
	const values = normaliseTweak(tweak);
	return isNeutral(values) ? normaliseHex(hex) : applyTweak(hex, values);
}

/**
 * Derive a preview palette from the stored base palette. Locked slots keep
 * their exact input string; unlocked slots are transformed independently from
 * the base palette. Never mutates the input arrays. At neutral deltas the
 * result is an exact new copy of the base palette.
 */
export function tweakPalette(
	base: readonly Hex[],
	locked: readonly boolean[],
	tweak: TweakValues
): Hex[] {
	const values = normaliseTweak(tweak);
	if (isNeutral(values)) return [...base];
	return base.map((colour, index) => (locked[index] ? colour : applyTweak(colour, values)));
}
