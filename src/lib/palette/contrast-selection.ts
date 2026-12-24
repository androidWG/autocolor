/**
 * Pure state machine for Contrast Check selection (Shift+C/digits/B/W and
 * the pointer contrast drag). Selection UI state is ephemeral; only the final
 * contrast pair is persisted.
 */

export const CONTRAST_DRAG_MIME = 'application/x-autocolor-contrast';

export type ContrastTarget = 'black' | 'white';

export const CONTRAST_TARGET_HEX: Record<ContrastTarget, string> = {
	black: '000000',
	white: 'ffffff'
};

export type ContrastSelection =
	{ phase: 'awaiting-source' } | { phase: 'awaiting-target'; sourceIndex: number };

export interface ContrastPickResult {
	selection: ContrastSelection | null;
	pair: [number, number] | null;
	ignored: boolean;
}

export function startContrastSelection(): ContrastSelection {
	return { phase: 'awaiting-source' };
}

/**
 * Apply a swatch pick while selection is active. The first valid pick becomes
 * the source; a second distinct valid pick completes the pair. Invalid picks
 * and picking the same source twice are ignored.
 */
export function pickContrastIndex(
	selection: ContrastSelection | null,
	index: number,
	slotCount: number
): ContrastPickResult {
	if (!selection) return { selection: null, pair: null, ignored: true };
	if (!Number.isInteger(index) || index < 0 || index >= slotCount) {
		return { selection, pair: null, ignored: true };
	}
	if (selection.phase === 'awaiting-source') {
		return {
			selection: { phase: 'awaiting-target', sourceIndex: index },
			pair: null,
			ignored: false
		};
	}
	if (index === selection.sourceIndex) {
		return { selection, pair: null, ignored: true };
	}
	return { selection: null, pair: [selection.sourceIndex, index], ignored: false };
}

export function hasContrastDragType(types: readonly string[]): boolean {
	return types.includes(CONTRAST_DRAG_MIME);
}
