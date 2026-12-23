import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DROPDOWN_ROW_DELAYS, dropdownRowCloseDelay, dropdownRowDelay } from '#lib/ui/motion';

const css = readFileSync(new URL('../src/lib/styles/motion.css', import.meta.url), 'utf8');

describe('overlay and dropdown motion', () => {
	it('staggers dropdown rows using the animation timeline delays', () => {
		expect(DROPDOWN_ROW_DELAYS).toEqual([0, 30, 60, 90, 120, 150, 180, 220]);
		expect(dropdownRowDelay(0, 8)).toBe(0);
		expect(dropdownRowDelay(7, 8)).toBe(220);
		expect(dropdownRowDelay(2, 4)).toBe(60);
	});

	it('reverses the row stagger when the dropdown closes', () => {
		expect(dropdownRowCloseDelay(7, 8)).toBe(0);
		expect(dropdownRowCloseDelay(0, 8)).toBe(220);
		expect(dropdownRowCloseDelay(1, 4)).toBe(60);
	});

	it('defines the dialog and dropdown animations and reduced-motion guard', () => {
		for (const keyframe of [
			'motion-dialog-panel-in-position',
			'motion-dialog-panel-in-scale',
			'motion-dialog-panel-out-scale',
			'motion-dialog-body-in-position',
			'motion-dialog-action-in-position',
			'motion-dialog-action-out-position',
			'motion-option-list-in-height',
			'motion-option-list-out-height',
			'motion-option-row-in-position',
			'motion-option-row-out-position'
		]) {
			expect(css).toContain(`@keyframes ${keyframe}`);
		}
		expect(css).toContain('@utility motion-dialog-panel');
		expect(css).toContain('@utility motion-option-list');
		expect(css).toContain('@utility motion-option-row');
		expect(css).toContain("&[data-state='closed']");
		expect(css).toContain("&[data-open='false']");
		expect(css).toContain('animation: none !important;');
		expect(css).toContain('transition: none !important;');
		expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
	});
});
