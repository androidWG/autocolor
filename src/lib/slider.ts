export type SliderTrack = 'hue' | 'saturation' | 'brightness' | 'temperature';

export interface SliderRange {
	min: number;
	max: number;
}

/** All adjustment tracks are signed deltas around zero; hue wraps ±180°, others ±100. */
export function sliderRange(track: SliderTrack): SliderRange {
	return track === 'hue' ? { min: -180, max: 180 } : { min: -100, max: 100 };
}

export function formatSliderValue(track: SliderTrack, value: number): string {
	void track;
	return value > 0 ? `+${value}` : String(value);
}
