import { describe, expect, it } from 'vitest';
import {
	SLIDER_CENTER_RELEASE_RATIO,
	SLIDER_CENTER_SNAP_RATIO,
	centerSnapPoint,
	formatSliderValue,
	middleClickResetValue,
	sliderRange,
	snapSliderDragValue,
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
		expect(SLIDER_CENTER_SNAP_RATIO).toBe(0.02);

		// ±100 range: 2% of 200 is a threshold of 4.
		expect(snapSliderValue(0, -100, 100)).toBe(0);
		expect(snapSliderValue(4, -100, 100)).toBe(0);
		expect(snapSliderValue(-4, -100, 100)).toBe(0);
		expect(snapSliderValue(5, -100, 100)).toBe(5);
		expect(snapSliderValue(-5, -100, 100)).toBe(-5);

		// ±180 range: threshold 7.2.
		expect(snapSliderValue(7, -180, 180)).toBe(0);
		expect(snapSliderValue(-7, -180, 180)).toBe(0);
		expect(snapSliderValue(8, -180, 180)).toBe(8);
		expect(snapSliderValue(-8, -180, 180)).toBe(-8);

		// Signed picker channel -128..127: threshold 5.1.
		expect(snapSliderValue(5, -128, 127)).toBe(0);
		expect(snapSliderValue(-5, -128, 127)).toBe(0);
		expect(snapSliderValue(6, -128, 127)).toBe(6);
		expect(snapSliderValue(-6, -128, 127)).toBe(-6);
	});

	it('never snaps unsigned ranges or non-finite input', () => {
		expect(snapSliderValue(1, 0, 100)).toBe(1);
		expect(snapSliderValue(0, 0, 100)).toBe(0);
		expect(snapSliderValue(3, 0, 360)).toBe(3);
		expect(snapSliderValue(Number.NaN, -100, 100)).toBeNaN();
		expect(snapSliderValue(Number.POSITIVE_INFINITY, -100, 100)).toBe(Number.POSITIVE_INFINITY);
	});

	it('uses a wider release threshold so pointer drags near zero cannot oscillate', () => {
		expect(SLIDER_CENTER_RELEASE_RATIO).toBe(0.03);
		expect(SLIDER_CENTER_RELEASE_RATIO).toBeGreaterThan(SLIDER_CENTER_SNAP_RATIO);

		// ±100 range: snap inside 4, release only beyond 6.
		expect(snapSliderDragValue(4, -100, 100, false)).toEqual({ value: 0, snapped: true });
		expect(snapSliderDragValue(5, -100, 100, false)).toEqual({ value: 5, snapped: false });
		expect(snapSliderDragValue(5, -100, 100, true)).toEqual({ value: 0, snapped: true });
		expect(snapSliderDragValue(6, -100, 100, true)).toEqual({ value: 0, snapped: true });
		expect(snapSliderDragValue(7, -100, 100, true)).toEqual({ value: 7, snapped: false });
		expect(snapSliderDragValue(-6, -100, 100, true)).toEqual({ value: 0, snapped: true });
		expect(snapSliderDragValue(-7, -100, 100, true)).toEqual({ value: -7, snapped: false });

		// Crossing the snap edge repeatedly stays latched at zero after entering.
		let latched = false;
		const results = [5, 4, 5, 4, 5, 6, 7].map((raw) => {
			const result = snapSliderDragValue(raw, -100, 100, latched);
			latched = result.snapped;
			return result.value;
		});
		expect(results).toEqual([5, 0, 0, 0, 0, 0, 7]);

		// Signed picker channel -128..127: snap inside 5.1, release beyond 7.65.
		expect(snapSliderDragValue(5, -128, 127, false)).toEqual({ value: 0, snapped: true });
		expect(snapSliderDragValue(6, -128, 127, false)).toEqual({ value: 6, snapped: false });
		expect(snapSliderDragValue(7, -128, 127, true)).toEqual({ value: 0, snapped: true });
		expect(snapSliderDragValue(8, -128, 127, true)).toEqual({ value: 8, snapped: false });

		// Unsigned ranges never latch or snap.
		expect(snapSliderDragValue(2, 0, 100, true)).toEqual({ value: 2, snapped: false });
		expect(snapSliderDragValue(0, 0, 360, false)).toEqual({ value: 0, snapped: false });
	});
});

describe('slider middle-click reset', () => {
	it('resets only enabled, signed centre-point sliders on pointer button 1', () => {
		expect(middleClickResetValue(1, -180, 180)).toBe(0);
		expect(middleClickResetValue(1, -100, 100)).toBe(0);
		expect(middleClickResetValue(1, -128, 127)).toBe(0);

		expect(middleClickResetValue(0, -100, 100)).toBeNull();
		expect(middleClickResetValue(2, -100, 100)).toBeNull();
		expect(middleClickResetValue(1, 0, 100)).toBeNull();
		expect(middleClickResetValue(1, 0, 360)).toBeNull();
		expect(middleClickResetValue(1, -100, 100, true)).toBeNull();
		expect(middleClickResetValue(1, Number.NaN, 100)).toBeNull();
	});
});
