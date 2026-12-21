import { describe, expect, it } from 'vitest';
import {
	SWATCH_CONTROLS_COLLAPSED_HEIGHT,
	SWATCH_CONTROLS_HEIGHT,
	SWATCH_CONTROLS_LOCK_REST_SIZE,
	controlsState,
	dropTarget,
	moveTarget
} from '#lib/swatch-controls';

describe('swatch controls state machine', () => {
	it('exposes the geometry constants used by the CSS recipe', () => {
		expect(SWATCH_CONTROLS_HEIGHT).toBe(212);
		expect(SWATCH_CONTROLS_COLLAPSED_HEIGHT).toBe(62);
		expect(SWATCH_CONTROLS_LOCK_REST_SIZE).toBe(44);
	});

	it('hides controls when inactive and unlocked', () => {
		expect(controlsState({ active: false, locked: false, collapseOnToggle: false })).toBe('hidden');
	});

	it('shows the resting lock circle when inactive and locked', () => {
		expect(controlsState({ active: false, locked: true, collapseOnToggle: false })).toBe(
			'locked-rest'
		);
		expect(controlsState({ active: false, locked: true, collapseOnToggle: true })).toBe(
			'locked-rest'
		);
	});

	it('opens the full stack while active regardless of lock', () => {
		expect(controlsState({ active: true, locked: false, collapseOnToggle: false })).toBe('open');
		expect(controlsState({ active: true, locked: true, collapseOnToggle: false })).toBe('open');
	});

	it('collapses to lock-only after locking while active', () => {
		expect(controlsState({ active: true, locked: true, collapseOnToggle: true })).toBe('collapsed');
		// Unlocking while active ignores a stale flag.
		expect(controlsState({ active: true, locked: false, collapseOnToggle: true })).toBe('open');
	});
});

describe('keyboard move target', () => {
	it('moves one slot in either direction', () => {
		expect(moveTarget(2, -1, 5)).toBe(1);
		expect(moveTarget(2, 1, 5)).toBe(3);
	});

	it('stays put at the ends and clamps larger deltas', () => {
		expect(moveTarget(0, -1, 5)).toBe(0);
		expect(moveTarget(4, 1, 5)).toBe(4);
		expect(moveTarget(1, -5, 5)).toBe(0);
		expect(moveTarget(3, 10, 5)).toBe(4);
	});

	it('handles degenerate totals without throwing', () => {
		expect(moveTarget(0, 1, 0)).toBe(0);
		expect(moveTarget(0, 1, 1)).toBe(0);
	});
});

describe('drag drop target', () => {
	it('resolves before/after drops to the final slot', () => {
		expect(dropTarget(1, 'after', 0)).toBe(1);
		expect(dropTarget(0, 'before', 1)).toBe(0);
		expect(dropTarget(3, 'before', 0)).toBe(2);
		expect(dropTarget(0, 'after', 4)).toBe(1);
		expect(dropTarget(0, 'after', 1)).toBeNull();
	});

	it('returns null for no-op drops', () => {
		expect(dropTarget(1, 'before', 0)).toBeNull();
		expect(dropTarget(1, 'after', 1)).toBeNull();
		expect(dropTarget(0, 'after', 0)).toBeNull();
		expect(dropTarget(0, 'before', 0)).toBeNull();
	});
});
