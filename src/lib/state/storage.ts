import { HISTORY_LIMIT } from '../palette/history';
import { isThemePreference } from './theme';
import type { ThemePreference } from './theme';
import {
	createDefaultState,
	migrateV1ToV2,
	normaliseContrastPair,
	parseLegacyV1State,
	parseShadeAnchors,
	parseV2State,
	type LoadedState,
	type PersistedState
} from './schema';

export { createDefaultState };
export type { LoadedState, PersistedState };

export const STATE_STORAGE_KEY = 'autocolor.state.v2';
export const LEGACY_STATE_STORAGE_KEY = 'autocolor.state.v1';

export function savePersistedState(
	state: PersistedState,
	storage: Pick<Storage, 'setItem'> = localStorage
): boolean {
	try {
		const history = Array.isArray(state.history)
			? state.history.slice(-HISTORY_LIMIT).map((snapshot) => [...snapshot])
			: [];
		const safeState: PersistedState = {
			...state,
			contrastPair: normaliseContrastPair(state.contrastPair, state.colours.length),
			history,
			shadeAnchors: parseShadeAnchors(state.shadeAnchors, state.colours.length)
		};
		storage.setItem(STATE_STORAGE_KEY, JSON.stringify(safeState));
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
	if (!isThemePreference(preference)) return false;
	const loaded = loadPersistedState(storage);
	const state = loaded.state
		? { ...loaded.state, theme: preference }
		: createDefaultState(preference);
	return savePersistedState(state, storage);
}
