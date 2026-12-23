import { describe, expect, it } from 'vitest';
import { effectiveDuration, MOTION_EASE, springOptions, SPRING_PRESETS } from '#lib/ui/motion';
import { overlayContrastFor, overlayInkFor, overlayToneFor } from '#lib/state/overlay';
import {
	applyThemePreference,
	isThemePreference,
	resolveTheme,
	setThemePreference,
	THEME_PREFERENCES
} from '#lib/state/theme';

function fakeRoot() {
	return {
		dataset: {} as Record<string, string>,
		style: {} as Record<string, string>
	};
}

describe('theme helpers', () => {
	it('resolves system preference and explicit overrides', () => {
		expect(resolveTheme('system', true)).toBe('dark');
		expect(resolveTheme('system', false)).toBe('light');
		expect(resolveTheme('dark', false)).toBe('dark');
		expect(resolveTheme('light', true)).toBe('light');
	});

	it('validates preferences against the shared list', () => {
		expect(THEME_PREFERENCES).toEqual(['system', 'light', 'dark']);
		expect(isThemePreference('dark')).toBe(true);
		expect(isThemePreference('system')).toBe(true);
		expect(isThemePreference('sepia')).toBe(false);
		expect(isThemePreference(null)).toBe(false);
	});

	it('applies a preference to an element', () => {
		const root = fakeRoot();
		const resolved = setThemePreference('dark', root as unknown as HTMLElement);
		expect(resolved).toBe('dark');
		expect(root.dataset.theme).toBe('dark');
		expect(root.style.colorScheme).toBe('dark');

		const lightRoot = fakeRoot();
		const light = applyThemePreference('light', lightRoot as unknown as HTMLElement);
		expect(light).toBe('light');
		expect(lightRoot.dataset.theme).toBe('light');
		expect(lightRoot.style.colorScheme).toBe('light');
	});
});

describe('swatch overlay tone', () => {
	it('derives tone from the swatch color, not the app theme', () => {
		expect(overlayToneFor('e7eb90')).toBe('dark');
		expect(overlayToneFor('fadf63')).toBe('dark');
		expect(overlayToneFor('e6af2e')).toBe('dark');
		expect(overlayToneFor('2274a5')).toBe('light');
		expect(overlayToneFor('632b30')).toBe('light');
		expect(overlayToneFor('ffffff')).toBe('dark');
		expect(overlayToneFor('151515')).toBe('light');
	});

	it('picks the higher-contrast ink', () => {
		expect(overlayInkFor('2274a5')).toBe('#f5f5f5');
		expect(overlayInkFor('e7eb90')).toBe('#191919');
		expect(overlayContrastFor('ffffff')).toBeGreaterThan(15);
		expect(overlayContrastFor('151515')).toBeGreaterThan(15);
	});
});

describe('motion configuration', () => {
	it('exposes shared spring presets, easings, and reduced-motion durations', () => {
		expect(springOptions('notch')).toEqual(SPRING_PRESETS.notch);
		expect(SPRING_PRESETS.notch.stiffness).toBeGreaterThan(0);
		expect(SPRING_PRESETS.notch.damping).toBeGreaterThan(0);
		expect(MOTION_EASE.swift).toContain('cubic-bezier');
		expect(effectiveDuration(500, false)).toBe(500);
		expect(effectiveDuration(500, true)).toBe(0);
	});
});
