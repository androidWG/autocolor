import { TWEAK_DRAFT_LIMITS } from '../state/schema';

export type SliderTrack = 'hue' | 'saturation' | 'brightness' | 'temperature';

export interface SliderRange {
	min: number;
	max: number;
}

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
