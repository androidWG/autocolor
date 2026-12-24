import { isHex } from '../color/color';
import {
	contrastRatio,
	contrastStats,
	passesWcag,
	type ContrastStats,
	type WcagLevel,
	type WcagTextKind
} from '../color/contrast';

export type ContrastPreviewId = 'title' | 'body' | 'ui';

export interface ContrastPreviewSpec {
	id: ContrastPreviewId;
	kind: WcagTextKind;
	levels: readonly WcagLevel[];
}

/** The three visible preview groups in Contrast Check, in reading order. */
export const CONTRAST_PREVIEWS = [
	{ id: 'title', kind: 'large', levels: ['AA', 'AAA'] },
	{ id: 'body', kind: 'normal', levels: ['AA', 'AAA'] },
	{ id: 'ui', kind: 'ui', levels: ['AA'] }
] as const satisfies readonly ContrastPreviewSpec[];

export interface ContrastPreviewOutcome {
	level: WcagLevel;
	pass: boolean;
}

export interface ContrastPreview {
	id: ContrastPreviewId;
	kind: WcagTextKind;
	levels: readonly WcagLevel[];
	outcomes: readonly ContrastPreviewOutcome[];
}

export interface ContrastSwatchView {
	backgroundHex: string;
	foregroundHex: string;
	ratio: number;
	stats: ContrastStats;
	previews: readonly ContrastPreview[];
}

function isResolvedPair(pair: unknown, slotCount: number): pair is readonly [number, number] {
	if (!Array.isArray(pair) || pair.length !== 2) return false;
	const [first, second] = pair as unknown[];
	return (
		typeof first === 'number' &&
		typeof second === 'number' &&
		Number.isInteger(first) &&
		Number.isInteger(second) &&
		first !== second &&
		first >= 0 &&
		second >= 0 &&
		first < slotCount &&
		second < slotCount
	);
}

/**
 * Resolve one swatch's Contrast Check view from a resolved comparison pair.
 * The other paired swatch supplies the foreground colour; all maths comes
 * from the shared contrast helpers.
 */
export function contrastViewFor(
	index: number,
	colours: readonly string[],
	pair: readonly [number, number]
): ContrastSwatchView | null {
	if (!Number.isInteger(index) || index < 0 || index >= colours.length) return null;
	if (!isResolvedPair(pair, colours.length)) return null;
	if (index !== pair[0] && index !== pair[1]) return null;

	const other = index === pair[0] ? pair[1] : pair[0];
	const backgroundHex = colours[index];
	const foregroundHex = colours[other];
	if (
		typeof backgroundHex !== 'string' ||
		typeof foregroundHex !== 'string' ||
		!isHex(backgroundHex) ||
		!isHex(foregroundHex)
	) {
		return null;
	}

	const ratio = contrastRatio(backgroundHex, foregroundHex);
	const stats = contrastStats(foregroundHex, backgroundHex);
	const previews = CONTRAST_PREVIEWS.map((preview) => ({
		id: preview.id,
		kind: preview.kind,
		levels: preview.levels,
		outcomes: preview.levels.map((level) => ({
			level,
			pass: passesWcag(ratio, preview.kind, level)
		}))
	}));

	return { backgroundHex, foregroundHex, ratio, stats, previews };
}

/**
 * Basic contrast check used by the drag pill badges: both AA and AAA must
 * pass for small/normal text, and at least AA for large text. UI contrast is
 * ignored. Uses the shared WCAG thresholds and unrounded ratio.
 */
export function basicContrastPass(firstHex: string, secondHex: string): boolean {
	const ratio = contrastRatio(firstHex, secondHex);
	return (
		passesWcag(ratio, 'normal', 'AA') &&
		passesWcag(ratio, 'normal', 'AAA') &&
		passesWcag(ratio, 'large', 'AA')
	);
}

/**
 * Two-decimal display ratio. The Figma sample pair (8.6951:1) is shown as
 * 8.69:1, so display truncates at the hundredths boundary; pass/fail still
 * evaluates the unrounded ratio.
 */
export function formatContrastRatio(ratio: number): string {
	const hundredths = Math.floor(ratio * 100 + 1e-9) / 100;
	return `${hundredths.toFixed(2)}:1`;
}

export interface FormattedDeltaH {
	value: string;
	suffix: string;
}

export function formatDeltaH(deltaH: number): FormattedDeltaH {
	return { value: deltaH.toFixed(1), suffix: '°' };
}

export function formatDeltaL(deltaL: number): string {
	return deltaL.toFixed(3);
}

export interface FormattedLc {
	prefix: '' | '+' | '-';
	value: string;
}

export function formatLc(lc: number): FormattedLc {
	const value = Math.abs(lc).toFixed(1);
	const rounded = Number(value);
	const prefix: FormattedLc['prefix'] = rounded === 0 ? '' : lc < 0 ? '-' : '+';
	return { prefix, value };
}
