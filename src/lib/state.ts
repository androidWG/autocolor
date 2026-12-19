import { DEFAULT_PALETTE } from './auto/defaults';
import { isHex, normaliseHex } from './color';
import { METHODS } from './generator';
import type { Method } from './generator';
import { isThemePreference } from './theme';
import type { ThemePreference } from './theme';

export const STATE_STORAGE_KEY = 'autocolor.state.v2';
export const LEGACY_STATE_STORAGE_KEY = 'autocolor.state.v1';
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

export interface PersistedState {
	version: 2;
	colours: string[];
	locked: boolean[];
	method: Method;
	theme: ThemePreference;
	activeView: SwatchView;
	colorblindType: ColorblindType;
	tweakActive: boolean;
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

function isMethod(value: unknown): value is Method {
	return typeof value === 'string' && (METHODS as readonly string[]).includes(value);
}

function isSwatchView(value: unknown): value is SwatchView {
	return typeof value === 'string' && (SWATCH_VIEWS as readonly string[]).includes(value);
}

function isColorblindType(value: unknown): value is ColorblindType {
	return typeof value === 'string' && (COLORBLIND_TYPES as readonly string[]).includes(value);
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
	return Math.min(max, Math.max(min, value));
}

export function sanitizeTweakDraft(value: unknown): TweakDraft {
	if (!isRecord(value)) return { ...DEFAULT_TWEAK_DRAFT };
	return {
		hue: clampNumber(
			value.hue,
			DEFAULT_TWEAK_DRAFT.hue,
			TWEAK_DRAFT_LIMITS.hue.min,
			TWEAK_DRAFT_LIMITS.hue.max
		),
		saturation: clampNumber(
			value.saturation,
			DEFAULT_TWEAK_DRAFT.saturation,
			TWEAK_DRAFT_LIMITS.saturation.min,
			TWEAK_DRAFT_LIMITS.saturation.max
		),
		brightness: clampNumber(
			value.brightness,
			DEFAULT_TWEAK_DRAFT.brightness,
			TWEAK_DRAFT_LIMITS.brightness.min,
			TWEAK_DRAFT_LIMITS.brightness.max
		),
		temperature: clampNumber(
			value.temperature,
			DEFAULT_TWEAK_DRAFT.temperature,
			TWEAK_DRAFT_LIMITS.temperature.min,
			TWEAK_DRAFT_LIMITS.temperature.max
		)
	};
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
		tweakDraft: { ...DEFAULT_TWEAK_DRAFT }
	};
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
		tweakDraft: { ...DEFAULT_TWEAK_DRAFT }
	};
}

export function savePersistedState(
	state: PersistedState,
	storage: Pick<Storage, 'setItem'> = localStorage
): boolean {
	try {
		storage.setItem(STATE_STORAGE_KEY, JSON.stringify(state));
		return true;
	} catch {
		return false;
	}
}

/**
 * Load v2 state, or migrate legacy v1 once. If migration succeeds, the v2
 * snapshot is written and the v1 key is removed; corrupt data is ignored.
 */
export function loadPersistedState(
	storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage
): LoadedState {
	let v2Raw: string | null;
	try {
		v2Raw = storage.getItem(STATE_STORAGE_KEY);
	} catch {
		return { state: null, migrated: false };
	}
	const v2 = parseV2State(v2Raw);
	if (v2) return { state: v2, migrated: false };

	let v1Raw: string | null;
	try {
		v1Raw = storage.getItem(LEGACY_STATE_STORAGE_KEY);
	} catch {
		return { state: null, migrated: false };
	}
	const legacy = parseLegacyV1State(v1Raw);
	if (!legacy) return { state: null, migrated: false };

	const migrated = migrateV1ToV2(legacy);
	if (savePersistedState(migrated, storage)) {
		try {
			storage.removeItem(LEGACY_STATE_STORAGE_KEY);
		} catch {
			/* leaving the legacy key is harmless */
		}
	}
	return { state: migrated, migrated: true };
}

/** Persist an app-theme preference inside state v2 without touching palette data. */
export function updatePersistedTheme(
	preference: ThemePreference,
	storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> = localStorage
): boolean {
	const loaded = loadPersistedState(storage);
	const state = loaded.state
		? { ...loaded.state, theme: preference }
		: createDefaultState(preference);
	return savePersistedState(state, storage);
}
