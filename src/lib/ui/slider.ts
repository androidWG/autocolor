import { TWEAK_DRAFT_LIMITS } from '../state/schema';

export type SliderTrack = 'hue' | 'saturation' | 'brightness' | 'temperature';

export interface SliderRange {
	min: number;
	max: number;
}

/** Fraction of the full range that snaps pointer drags to a neutral centre. */
export const SLIDER_CENTER_SNAP_RATIO = 0.04;

/** Wider release threshold once snapped, preventing oscillation at the snap edge. */
export const SLIDER_CENTER_RELEASE_RATIO = 0.06;

/** All adjustment tracks are signed deltas around zero; hue wraps ±180°, others ±100. */
export function sliderRange(track: SliderTrack): SliderRange {
	const limits = TWEAK_DRAFT_LIMITS[track];
	return { ...limits };
}

export function formatSliderValue(track: SliderTrack, value: number): string {
	// `track` selects the shared +/-100 range (hue has its own +/-±180 bounds).
	void track;
	return value > 0 ? `+${value}` : String(value);
}

/** Signed ranges spanning zero expose a neutral centre at 0; unsigned ranges do not. */
export function centerSnapPoint(min: number, max: number): number | null {
	if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
	return min < 0 && max > 0 ? 0 : null;
}

/** Pull pointer-driven values within a small threshold onto the neutral centre. */
export function snapSliderValue(value: number, min: number, max: number): number {
	if (!Number.isFinite(value)) return value;
	const center = centerSnapPoint(min, max);
	if (center === null) return value;
	const threshold = (max - min) * SLIDER_CENTER_SNAP_RATIO;
	return Math.abs(value - center) <= threshold ? center : value;
}

export interface SliderSnapResult {
	value: number;
	snapped: boolean;
}

/**
 * Snap a pointer-drag value with hysteresis: entering the centre uses the
 * normal threshold, while an already-latched value must travel past the wider
 * release threshold before leaving zero. This prevents threshold-edge flicker
 * between 0 and non-zero while dragging.
 */
export function snapSliderDragValue(
	value: number,
	min: number,
	max: number,
	latchedToCenter: boolean
): SliderSnapResult {
	if (!Number.isFinite(value)) return { value, snapped: latchedToCenter };
	const center = centerSnapPoint(min, max);
	if (center === null) return { value, snapped: false };
	const ratio = latchedToCenter ? SLIDER_CENTER_RELEASE_RATIO : SLIDER_CENTER_SNAP_RATIO;
	const threshold = (max - min) * ratio;
	const snapped = Math.abs(value - center) <= threshold;
	return snapped ? { value: center, snapped: true } : { value, snapped: false };
}

/** Middle-click (auxiliary button 1) resets only enabled signed centre sliders. */
export function middleClickResetValue(
	button: number,
	min: number,
	max: number,
	disabled = false
): number | null {
	if (disabled || button !== 1) return null;
	return centerSnapPoint(min, max);
}
