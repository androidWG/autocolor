/**
 * Pure state and geometry rules for the swatch card controls stack.
 * Mirrors the CSS recipe values in src/lib/styles/materials.css.
 */

export const SWATCH_CONTROLS_HEIGHT = 212;
export const SWATCH_CONTROLS_COLLAPSED_HEIGHT = 62;
export const SWATCH_CONTROLS_LOCK_REST_SIZE = 44;

export type ControlsState = 'hidden' | 'open' | 'collapsed' | 'locked-rest';

export interface ControlsStateInput {
	active: boolean;
	locked: boolean;
	collapseOnToggle: boolean;
}

/**
 * Resolve the controls surface state. A locked swatch re-hovered shows the full
 * stack; collapsing to the lock-only pill happens only after locking while the
 * card is active, until the card deactivates or unlocks.
 */
export function controlsState({
	active,
	locked,
	collapseOnToggle
}: ControlsStateInput): ControlsState {
	if (!active) return locked ? 'locked-rest' : 'hidden';
	if (locked && collapseOnToggle) return 'collapsed';
	return 'open';
}

/** Target slot for a keyboard move by `delta`, clamped to the palette bounds. */
export function moveTarget(index: number, delta: number, total: number): number {
	if (total <= 1) return 0;
	const target = index + delta;
	return Math.max(0, Math.min(total - 1, target));
}

/** Final slot index for a drag drop, or null when the drop would not move anything. */
export function dropTarget(index: number, side: 'before' | 'after', from: number): number | null {
	const slot = index + (side === 'after' ? 1 : 0);
	const target = from < slot ? slot - 1 : slot;
	if (target === from) return null;
	return target;
}
