import { describe, expect, it } from 'vitest';
import { HISTORY_LIMIT, recordColoursChange, undoColours } from '#lib/palette/history';

describe('palette colour history', () => {
	it('records the previous colours when a committed change alters them', () => {
		const previous = ['2274a5', 'e7eb90'];
		const history = recordColoursChange([], previous, ['2274a5', '632b30']);
		expect(history).toEqual([['2274a5', 'e7eb90']]);
		expect(history[0]).not.toBe(previous);
		previous.push('ffffff');
		expect(history[0]).toEqual(['2274a5', 'e7eb90']);
	});

	it('skips no-op changes and leaves the history reference untouched', () => {
		const history = [['2274a5', 'e7eb90']];
		expect(recordColoursChange(history, ['2274a5', '632b30'], ['2274a5', '632b30'])).toBe(history);
		expect(history).toEqual([['2274a5', 'e7eb90']]);
	});

	it('keeps exact colour strings and order in snapshots', () => {
		const previous = ['#AaBbCc', '2274A5'];
		const history = recordColoursChange([], previous, ['aabbcc', '2274a5']);
		expect(history).toEqual([['#AaBbCc', '2274A5']]);
	});

	it('bounds the stack to the newest history entries', () => {
		let history: string[][] = [];
		const colourAt = (index: number) => `${index.toString(16).padStart(2, '0')}0000`;
		for (let index = 0; index < HISTORY_LIMIT + 5; index += 1) {
			history = recordColoursChange(
				history,
				[colourAt(index), 'ffffff'],
				[colourAt(index), '000000']
			);
		}
		expect(history).toHaveLength(HISTORY_LIMIT);
		expect(history[0]).toEqual([colourAt(5), 'ffffff']);
		expect(history.at(-1)).toEqual([colourAt(HISTORY_LIMIT + 4), 'ffffff']);
	});

	it('undoes the newest snapshot, returns a copy and leaves the input history intact', () => {
		const history = [
			['2274a5', 'e7eb90'],
			['2274a5', '632b30']
		];
		const restored = undoColours(history);
		expect(restored).toEqual({
			colours: ['2274a5', '632b30'],
			history: [['2274a5', 'e7eb90']]
		});
		expect(history).toHaveLength(2);
		restored?.colours.push('ffffff');
		expect(history[1]).toEqual(['2274a5', '632b30']);
		expect(undoColours([])).toBeNull();
	});
});
