import { describe, expect, it } from 'vitest';
import {
	chooseDropdownSide,
	dropdownListHeight,
	dropdownSmallListHeight,
	overflowFade
} from '#lib/dropdown';

it('sizes small menus and fades only edges with hidden rows', () => {
	expect(dropdownSmallListHeight(5)).toBe(140);
	expect(dropdownSmallListHeight(6)).toBe(166);
	const fade = (scrollTop: number, scrollHeight = 156) =>
		overflowFade({ scrollTop, scrollHeight, clientHeight: 130 });
	expect(fade(0, 130)).toEqual({ top: false, bottom: false });
	expect(fade(1)).toEqual({ top: false, bottom: true });
	expect(fade(12)).toEqual({ top: true, bottom: true });
	expect(fade(25)).toEqual({ top: true, bottom: false });
});

describe('dropdown side selection', () => {
	it('computes the natural list height from row count', () => {
		expect(dropdownListHeight(8)).toBe(290);
		expect(dropdownListHeight(4)).toBe(154);
	});

	it('prefers bottom when it fits, then top when only top fits', () => {
		const base = {
			naturalHeight: dropdownListHeight(8),
			viewportHeight: 1024,
			sideOffset: 6
		};
		expect(chooseDropdownSide({ ...base, triggerTop: 300, triggerBottom: 346 })).toBe('bottom');
		expect(chooseDropdownSide({ ...base, triggerTop: 700, triggerBottom: 746 })).toBe('top');
	});

	it('keeps the side with more room when neither side fits', () => {
		const base = {
			naturalHeight: dropdownListHeight(8),
			viewportHeight: 700,
			sideOffset: 6
		};
		// Trigger near the bottom: more room above -> top.
		expect(chooseDropdownSide({ ...base, triggerTop: 630, triggerBottom: 676 })).toBe('top');
		// Trigger near the top: more room below -> bottom.
		expect(chooseDropdownSide({ ...base, triggerTop: 180, triggerBottom: 226 })).toBe('bottom');
	});
});
