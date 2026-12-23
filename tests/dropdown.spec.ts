import { describe, expect, it } from 'vitest';
import {
	chooseDropdownSide,
	dropdownListHeight,
	dropdownSmallListHeight,
	overflowFade,
	visibleDropdownOptions
} from '#lib/ui/dropdown';

it('sizes small menus and fades only edges with hidden rows', () => {
	expect(dropdownSmallListHeight(5)).toBe(188);
	expect(dropdownSmallListHeight(6)).toBe(222);
	const fade = (scrollTop: number) =>
		overflowFade({ scrollTop, scrollHeight: 204, clientHeight: 170 });
	expect(overflowFade({ scrollTop: 0, scrollHeight: 170, clientHeight: 170 })).toEqual({
		top: false,
		bottom: false
	});
	expect(fade(0)).toEqual({ top: false, bottom: true });
	expect(fade(1)).toEqual({ top: false, bottom: true });
	expect(fade(2)).toEqual({ top: true, bottom: true });
	expect(fade(33)).toEqual({ top: true, bottom: false });
});

describe('visible dropdown options', () => {
	const options = [
		{ value: 'hex', label: 'HEX' },
		{ value: 'hsb', label: 'HSB' },
		{ value: 'rgb', label: 'RGB' }
	];

	it('returns every option unchanged when the selected row is shown', () => {
		expect(visibleDropdownOptions(options, 'hsb')).toBe(options);
		expect(visibleDropdownOptions(options, 'hsb', true)).toBe(options);
	});

	it('omits the selected option when the selected row is hidden', () => {
		expect(visibleDropdownOptions(options, 'hsb', false)).toEqual([
			{ value: 'hex', label: 'HEX' },
			{ value: 'rgb', label: 'RGB' }
		]);
	});

	it('falls back to the full list when omitting the selection would leave no options', () => {
		const single = [{ value: 'hex', label: 'HEX' }];
		expect(visibleDropdownOptions(single, 'hex', false)).toBe(single);
		expect(visibleDropdownOptions(options, 'missing', false)).toEqual(options);
	});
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
