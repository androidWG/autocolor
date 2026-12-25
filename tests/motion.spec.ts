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
		expect(css).toContain("[data-reduce-motion='true']");
	});

	it('defines Contrast Check entrance, tag, focus swipe and Color Code fade motion', () => {
		for (const keyframe of [
			'motion-actions-rise',
			'motion-slide-in-top',
			'motion-rise-in',
			'motion-tag-rise',
			'motion-tag-scale',
			'motion-tag-rotate',
			'motion-focus-swipe',
			'motion-contrast-code-fade'
		]) {
			expect(css).toContain(`@keyframes ${keyframe}`);
		}
		for (const utility of [
			'motion-contrast-view',
			'motion-contrast-preview',
			'motion-contrast-tag',
			'motion-contrast-stats',
			'motion-contrast-stat',
			'motion-contrast-color-code',
			'motion-contrast-arrow-in',
			'motion-swatch-surface'
		]) {
			expect(css).toContain(`@utility ${utility}`);
		}
		expect(css).toContain('animation-delay: 60ms, 60ms;');
		expect(css).toContain('animation-delay: 100ms, 100ms;');
		expect(css).toContain('motion-tag-rise 800ms var(--motion-ease-content) 100ms backwards');
		expect(css).toContain('motion-tag-scale 640ms var(--motion-ease-content) 100ms backwards');
		expect(css).toContain(
			'motion-tag-rotate var(--motion-duration-contrast-tag) var(--motion-ease-content) 100ms'
		);
		expect(css).toContain('motion-fade-in 320ms var(--motion-ease-fade) 100ms backwards');
		expect(css).toContain(
			'motion-focus-swipe var(--motion-duration-contrast) var(--motion-ease-out) 50ms'
		);
		expect(css).toContain('animation-delay: 60ms;');
		expect(css).toContain('animation-delay: 80ms;');
		expect(css).toContain('animation-delay: 100ms;');
		expect(css).toContain('motion-rise-in 400ms var(--motion-ease-out) backwards');
		expect(css).toContain('transition: opacity 400ms var(--motion-ease-out);');
		expect(css).toContain('backwards');
		expect(css).toContain('clip-path: inset(0 100% 0 0)');
		expect(css).toContain('background-color: var(--scheme-fill);');
		expect(css).toContain('box-shadow: var(--elevation-medium);');
	});

	it('defines snappy, token-based split fill and label motion without new keyframes', () => {
		expect(css).toMatch(
			/@utility motion-split-fill \{\s*transition: fill var\(--motion-duration-controls\) var\(--motion-ease-out\);\s*\}/
		);
		expect(css).toMatch(
			/@utility motion-split-label \{\s*animation: motion-fade-in var\(--motion-duration-fast\) var\(--motion-ease-out\) backwards;\s*\}/
		);
		expect(css).not.toContain('@keyframes motion-split');
		expect(css).not.toContain('motion-split-fill 4');
	});

	it('defines token-based Tweak preview entry motion capped at the controls duration', () => {
		expect(css).toMatch(
			/@keyframes motion-tweak-preview-in \{\s*from \{\s*opacity: 0;\s*\}\s*to \{\s*opacity: 1;\s*\}\s*\}/
		);
		expect(css).toMatch(
			/@utility motion-tweak-preview \{\s*animation: motion-tweak-preview-in var\(--motion-duration-controls\) var\(--motion-ease-out\)\s+backwards;\s*\}/
		);
		expect(css).not.toContain('motion-tweak-preview-in 4');
	});
});
