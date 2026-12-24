import { mixHex, normaliseHex } from '../color/color';
import { MAX_SLOTS, MIN_SLOTS } from '../state/schema';
import { CONTRAST_TARGET_HEX, type ContrastTarget } from './contrast-selection';

export interface PaletteSlots {
	colours: string[];
	locked: boolean[];
}

export interface PaletteOperationResult {
	colours: string[];
	locked: boolean[];
	changed: boolean;
}

function clone(colours: readonly string[], locked: readonly boolean[]): PaletteOperationResult {
	return {
		colours: [...colours],
		locked: colours.map((_, index) => Boolean(locked[index])),
		changed: false
	};
}

/** Resize the palette between MIN_SLOTS and MAX_SLOTS, filling new slots with `createColour`. */
export function resizePalette(
	colours: readonly string[],
	locked: readonly boolean[],
	size: number,
	createColour: () => string
): PaletteOperationResult {
	const target = Math.max(MIN_SLOTS, Math.min(MAX_SLOTS, Math.round(size)));
	const next = clone(colours.slice(0, target), locked.slice(0, target));
	while (next.colours.length < target) {
		next.colours.push(createColour());
		next.locked.push(false);
	}
	next.changed =
		next.colours.length !== colours.length || next.colours.some((c, i) => c !== colours[i]);
	return next;
}

/** Insert the Lab midpoint between two adjacent colours. Returns null when full or out of range. */
export function addMidpoint(
	colours: readonly string[],
	locked: readonly boolean[],
	index: number
): PaletteOperationResult | null {
	if (colours.length >= MAX_SLOTS) return null;
	const left = colours[index];
	const right = colours[index + 1];
	if (left === undefined || right === undefined) return null;
	const added = mixHex(left, right, 0.5);
	return {
		colours: [...colours.slice(0, index + 1), added, ...colours.slice(index + 1)],
		locked: [...locked.slice(0, index + 1), false, ...locked.slice(index + 1)],
		changed: true
	};
}

export interface ContrastTargetResult extends PaletteOperationResult {
	pair: [number, number];
}

/**
 * Insert a pure black or white comparison swatch beside the source before
 * opening Contrast Check. It goes after the source, or just before it when the
 * source is the last swatch. Returns null when full or out of range.
 */
export function addContrastTarget(
	colours: readonly string[],
	locked: readonly boolean[],
	sourceIndex: number,
	target: ContrastTarget
): ContrastTargetResult | null {
	if (colours.length >= MAX_SLOTS) return null;
	if (!Number.isInteger(sourceIndex) || sourceIndex < 0 || sourceIndex >= colours.length) {
		return null;
	}
	const insertAt = sourceIndex < colours.length - 1 ? sourceIndex + 1 : sourceIndex;
	const sourceAfter = insertAt <= sourceIndex ? sourceIndex + 1 : sourceIndex;
	const nextColours = [
		...colours.slice(0, insertAt),
		CONTRAST_TARGET_HEX[target],
		...colours.slice(insertAt)
	];
	const nextLocked = [
		...colours.slice(0, insertAt).map((_, index) => Boolean(locked[index])),
		false,
		...colours.slice(insertAt).map((_, offset) => Boolean(locked[insertAt + offset]))
	];
	return {
		colours: nextColours,
		locked: nextLocked,
		changed: true,
		pair: [sourceAfter, insertAt]
	};
}

/** Remove one colour and its lock. Returns null when the palette is already at MIN_SLOTS. */
export function removeAt(
	colours: readonly string[],
	locked: readonly boolean[],
	index: number
): PaletteOperationResult | null {
	if (colours.length <= MIN_SLOTS) return null;
	if (index < 0 || index >= colours.length) return null;
	const nextColours: string[] = [];
	const nextLocked: boolean[] = [];
	for (let current = 0; current < colours.length; current += 1) {
		if (current === index) continue;
		nextColours.push(colours[current]);
		nextLocked.push(Boolean(locked[current]));
	}
	return { colours: nextColours, locked: nextLocked, changed: true };
}

/** Move a colour and its lock together. Out-of-range or no-op moves return the original state. */
export function moveSlot(
	colours: readonly string[],
	locked: readonly boolean[],
	from: number,
	to: number
): PaletteOperationResult {
	if (from === to || from < 0 || to < 0 || from >= colours.length || to >= colours.length) {
		return clone(colours, locked);
	}
	const nextColours = [...colours];
	const nextLocked = colours.map((_, index) => Boolean(locked[index]));
	const [movedColour] = nextColours.splice(from, 1);
	if (movedColour === undefined) return clone(colours, locked);
	const [movedLock] = nextLocked.splice(from, 1);
	nextColours.splice(to, 0, movedColour);
	nextLocked.splice(to, 0, movedLock);
	return { colours: nextColours, locked: nextLocked, changed: true };
}

export function toggleLock(
	colours: readonly string[],
	locked: readonly boolean[],
	index: number
): PaletteOperationResult {
	if (index < 0 || index >= colours.length) return clone(colours, locked);
	const nextLocked = colours.map((_, current) =>
		current === index ? !locked[current] : Boolean(locked[current])
	);
	return { colours: [...colours], locked: nextLocked, changed: true };
}

export function lockAll(
	colours: readonly string[],
	locked: readonly boolean[]
): PaletteOperationResult {
	return {
		colours: [...colours],
		locked: colours.map(() => true),
		changed: locked.some((value) => !value)
	};
}

export function unlockAll(
	colours: readonly string[],
	locked: readonly boolean[]
): PaletteOperationResult {
	return {
		colours: [...colours],
		locked: colours.map(() => false),
		changed: locked.some((value) => value)
	};
}

export function updateColour(
	colours: readonly string[],
	locked: readonly boolean[],
	index: number,
	value: string
): PaletteOperationResult {
	if (index < 0 || index >= colours.length) return clone(colours, locked);
	const normalised = normaliseHex(value);
	return {
		colours: colours.map((colour, current) => (current === index ? normalised : colour)),
		locked: colours.map((_, current) => Boolean(locked[current])),
		changed: true
	};
}
