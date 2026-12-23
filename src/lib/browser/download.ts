import { formatHex } from '../color/color';

export const PALETTE_FILENAME = 'palette.txt';

export function paletteExportText(colours: readonly string[]): string {
	return colours.map((colour) => formatHex(colour).toUpperCase()).join('\n');
}

/** Trigger a browser download of newline-separated uppercase hex values. */
export function downloadPalette(colours: readonly string[], doc: Document = document): void {
	const text = paletteExportText(colours);
	const blob = new Blob([text], { type: 'text/plain' });
	const url = URL.createObjectURL(blob);
	const link = doc.createElement('a');
	link.href = url;
	link.download = PALETTE_FILENAME;
	doc.body.appendChild(link);
	link.click();
	link.remove();
	URL.revokeObjectURL(url);
}
