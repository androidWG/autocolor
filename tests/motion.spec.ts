import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	DROPDOWN_ROW_DELAYS,
	dropdownRowCloseDelay,
	dropdownRowDelay,
	effectiveDelay,
	forcedReducedMotion,
	isReducedMotionAttribute,
	MOTION_DURATION,
	MOTION_EASE,
	prefersReducedMotion,
	REDUCED_MOTION_QUERY,
	reducedMotionActive,
	resolveReducedMotion,
	SPRING_BOUNCE,
	SPRING_PRESETS,
	springOptions
} from '#lib/ui/motion';

const css = readFileSync(new URL('../src/lib/styles/motion.css', import.meta.url), 'utf8');
const tokensCss = readFileSync(new URL('../src/lib/styles/tokens.css', import.meta.url), 'utf8');
const materialsCss = readFileSync(
	new URL('../src/lib/styles/materials.css', import.meta.url),
	'utf8'
);

function kebabCase(key: string): string {
	return key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

describe('overlay and dropdown motion', () => {
	it('staggers dropdown rows using the animation timeline delays', () => {
		expect(DROPDOWN_ROW_DELAYS).toEqual([0, 30, 60, 90, 120, 150, 180, 220]);
		expect(dropdownRowDelay(0, 8)).toBe(0);
		expect(dropdownRowDelay(7, 8)).toBe(220);
		expect(dropdownRowDelay(2, 4)).toBe(60);
	});

	it('clamps out-of-range dropdown row indices', () => {
		expect(dropdownRowDelay(-1, 8)).toBe(0);
		expect(dropdownRowDelay(99, 8)).toBe(220);
		expect(dropdownRowDelay(-1, 4)).toBe(0);
		expect(dropdownRowDelay(0, 0)).toBe(0);
	});

	it('reverses the row stagger when the dropdown closes', () => {
		expect(dropdownRowCloseDelay(7, 8)).toBe(0);
		expect(dropdownRowCloseDelay(0, 8)).toBe(220);
		expect(dropdownRowCloseDelay(1, 4)).toBe(60);
		expect(dropdownRowCloseDelay(-1, 4)).toBe(90);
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
		expect(css).toContain(
			'motion-rise-in var(--motion-duration-contrast) var(--motion-ease-out) backwards'
		);
		expect(css).toContain('transition: opacity 400ms var(--motion-ease-out);');
		expect(css).toContain('clip-path: inset(0 100% 0 0)');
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

describe('shared motion presets and helpers', () => {
	it('aligns canonical presets one-to-one with CSS motion tokens', () => {
		const cssDurations = new Map(
			Array.from(tokensCss.matchAll(/--motion-duration-([a-z-]+):\s*(\d+)ms;/g)).map((match) => [
				match[1],
				Number(match[2])
			])
		);
		const cssEases = new Map(
			Array.from(tokensCss.matchAll(/--motion-ease-([a-z-]+):\s*([^;]+);/g)).map((match) => [
				match[1],
				match[2].trim()
			])
		);
		const tsDurations = new Map(
			Object.entries(MOTION_DURATION).map(([key, value]) => [kebabCase(key), value])
		);
		const tsEases = new Map(
			Object.entries(MOTION_EASE).map(([key, value]) => [kebabCase(key), value])
		);

		expect(cssDurations).toEqual(tsDurations);
		expect(cssEases).toEqual(tsEases);
	});

	it('keeps every raw easing in motion.css and materials.css on shared CSS tokens', () => {
		expect(css).not.toMatch(/cubic-bezier\(/);
		expect(materialsCss).not.toMatch(/cubic-bezier\(/);
		expect(css).toContain('var(--motion-ease-pop)');
		expect(css).toContain('var(--motion-ease-exit)');
		expect(materialsCss).toContain('var(--motion-duration-controls)');
	});

	it('exposes persistent spring presets and Figma spring bounce presets', () => {
		expect(springOptions()).toEqual(SPRING_PRESETS.notch);
		for (const [name, preset] of Object.entries(SPRING_PRESETS)) {
			expect(name.length).toBeGreaterThan(0);
			expect(preset.stiffness).toBeGreaterThan(0);
			expect(preset.damping).toBeGreaterThan(0);
			expect(preset.precision).toBeGreaterThan(0);
		}
		expect(SPRING_BOUNCE.soft).toBe(0.25);
		expect(SPRING_BOUNCE.pop).toBe(0.423);
	});

	it('collapses animation delays under reduced motion', () => {
		expect(effectiveDelay(120, false)).toBe(120);
		expect(effectiveDelay(120, true)).toBe(0);
		expect(effectiveDelay(0, false)).toBe(0);
	});

	it('resolves manual and OS reduced-motion signals through pure helpers', () => {
		expect(isReducedMotionAttribute('true')).toBe(true);
		expect(isReducedMotionAttribute('false')).toBe(false);
		expect(isReducedMotionAttribute(undefined)).toBe(false);
		expect(isReducedMotionAttribute(null)).toBe(false);
		expect(resolveReducedMotion(true, undefined)).toBe(true);
		expect(resolveReducedMotion(false, 'true')).toBe(true);
		expect(resolveReducedMotion(false, 'false')).toBe(false);
		expect(resolveReducedMotion(false, undefined)).toBe(false);
	});

	it('reads the manual attribute and OS query through the shared helpers', () => {
		let osMatches = true;
		expect(prefersReducedMotion()).toBe(false);
		vi.stubGlobal('document', {
			documentElement: { dataset: { reduceMotion: 'false' } }
		});
		vi.stubGlobal('window', {
			matchMedia: (query: string) => ({
				matches: query === REDUCED_MOTION_QUERY && osMatches
			})
		});
		expect(REDUCED_MOTION_QUERY).toBe('(prefers-reduced-motion: reduce)');
		expect(prefersReducedMotion()).toBe(true);
		expect(reducedMotionActive(false)).toBe(false);
		expect(forcedReducedMotion()).toBe(false);

		document.documentElement.dataset.reduceMotion = 'true';
		expect(forcedReducedMotion()).toBe(true);
		expect(reducedMotionActive(false)).toBe(true);

		osMatches = false;
		expect(prefersReducedMotion()).toBe(true);
		delete document.documentElement.dataset.reduceMotion;
		expect(prefersReducedMotion()).toBe(false);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});
});
