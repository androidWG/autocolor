import { DEFAULT_PALETTE } from '../auto/defaults';
import { COLOR_FORMATS, isHex, normaliseHex, type PickerColorFormat } from '../color';
import { PICKER_VARIANTS, type PickerVariant } from '../picker';
export type { PickerVariant };
import { METHODS } from '../generator';
import type { Method } from '../generator';
import { clamp } from '../stats';
import { isThemePreference } from '../theme';
import type { ThemePreference } from '../theme';

export const MIN_SLOTS = 2;
export const MAX_SLOTS = 16;

export const SWATCH_VIEWS = ['default', 'contrast', 'shades', 'split'] as const;
export type SwatchView = (typeof SWATCH_VIEWS)[number];

export const COLORBLIND_TYPES = [
	'protanopia',
	'deuteranopia',
	'tritanopia',
	'achromatopsia'
] as const;
export type ColorblindType = (typeof COLORBLIND_TYPES)[number];

export interface TweakDraft {
	hue: number;
	saturation: number;
	brightness: number;
	temperature: number;
}

export const DEFAULT_TWEAK_DRAFT: TweakDraft = {
	hue: 0,
	saturation: 0,
	brightness: 0,
	temperature: 0
};

/** Provisional bounds for persisted drafts until Phase 4 defines slider ranges. */
export const TWEAK_DRAFT_LIMITS: Record<keyof TweakDraft, { min: number; max: number }> = {
	hue: { min: -180, max: 180 },
	saturation: { min: -100, max: 100 },
	brightness: { min: -100, max: 100 },
	temperature: { min: -100, max: 100 }
};

export const TWEAK_DRAFT_KEYS = Object.keys(TWEAK_DRAFT_LIMITS) as (keyof TweakDraft)[];

export interface PersistedState {
	version: 2;
	colours: string[];
	locked: boolean[];
	method: Method;
	theme: ThemePreference;
	activeView: SwatchView;
	colorblindType: ColorblindType;
	tweakActive: boolean;
	colorFormat: PickerColorFormat;
	pickerVariant: PickerVariant;
	tweakDraft: TweakDraft;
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

function isColorblindType(value: unknown): value is ColorblindType {
	return oneOf(COLORBLIND_TYPES, value);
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
		pickerVariant: oneOf(PICKER_VARIANTS, value.pickerVariant) ? value.pickerVariant : 'sliders',
		tweakDraft: sanitizeTweakDraft(value.tweakDraft)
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
		pickerVariant: 'sliders',
		tweakDraft: { ...DEFAULT_TWEAK_DRAFT }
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
		pickerVariant: 'sliders',
		tweakDraft: { ...DEFAULT_TWEAK_DRAFT }
	};
}
