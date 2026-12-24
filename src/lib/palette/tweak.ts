/**
 * Pure Tweak Palette split-preview model. The preview is display-only: the
 * committed palette, locks and order are never changed by deriving it.
 */

import { normaliseHex, type Hex } from '#lib/color/color';
import { tweakPalette, type TweakValues } from '#lib/color/tweak';

export interface TweakPreviewView {
	originalHex: Hex;
	previewHex: Hex;
	locked: boolean;
}

/**
 * Derive one original/preview view per committed palette colour. Delegates the
 * transform to `tweakPalette` so `color/tweak.ts` stays the sole transform
 * source; locked slots preview as their normalised original and unlocked slots
 * as the normalised transform output. Never mutates the inputs.
 */
export function tweakPreviewPalette(
	colours: readonly string[],
	locked: readonly boolean[],
	tweak: TweakValues
): TweakPreviewView[] {
	const transformed = tweakPalette(colours, locked, tweak);
	return colours.map((colour, index) => {
		const originalHex = normaliseHex(colour);
		const isLocked = Boolean(locked[index]);
		return {
			originalHex,
			previewHex: isLocked ? originalHex : normaliseHex(transformed[index]),
			locked: isLocked
		};
	});
}
