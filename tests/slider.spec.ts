import { describe, expect, it } from 'vitest';
import { formatSliderValue, sliderRange } from '#lib/ui/slider';

describe('slider ranges', () => {
	it('uses signed -180–180 for hue', () => {
		expect(sliderRange('hue')).toEqual({ min: -180, max: 180 });
	});

	it('uses signed -100–100 ranges for adjustment tracks', () => {
		for (const track of ['saturation', 'brightness', 'temperature'] as const) {
			expect(sliderRange(track)).toEqual({ min: -100, max: 100 });
		}
	});
});

describe('slider value labels', () => {
	it('formats signed deltas with an explicit sign only when positive', () => {
		expect(formatSliderValue('hue', 0)).toBe('0');
		expect(formatSliderValue('hue', 45)).toBe('+45');
		expect(formatSliderValue('saturation', -21)).toBe('-21');
		expect(formatSliderValue('brightness', 44)).toBe('+44');
		expect(formatSliderValue('temperature', 0)).toBe('0');
	});
});
