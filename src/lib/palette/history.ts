/** Bounded, oldest-to-newest snapshots of previously committed palettes. */
export const HISTORY_LIMIT = 50;

export type PaletteHistory = string[][];

/** Undo snapshots persist in state v2; redo snapshots are memory-only. */
export interface PaletteHistoryState {
	undo: PaletteHistory;
	redo: PaletteHistory;
}

export function sameColours(a: readonly string[], b: readonly string[]): boolean {
	if (a.length !== b.length) return false;
	return a.every((colour, index) => colour === b[index]);
}

/** Append a copied snapshot, keeping the newest HISTORY_LIMIT entries. */
function appendHistorySnapshot(
	history: PaletteHistory,
	snapshot: readonly string[]
): PaletteHistory {
	const nextHistory = [...history, [...snapshot]];
	return nextHistory.length > HISTORY_LIMIT
		? nextHistory.slice(nextHistory.length - HISTORY_LIMIT)
		: nextHistory;
}

/** Record a committed change and clear any stale redo entries. */
export function recordHistoryChange(
	state: PaletteHistoryState,
	previous: readonly string[],
	next: readonly string[]
): PaletteHistoryState {
	if (sameColours(previous, next)) return state;
	return {
		undo: appendHistorySnapshot(state.undo, previous),
		redo: []
	};
}

export function undoColours(
	state: PaletteHistoryState,
	current: readonly string[]
): { colours: string[]; history: PaletteHistoryState } | null {
	const previous = state.undo.at(-1);
	if (!previous) return null;
	return {
		colours: [...previous],
		history: {
			undo: state.undo.slice(0, -1),
			redo: appendHistorySnapshot(state.redo, current)
		}
	};
}

export function redoColours(
	state: PaletteHistoryState,
	current: readonly string[]
): { colours: string[]; history: PaletteHistoryState } | null {
	const next = state.redo.at(-1);
	if (!next) return null;
	return {
		colours: [...next],
		history: {
			undo: appendHistorySnapshot(state.undo, current),
			redo: state.redo.slice(0, -1)
		}
	};
}
