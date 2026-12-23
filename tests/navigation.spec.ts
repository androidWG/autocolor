import { describe, expect, it } from 'vitest';
import { navigationModeFor } from '#lib/ui/navigation';

describe('navigation mode mapping', () => {
	it('maps default, contrast, colorblind, and tweak states', () => {
		expect(navigationModeFor('default', false)).toBe('default');
		expect(navigationModeFor('contrast', false)).toBe('contrast');
		expect(navigationModeFor('split', false)).toBe('colorblind');
		expect(navigationModeFor('default', true)).toBe('tweak');
	});

	it('keeps tweak active above other views', () => {
		expect(navigationModeFor('contrast', true)).toBe('tweak');
	});

	it('treats shades as default until that mode exists', () => {
		expect(navigationModeFor('shades', false)).toBe('default');
	});
});
