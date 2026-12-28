import { hexToHsl, hexToLab, hslToHex, normaliseHex, type Hex } from './color';

export const SHADE_COUNT = 25;
export const SHADE_LIGHTNESS_STEP = 4;

const SHADE_LIGHTNESS_MIN = 4;
const SHADE_LIGHTNESS_MAX = 100;

export interface ShadeRow {
	hex: Hex;
	selected: boolean;
	deltaL: number;
}

export interface ShadeLadder {
	anchorHex: Hex;
	selectedHex: Hex;
	rows: ShadeRow[];
}

/**
 * Build the 25-row descending-lightness HSL ramp around an anchor colour.
 * Hue and saturation are rounded to whole units, lightness steps by 4 points
 * from 100 to 4, and the grid row nearest the anchor's actual lightness is
 * replaced with the exact normalised anchor hex. Midpoint ties choose the
 * lighter grid row. Returns bare lowercase six-digit hex strings.
 */
export function shadeRamp(anchorHex: string): Hex[] {
	const normalised = normaliseHex(anchorHex);
	const hsl = hexToHsl(normalised);
	const h = ((Math.round(hsl.h) % 360) + 360) % 360;
	const s = Math.round(hsl.s);
	const gridStep = Math.max(
		0,
		Math.min(SHADE_COUNT - 1, Math.round((hsl.l - SHADE_LIGHTNESS_MIN) / SHADE_LIGHTNESS_STEP))
	);
	const replaceIndex = SHADE_COUNT - 1 - gridStep;
	return Array.from({ length: SHADE_COUNT }, (_, index) => {
		if (index === replaceIndex) return normalised;
		const lightness = SHADE_LIGHTNESS_MAX - index * SHADE_LIGHTNESS_STEP;
		return hslToHex({ h, s, l: lightness });
	});
}

/**
 * Resolve the effective ladder anchor: keep a valid anchor when the current
 * colour is one of its ramp rows, otherwise start a fresh ramp at the
 * normalised current colour.
 */
export function shadeAnchorFor(currentHex: string, anchorHex?: string | null): Hex {
	const current = normaliseHex(currentHex);
	if (typeof anchorHex !== 'string' || anchorHex.trim() === '') return current;
	try {
		const normalisedAnchor = normaliseHex(anchorHex);
		return shadeRamp(normalisedAnchor).includes(current) ? normalisedAnchor : current;
	} catch {
		return current;
	}
}

/**
 * Derive the 25-row ladder for a swatch. Row colours come from the effective
 * anchor ramp; the row matching the current colour is selected and deltas are
 * signed CIELAB D65 lightness differences relative to that selected row.
 */
export function shadeLadder(currentHex: string, anchorHex?: string | null): ShadeLadder {
	const selectedHex = normaliseHex(currentHex);
	const effectiveAnchor = shadeAnchorFor(selectedHex, anchorHex);
	const selectedLightness = hexToLab(selectedHex)[0];
	const rows = shadeRamp(effectiveAnchor).map((hex) => {
		const selected = hex === selectedHex;
		return {
			hex,
			selected,
			deltaL: selected ? 0 : (hexToLab(hex)[0] - selectedLightness) / 100
		};
	});
	return { anchorHex: effectiveAnchor, selectedHex, rows };
}

/** Format a signed lightness delta to three decimals; rounded zero is unsigned. */
export function formatShadeDelta(deltaL: number): string {
	if (!Number.isFinite(deltaL)) return '0.000';
	const fixed = deltaL.toFixed(3);
	if (fixed === '0.000' || fixed === '-0.000') return '0.000';
	return fixed.startsWith('-') ? fixed : `+${fixed}`;
}

/** Format the visible Shades delta with its ΔL prefix, e.g. `ΔL +0.060`. */
export function formatShadeDeltaLabel(deltaL: number): string {
	return `ΔL ${formatShadeDelta(deltaL)}`;
}
