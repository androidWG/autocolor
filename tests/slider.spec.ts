import { describe, expect, it } from 'vitest';
import {
	SLIDER_CENTER_SNAP_RATIO,
	centerSnapPoint,
	formatSliderValue,
	sliderRange,
	snapSliderValue
} from '#lib/ui/slider';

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

describe('slider centre snapping', () => {
	it('finds a neutral centre only when the range spans zero', () => {
		expect(centerSnapPoint(-180, 180)).toBe(0);
		expect(centerSnapPoint(-100, 100)).toBe(0);
		expect(centerSnapPoint(-128, 127)).toBe(0);
		expect(centerSnapPoint(0, 100)).toBeNull();
		expect(centerSnapPoint(0, 360)).toBeNull();
		expect(centerSnapPoint(10, 100)).toBeNull();
		expect(centerSnapPoint(Number.NaN, 100)).toBeNull();
	});

	it('snaps dragged values within the threshold and releases outside it', () => {
		expect(SLIDER_CENTER_SNAP_RATIO).toBeGreaterThan(0);
		expect(SLIDER_CENTER_SNAP_RATIO).toBeLessThan(0.1);

		// ±100 range: 4% of 200 is a threshold of 8.
		expect(snapSliderValue(0, -100, 100)).toBe(0);
		expect(snapSliderValue(8, -100, 100)).toBe(0);
		expect(snapSliderValue(-8, -100, 100)).toBe(0);
		expect(snapSliderValue(9, -100, 100)).toBe(9);
		expect(snapSliderValue(-9, -100, 100)).toBe(-9);

		// ±180 range: threshold 14.4.
		expect(snapSliderValue(14, -180, 180)).toBe(0);
		expect(snapSliderValue(-14, -180, 180)).toBe(0);
		expect(snapSliderValue(15, -180, 180)).toBe(15);
		expect(snapSliderValue(-15, -180, 180)).toBe(-15);

		// Signed picker channel -128..127: threshold 10.2.
		expect(snapSliderValue(10, -128, 127)).toBe(0);
		expect(snapSliderValue(-10, -128, 127)).toBe(0);
		expect(snapSliderValue(11, -128, 127)).toBe(11);
		expect(snapSliderValue(-11, -128, 127)).toBe(-11);
	});

	it('never snaps unsigned ranges or non-finite input', () => {
		expect(snapSliderValue(1, 0, 100)).toBe(1);
		expect(snapSliderValue(0, 0, 100)).toBe(0);
		expect(snapSliderValue(3, 0, 360)).toBe(3);
		expect(snapSliderValue(Number.NaN, -100, 100)).toBeNaN();
		expect(snapSliderValue(Number.POSITIVE_INFINITY, -100, 100)).toBe(Number.POSITIVE_INFINITY);
	});
});
