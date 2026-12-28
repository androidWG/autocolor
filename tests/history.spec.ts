import { describe, expect, it } from 'vitest';
import {
	HISTORY_LIMIT,
	recordHistoryChange,
	redoColours,
	sameColours,
	undoColours,
	type PaletteHistoryState
} from '#lib/palette/history';

const empty = (): PaletteHistoryState => ({ undo: [], redo: [] });

describe('palette colour history', () => {
	it('records the previous colours when a committed change alters them', () => {
		const previous = ['2274a5', 'e7eb90'];
		const history = recordHistoryChange(empty(), previous, ['2274a5', '632b30']);
		expect(history.undo).toEqual([['2274a5', 'e7eb90']]);
		expect(history.redo).toEqual([]);
		expect(history.undo[0]).not.toBe(previous);
		previous.push('ffffff');
		expect(history.undo[0]).toEqual(['2274a5', 'e7eb90']);
	});

	it('skips no-op changes and leaves state and redo untouched', () => {
		const state: PaletteHistoryState = {
			undo: [['2274a5', 'e7eb90']],
			redo: [['2274a5', '632b30']]
		};
		expect(recordHistoryChange(state, ['2274a5', '632b30'], ['2274a5', '632b30'])).toBe(state);
		expect(state.undo).toEqual([['2274a5', 'e7eb90']]);
		expect(state.redo).toEqual([['2274a5', '632b30']]);
	});

	it('keeps exact colour strings and order in snapshots', () => {
		const previous = ['#AaBbCc', '2274A5'];
		const history = recordHistoryChange(empty(), previous, ['aabbcc', '2274a5']);
		expect(history.undo).toEqual([['#AaBbCc', '2274A5']]);
		expect(sameColours(previous, ['#AaBbCc', '2274A5'])).toBe(true);
		expect(sameColours(previous, ['#AaBbCc'])).toBe(false);
	});

	it('undoes the newest snapshot, pushes current colours onto redo and returns copies', () => {
		const state: PaletteHistoryState = {
			undo: [
				['2274a5', 'e7eb90'],
				['2274a5', '632b30']
			],
			redo: []
		};
		const current = ['#AaBbCc', '2274A5'];
		const restored = undoColours(state, current);
		expect(restored).toEqual({
			colours: ['2274a5', '632b30'],
			history: {
				undo: [['2274a5', 'e7eb90']],
				redo: [['#AaBbCc', '2274A5']]
			}
		});
		expect(restored?.colours).not.toBe(state.undo[1]);
		expect(restored?.history.redo[0]).not.toBe(current);
		expect(state.undo).toHaveLength(2);
		expect(state.redo).toEqual([]);
		restored?.colours.push('ffffff');
		restored?.history.redo[0].push('000000');
		expect(state.undo[1]).toEqual(['2274a5', '632b30']);
		expect(current).toEqual(['#AaBbCc', '2274A5']);
		expect(undoColours({ undo: [], redo: [['ffffff']] }, current)).toBeNull();
	});

	it('redoes the newest redo snapshot, pushes current colours back onto undo and returns copies', () => {
		const state: PaletteHistoryState = {
			undo: [],
			redo: [['2274a5', 'e7eb90']]
		};
		const current = ['#AaBbCc', '2274A5'];
		const restored = redoColours(state, current);
		expect(restored).toEqual({
			colours: ['2274a5', 'e7eb90'],
			history: {
				undo: [['#AaBbCc', '2274A5']],
				redo: []
			}
		});
		expect(restored?.colours).not.toBe(state.redo[0]);
		expect(restored?.history.undo[0]).not.toBe(current);
		expect(state.redo).toHaveLength(1);
		expect(current).toEqual(['#AaBbCc', '2274A5']);
		restored?.colours.push('ffffff');
		restored?.history.undo[0].push('000000');
		expect(state.redo[0]).toEqual(['2274a5', 'e7eb90']);
		expect(redoColours({ undo: [['ffffff']], redo: [] }, current)).toBeNull();
	});

	it('clears redo only when a new committed change is recorded', () => {
		const first = ['2274a5', 'e7eb90'];
		const second = ['2274a5', '632b30'];
		const third = ['#AaBbCc', '2274A5'];
		const state: PaletteHistoryState = {
			undo: [first],
			redo: [third]
		};
		expect(recordHistoryChange(state, second, second)).toBe(state);
		expect(state.redo).toEqual([third]);

		const changed = recordHistoryChange(state, second, third);
		expect(changed.undo).toEqual([first, second]);
		expect(changed.undo[1]).not.toBe(second);
		expect(changed.redo).toEqual([]);
		expect(state.undo).toEqual([first]);
		expect(state.redo).toEqual([third]);
	});

	it('round-trips multi-step undo and redo with exact snapshots', () => {
		const first = ['2274a5', 'e7eb90'];
		const second = ['2274a5', '632b30'];
		const third = ['ffffff', '000000'];
		let state: PaletteHistoryState = { undo: [], redo: [] };
		state = recordHistoryChange(state, first, second);
		state = recordHistoryChange(state, second, third);
		expect(state).toEqual({ undo: [first, second], redo: [] });

		const undoneOnce = undoColours(state, third);
		expect(undoneOnce?.colours).toEqual(second);
		expect(undoneOnce?.history).toEqual({ undo: [first], redo: [third] });
		const undoneTwice = undoColours(undoneOnce!.history, second);
		expect(undoneTwice?.colours).toEqual(first);
		expect(undoneTwice?.history).toEqual({ undo: [], redo: [third, second] });

		const redoneOnce = redoColours(undoneTwice!.history, first);
		expect(redoneOnce?.colours).toEqual(second);
		expect(redoneOnce?.history).toEqual({ undo: [first], redo: [third] });
		const redoneTwice = redoColours(redoneOnce!.history, second);
		expect(redoneTwice?.colours).toEqual(third);
		expect(redoneTwice?.history).toEqual({ undo: [first, second], redo: [] });
	});

	it('bounds both undo and redo stacks to the newest history entries', () => {
		const colourAt = (index: number) => `${index.toString(16).padStart(2, '0')}0000`;
		let state: PaletteHistoryState = { undo: [], redo: [] };
		let current = [colourAt(0), 'ffffff'];
		for (let index = 0; index < HISTORY_LIMIT + 5; index += 1) {
			const next = [colourAt(index), '000000'];
			state = recordHistoryChange(state, current, next);
			current = next;
		}
		expect(state.undo).toHaveLength(HISTORY_LIMIT);
		expect(state.undo[0]).toEqual([colourAt(4), '000000']);
		expect(state.undo.at(-1)).toEqual([colourAt(HISTORY_LIMIT + 3), '000000']);

		let colours = current;
		for (let index = 0; index < HISTORY_LIMIT; index += 1) {
			const undone = undoColours(state, colours);
			expect(undone, `undo ${index}`).not.toBeNull();
			state = undone!.history;
			colours = undone!.colours;
		}
		expect(state.undo).toEqual([]);
		expect(state.redo).toHaveLength(HISTORY_LIMIT);

		for (let index = 0; index < HISTORY_LIMIT; index += 1) {
			const redone = redoColours(state, colours);
			expect(redone, `redo ${index}`).not.toBeNull();
			state = redone!.history;
			colours = redone!.colours;
		}
		expect(state.redo).toEqual([]);
		expect(state.undo).toHaveLength(HISTORY_LIMIT);
	});
});
