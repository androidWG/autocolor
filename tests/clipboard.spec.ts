import { describe, expect, it } from 'vitest';
import { clipboardHex, copyToClipboard } from '#lib/browser/clipboard';

describe('clipboard helpers', () => {
	it('formats copied hex values uppercase with a leading #', () => {
		expect(clipboardHex('1d2b2a')).toBe('#1D2B2A');
		expect(clipboardHex('#abcdef')).toBe('#ABCDEF');
	});

	it('uses the Clipboard API when available', async () => {
		const written: string[] = [];
		const outcome = await copyToClipboard('#ABCDEF', {
			navigator: {
				clipboard: {
					writeText: (text: string) => {
						written.push(text);
						return Promise.resolve();
					}
				}
			}
		});
		expect(outcome).toBe('copied');
		expect(written).toEqual(['#ABCDEF']);
	});

	function fakeDoc(execResult: boolean) {
		const calls: string[] = [];
		const area = {
			value: '',
			setAttribute: () => {},
			style: {},
			select: () => calls.push('select'),
			remove: () => calls.push('remove')
		};
		const doc = {
			createElement: () => area,
			body: { appendChild: () => calls.push('append') },
			execCommand: (command: string) => {
				calls.push(command);
				return execResult;
			}
		} as unknown as Document;
		return { doc, calls, area };
	}

	it('falls back to legacy execCommand when writeText rejects', async () => {
		const { doc, calls, area } = fakeDoc(true);
		const outcome = await copyToClipboard('#ABCDEF', {
			navigator: {
				clipboard: {
					writeText: () => Promise.reject(new Error('denied'))
				}
			},
			document: doc
		});
		expect(outcome).toBe('copied');
		expect(area.value).toBe('#ABCDEF');
		expect(calls).toEqual(['append', 'select', 'copy', 'remove']);
	});

	it('reports failure and unavailability distinctly', async () => {
		const failed = await copyToClipboard('#ABCDEF', {
			navigator: {
				clipboard: {
					writeText: () => Promise.reject(new Error('denied'))
				}
			},
			document: fakeDoc(false).doc
		});
		expect(failed).toBe('copy_failed');
		const unavailable = await copyToClipboard('#ABCDEF', {
			navigator: {},
			document: fakeDoc(false).doc
		});
		expect(unavailable).toBe('copy_unavailable');
	});
});
