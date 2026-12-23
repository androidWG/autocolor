export type DropdownSide = 'top' | 'bottom';

/** One option row is 34px tall in the kit. */
export const OPTION_ROW_HEIGHT = 34;

/** Vertical padding (8px top + 8px bottom) plus the 1px transparent border. */
export const OPTION_LIST_CHROME_HEIGHT = 18;

/** Natural resting height of an option list with `count` rows. */
export function dropdownListHeight(
	count: number,
	rowHeight = OPTION_ROW_HEIGHT,
	chrome = OPTION_LIST_CHROME_HEIGHT
): number {
	return Math.max(0, count) * rowHeight + chrome;
}

export const DROPDOWN_SMALL_ROW_HEIGHT = 34;
export const DROPDOWN_SMALL_LIST_PADDING = 8;
export const DROPDOWN_SMALL_LIST_BORDER = 1;

export function dropdownSmallListHeight(count: number) {
	return dropdownListHeight(
		count,
		DROPDOWN_SMALL_ROW_HEIGHT,
		2 * (DROPDOWN_SMALL_LIST_PADDING + DROPDOWN_SMALL_LIST_BORDER)
	);
}

/**
 * Options shown in a dropdown menu. With `showSelected` off the selected option
 * is omitted entirely; if that would leave no options, fall back to showing the
 * full list (including the selected row).
 */
export function visibleDropdownOptions<T extends { value: string }>(
	options: readonly T[],
	selectedValue: string,
	showSelected = true
): readonly T[] {
	if (showSelected) return options;
	const filtered = options.filter((option) => option.value !== selectedValue);
	return filtered.length > 0 ? filtered : options;
}

export function overflowFade(
	{
		scrollTop,
		scrollHeight,
		clientHeight
	}: { scrollTop: number; scrollHeight: number; clientHeight: number },
	threshold = 1
) {
	return {
		top: scrollTop > threshold,
		bottom: scrollTop + clientHeight < scrollHeight - threshold
	};
}

export type DropdownSideInput = {
	triggerTop: number;
	triggerBottom: number;
	naturalHeight: number;
	viewportHeight: number;
	sideOffset: number;
	collisionPadding?: number;
};

/**
 * Pick the dropdown side once, using the list's natural resting height. Freezing
 * this choice keeps an animated (or overshooting) list from flipping sides mid-open.
 */
export function chooseDropdownSide({
	triggerTop,
	triggerBottom,
	naturalHeight,
	viewportHeight,
	sideOffset,
	collisionPadding = 8
}: DropdownSideInput): DropdownSide {
	const spaceBelow = viewportHeight - triggerBottom - sideOffset - collisionPadding;
	const spaceAbove = triggerTop - sideOffset - collisionPadding;

	if (spaceBelow >= naturalHeight) return 'bottom';
	if (spaceAbove >= naturalHeight) return 'top';
	return spaceBelow >= spaceAbove ? 'bottom' : 'top';
}
