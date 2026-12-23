import { describe, expect, it } from 'vitest';
import { PALETTE_FILENAME, paletteExportText } from '#lib/browser/download';

describe('palette export', () => {
	it('formats newline-separated uppercase hex values for palette.txt', () => {
		expect(PALETTE_FILENAME).toBe('palette.txt');
		expect(paletteExportText(['1d2b2a', '#ABCDEF'])).toBe('#1D2B2A\n#ABCDEF');
	});
});
