import { DEFAULT_PALETTE } from '../generate/auto/defaults';
import { COLOR_FORMATS, isHex, normaliseHex, type PickerColorFormat } from '../color/color';
import { COLORBLIND_MODES, type ColorblindMode } from '../color/colorblind';
import { DEFAULT_TWEAK, TWEAK_LIMITS, type TweakValues } from '../color/tweak';
import { METHODS } from '../generate/generator';
import type { Method } from '../generate/generator';
import { clamp } from '../generate/stats';
import { HISTORY_LIMIT, type PaletteHistory } from '../palette/history';
import { isThemePreference } from './theme';
import type { ThemePreference } from './theme';

export const MIN_SLOTS = 2;
export const MAX_SLOTS = 16;

export const SWATCH_VIEWS = ['default', 'contrast', 'shades', 'split'] as const;
export type SwatchView = (typeof SWATCH_VIEWS)[number];

export type ContrastPair = [number, number];
export const DEFAULT_CONTRAST_PAIR: Readonly<ContrastPair> = [0, 1];

export function normaliseContrastPair(value: unknown, slotCount: number): ContrastPair {
	if (Array.isArray(value) && value.length === 2) {
		const [first, second] = value as unknown[];
		if (
			typeof first === 'number' &&
			typeof second === 'number' &&
			Number.isInteger(first) &&
			Number.isInteger(second) &&
			first !== second &&
			first >= 0 &&
			second >= 0 &&
			first < slotCount &&
			second < slotCount
		) {
			return [first, second];
		}
	}
	return [DEFAULT_CONTRAST_PAIR[0], DEFAULT_CONTRAST_PAIR[1]];
}

export type TweakDraft = TweakValues;

export const DEFAULT_TWEAK_DRAFT: TweakDraft = { ...DEFAULT_TWEAK };

/** Persisted draft bounds share the Tweak transform's Figma slider ranges. */
export const TWEAK_DRAFT_LIMITS = TWEAK_LIMITS;

export const TWEAK_DRAFT_KEYS = Object.keys(TWEAK_DRAFT_LIMITS) as (keyof TweakDraft)[];

export interface PersistedState {
	version: 2;
	colours: string[];
	locked: boolean[];
	method: Method;
	theme: ThemePreference;
	activeView: SwatchView;
	colorblindType: ColorblindMode;
	tweakActive: boolean;
	colorFormat: PickerColorFormat;
	contrastPair: ContrastPair;
	tweakDraft: TweakDraft;
	history: PaletteHistory;
	shadeAnchors: (string | null)[];
}

export interface LegacyStateV1 {
	colours: string[];
	locked: boolean[];
	method: Method;
}

export interface LoadedState {
	state: PersistedState | null;
	migrated: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function oneOf<T extends string>(values: readonly T[], value: unknown): value is T {
	return typeof value === 'string' && (values as readonly string[]).includes(value);
}

function isMethod(value: unknown): value is Method {
	return oneOf(METHODS, value);
}

function isSwatchView(value: unknown): value is SwatchView {
	return oneOf(SWATCH_VIEWS, value);
}

function isColorblindType(value: unknown): value is ColorblindMode {
	return oneOf(COLORBLIND_MODES, value);
}

function parseColours(value: unknown): string[] | null {
	if (!Array.isArray(value) || value.length < MIN_SLOTS) return null;
	if (!value.every((item) => typeof item === 'string' && isHex(item))) return null;
	return (value as string[]).map((item) => normaliseHex(item)).slice(0, MAX_SLOTS);
}

function parseLocked(value: unknown, count: number): boolean[] {
	if (!Array.isArray(value)) return Array.from({ length: count }, () => false);
	return Array.from({ length: count }, (_, index) => Boolean(value[index]));
}

/** Structurally align shade anchors to the palette length; invalid entries become null. */
export function parseShadeAnchors(value: unknown, count: number): (string | null)[] {
	const entries: unknown[] = Array.isArray(value) ? (value as unknown[]) : [];
	return Array.from({ length: count }, (_, index) => {
		const entry = entries[index];
		if (typeof entry !== 'string') return null;
		try {
			return normaliseHex(entry);
		} catch {
			return null;
		}
	});
}

function parseHistory(value: unknown): PaletteHistory {
	if (!Array.isArray(value)) return [];
	const entries: PaletteHistory = [];
	for (const entry of value) {
		const colours = parseColours(entry);
		if (colours) entries.push(colours);
	}
	return entries.slice(-HISTORY_LIMIT);
}

function clampNumber(value: unknown, fallback: number, min: number, max: number): number {
	if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
	return clamp(value, min, max);
}

export function sanitizeTweakDraft(value: unknown): TweakDraft {
	const source = isRecord(value) ? value : {};
	const draft = { ...DEFAULT_TWEAK_DRAFT };
	for (const key of TWEAK_DRAFT_KEYS) {
		const limits = TWEAK_DRAFT_LIMITS[key];
		draft[key] = clampNumber(source[key], DEFAULT_TWEAK_DRAFT[key], limits.min, limits.max);
	}
	return draft;
}

function parseRawJson(raw: string | null): unknown {
	if (!raw) return null;
	try {
		return JSON.parse(raw) as unknown;
	} catch {
		return null;
	}
}

/** Validate a stored v2 object, filling defaults for missing/invalid new fields. */
export function normaliseV2State(value: unknown): PersistedState | null {
	if (!isRecord(value) || value.version !== 2) return null;
	const colours = parseColours(value.colours);
	if (!colours) return null;
	return {
		version: 2,
		colours,
		locked: parseLocked(value.locked, colours.length),
		method: isMethod(value.method) ? value.method : 'AUTO',
		theme: isThemePreference(value.theme) ? value.theme : 'system',
		activeView: isSwatchView(value.activeView) ? value.activeView : 'default',
		colorblindType: isColorblindType(value.colorblindType) ? value.colorblindType : 'protanopia',
		tweakActive: typeof value.tweakActive === 'boolean' ? value.tweakActive : false,
		colorFormat: oneOf(COLOR_FORMATS, value.colorFormat) ? value.colorFormat : 'hex',
		contrastPair: normaliseContrastPair(value.contrastPair, colours.length),
		tweakDraft: sanitizeTweakDraft(value.tweakDraft),
		history: parseHistory(value.history),
		shadeAnchors: parseShadeAnchors(value.shadeAnchors, colours.length)
	};
}

export function parseV2State(raw: string | null): PersistedState | null {
	return normaliseV2State(parseRawJson(raw));
}

/** Validate legacy v1 state (no version field; colours/locked/method). */
export function parseLegacyV1State(raw: string | null): LegacyStateV1 | null {
	const value = parseRawJson(raw);
	if (!isRecord(value)) return null;
	const colours = parseColours(value.colours);
	if (!colours) return null;
	return {
		colours,
		locked: parseLocked(value.locked, colours.length),
		method: isMethod(value.method) ? value.method : 'AUTO'
	};
}

export function migrateV1ToV2(legacy: LegacyStateV1): PersistedState {
	return {
		version: 2,
		colours: [...legacy.colours],
		locked: [...legacy.locked],
		method: legacy.method,
		theme: 'system',
		activeView: 'default',
		colorblindType: 'protanopia',
		tweakActive: false,
		colorFormat: 'hex',
		contrastPair: [0, 1],
		tweakDraft: { ...DEFAULT_TWEAK_DRAFT },
		history: [],
		shadeAnchors: legacy.colours.map(() => null)
	};
}

/** Version -> migration registry used when upgrading stored snapshots. */
export const STATE_MIGRATIONS: Record<number, (raw: string | null) => PersistedState | null> = {
	1: (raw) => {
		const legacy = parseLegacyV1State(raw);
		return legacy ? migrateV1ToV2(legacy) : null;
	}
};

export function migratePersistedVersion(
	version: number,
	raw: string | null
): PersistedState | null {
	return STATE_MIGRATIONS[version]?.(raw) ?? null;
}

export function createDefaultState(theme: ThemePreference = 'system'): PersistedState {
	const colours = [...DEFAULT_PALETTE];
	return {
		version: 2,
		colours,
		locked: colours.map(() => false),
		method: 'AUTO',
		theme,
		activeView: 'default',
		colorblindType: 'protanopia',
		tweakActive: false,
		colorFormat: 'hex',
		contrastPair: [0, 1],
		tweakDraft: { ...DEFAULT_TWEAK_DRAFT },
		history: [],
		shadeAnchors: colours.map(() => null)
	};
}
