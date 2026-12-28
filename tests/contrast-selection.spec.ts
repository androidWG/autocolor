import { describe, expect, it } from 'vitest';
import {
	CONTRAST_DRAG_MIME,
	CONTRAST_TARGET_HEX,
	contrastHintFor,
	hasContrastDragType,
	pickContrastIndex,
	startContrastSelection,
	type ContrastSelection
} from '#lib/palette/contrast-selection';

describe('contrast selection state', () => {
	it('starts waiting for the first swatch and maps pure black/white targets', () => {
		expect(startContrastSelection()).toEqual({ phase: 'awaiting-source' });
		expect(CONTRAST_TARGET_HEX).toEqual({ black: '000000', white: 'ffffff' });
		expect(CONTRAST_DRAG_MIME).toBe('application/x-autocolor-contrast');
		expect(hasContrastDragType([CONTRAST_DRAG_MIME])).toBe(true);
		expect(hasContrastDragType(['text/plain', CONTRAST_DRAG_MIME])).toBe(true);
		expect(hasContrastDragType(['text/plain'])).toBe(false);
		expect(hasContrastDragType([])).toBe(false);
	});

	it('does nothing before a source is picked', () => {
		expect(pickContrastIndex(null, 1, 5)).toEqual({
			selection: null,
			pair: null,
			ignored: true
		});
	});

	it('picks the first valid swatch as the source and waits for a target', () => {
		const pending = startContrastSelection();
		expect(pickContrastIndex(pending, 2, 5)).toEqual({
			selection: { phase: 'awaiting-target', sourceIndex: 2 },
			pair: null,
			ignored: false
		});
		for (const index of [-1, 5, 1.5, Number.NaN]) {
			expect(pickContrastIndex(pending, index, 5)).toEqual({
				selection: pending,
				pair: null,
				ignored: true
			});
		}
	});

	it('picks a second distinct swatch to complete the pair', () => {
		const source: ContrastSelection = { phase: 'awaiting-target', sourceIndex: 1 };
		expect(pickContrastIndex(source, 3, 5)).toEqual({
			selection: null,
			pair: [1, 3],
			ignored: false
		});
		expect(pickContrastIndex(source, 0, 5)).toEqual({
			selection: null,
			pair: [1, 0],
			ignored: false
		});
	});

	it('ignores the same source swatch again and keeps waiting for a valid target', () => {
		const source: ContrastSelection = { phase: 'awaiting-target', sourceIndex: 2 };
		expect(pickContrastIndex(source, 2, 5)).toEqual({
			selection: source,
			pair: null,
			ignored: true
		});
	});

	it('ignores out-of-range targets while waiting', () => {
		const source: ContrastSelection = { phase: 'awaiting-target', sourceIndex: 1 };
		for (const index of [-1, 5, 0.5]) {
			expect(pickContrastIndex(source, index, 5)).toEqual({
				selection: source,
				pair: null,
				ignored: true
			});
		}
	});

	it('maps 1-9 and 0 hints to eligible swatches only while a selection is active', () => {
		expect(contrastHintFor(null, 0, 5)).toBeNull();
		const awaitingSource = startContrastSelection();
		for (let index = 0; index < 10; index += 1) {
			expect(contrastHintFor(awaitingSource, index, 12)).toBe(
				index === 9 ? '0' : String(index + 1)
			);
		}
		expect(contrastHintFor(awaitingSource, 10, 16)).toBeNull();
		expect(contrastHintFor(awaitingSource, 11, 16)).toBeNull();
		for (const index of [-1, 5, 1.5, Number.NaN]) {
			expect(contrastHintFor(awaitingSource, index, 5)).toBeNull();
		}

		const awaitingTarget: ContrastSelection = { phase: 'awaiting-target', sourceIndex: 2 };
		expect(contrastHintFor(awaitingTarget, 2, 5)).toBeNull();
		expect(contrastHintFor(awaitingTarget, 0, 5)).toBe('1');
		expect(contrastHintFor(awaitingTarget, 4, 5)).toBe('5');
		expect(contrastHintFor(awaitingTarget, 9, 10)).toBe('0');
		expect(contrastHintFor(awaitingTarget, 10, 16)).toBeNull();
	});
});
