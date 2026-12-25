/**
 * Pure shade-selection palette operations: anchor alignment/validation and
 * immutable shade commits. The page owns persisted state and history.
 */

import { normaliseHex, type Hex } from '#lib/color/color';
import { shadeAnchorFor } from '#lib/color/shades';

export interface ShadeSelectionResult {
	colours: string[];
	shadeAnchors: (Hex | null)[];
	changed: boolean;
}

function isShadeArray(value: unknown): boolean {
	return Array.isArray(value);
}

/**
 * Align stored shade anchors to the palette length. An entry is kept only as
 * its normalised lowercase hex when the paired colour is a row of that
 * anchor's ramp; malformed, missing, stale or out-of-range entries become null.
 */
export function normaliseShadeAnchors(
	colours: readonly string[],
	anchors: readonly (string | null | undefined)[]
): (Hex | null)[] {
	const list: readonly (string | null | undefined)[] = isShadeArray(anchors) ? anchors : [];
	return colours.map((colour, index) => {
		const anchor = list[index];
		if (typeof anchor !== 'string' || anchor.trim() === '') return null;
		try {
			const normalisedColour = normaliseHex(colour);
			const normalisedAnchor = normaliseHex(anchor);
			return shadeAnchorFor(normalisedColour, normalisedAnchor) === normalisedAnchor
				? normalisedAnchor
				: null;
		} catch {
			return null;
		}
	});
}

/**
 * Commit one shade row as the swatch colour. Returns null for invalid inputs
 * or when the shade equals the current colour. Ignores the stored anchor when
 * it is stale, preserves the effective anchor once locked in, and never
 * mutates the input arrays.
 */
export function selectShadeColour(
	colours: readonly string[],
	shadeAnchors: readonly (string | null | undefined)[],
	index: number,
	shadeHex: string
): ShadeSelectionResult | null {
	if (!Number.isInteger(index) || index < 0 || index >= colours.length) return null;
	let current: string;
	let nextShade: string;
	try {
		current = normaliseHex(colours[index]);
		nextShade = normaliseHex(shadeHex);
	} catch {
		return null;
	}
	if (nextShade === current) return null;

	const rawAnchor = isShadeArray(shadeAnchors) ? shadeAnchors[index] : undefined;
	const effectiveAnchor = shadeAnchorFor(current, rawAnchor ?? null);
	const nextColours = colours.map((colour, currentIndex) =>
		currentIndex === index ? nextShade : colour
	);
	const nextAnchors = normaliseShadeAnchors(colours, shadeAnchors);
	nextAnchors[index] = effectiveAnchor;

	return { colours: nextColours, shadeAnchors: nextAnchors, changed: true };
}
