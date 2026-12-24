/**
 * Pure split-view model for colorblind previews. Simulation is display-only:
 * the true palette, locks and order are never changed.
 */

import { normaliseHex, type Hex } from '#lib/color/color';
import { simulateColorblind, type ColorblindMode } from '#lib/color/colorblind';

export interface ColorblindSplitView {
	originalHex: Hex;
	simulatedHex: Hex;
	mode: ColorblindMode;
}

/**
 * Derive one original/simulated view per palette colour. Returns a new array
 * of new objects and never mutates the source palette.
 */
export function colorblindSplitPalette(
	colours: readonly string[],
	mode: ColorblindMode
): ColorblindSplitView[] {
	return colours.map((colour) => {
		const originalHex = normaliseHex(colour);
		return {
			originalHex,
			simulatedHex: simulateColorblind(originalHex, mode),
			mode
		};
	});
}
