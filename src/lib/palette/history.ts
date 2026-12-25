/** Bounded, oldest-to-newest snapshots of previously committed palettes. */
export const HISTORY_LIMIT = 50;

export type PaletteHistory = string[][];

export function sameColours(a: readonly string[], b: readonly string[]): boolean {
	if (a.length !== b.length) return false;
	return a.every((colour, index) => colour === b[index]);
}

export function recordColoursChange(
	history: PaletteHistory,
	previous: readonly string[],
	next: readonly string[]
): PaletteHistory {
	if (sameColours(previous, next)) return history;
	const nextHistory = [...history, [...previous]];
	return nextHistory.length > HISTORY_LIMIT
		? nextHistory.slice(nextHistory.length - HISTORY_LIMIT)
		: nextHistory;
}

export function undoColours(
	history: PaletteHistory
): { colours: string[]; history: PaletteHistory } | null {
	const previous = history.at(-1);
	if (!previous) return null;
	return {
		colours: [...previous],
		history: history.slice(0, -1)
	};
}
