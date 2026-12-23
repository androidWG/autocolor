/**
 * Pure state and geometry rules for the swatch card controls stack.
 * Mirrors the CSS recipe values in src/lib/styles/materials.css.
 */

export const SWATCH_CONTROLS_HEIGHT = 212;
export const SWATCH_CONTROLS_LOCK_REST_SIZE = 44;

export type ControlsState = 'hidden' | 'open' | 'locked-rest';

export interface ControlsStateInput {
	active: boolean;
	locked: boolean;
}

/**
 * Resolve the controls surface state. While the swatch is active the full
 * stack stays open (including right after locking while hovered/focused).
 * Once inactive, a locked swatch rests as the 44px lock circle; unlocking
 * returns to the open stack when active or hides it otherwise.
 */
export function controlsState({ active, locked }: ControlsStateInput): ControlsState {
	if (!active) return locked ? 'locked-rest' : 'hidden';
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
