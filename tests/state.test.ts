import { describe, expect, it } from 'vitest';
import {
	createDefaultState,
	DEFAULT_TWEAK_DRAFT,
	LEGACY_STATE_STORAGE_KEY,
	loadPersistedState,
	MAX_SLOTS,
	migrateV1ToV2,
	normaliseV2State,
	parseLegacyV1State,
	parseV2State,
	savePersistedState,
	STATE_STORAGE_KEY,
	TWEAK_DRAFT_LIMITS,
	updatePersistedTheme,
	type PersistedState
} from '#lib/state';

function memoryStorage(initial: Record<string, string> = {}) {
	const data = new Map(Object.entries(initial));
	return {
		getItem: (key: string) => data.get(key) ?? null,
		setItem: (key: string, value: string) => {
			data.set(key, value);
		},
		removeItem: (key: string) => {
			data.delete(key);
		},
		has: (key: string) => data.has(key),
		peek: (key: string) => data.get(key)
	};
}

const V1_STATE = {
	colours: ['#1D2B2A', '2f6f6a', '8fd0c0', 'f0e6d6', 'faf7f0'],
	locked: [true, false, true, false, false],
	method: 'TRIADIC',
	methodRandomised: false
};

const V2_STATE: PersistedState = {
	version: 2,
	colours: ['1d2b2a', '2f6f6a'],
	locked: [true, false],
	method: 'ANALOGOUS',
	theme: 'dark',
	activeView: 'contrast',
	colorblindType: 'deuteranopia',
	tweakActive: true,
	tweakDraft: { hue: 12, saturation: -20, brightness: 5, temperature: -8 }
};

describe('state v2 validation', () => {
	it('parses a valid v2 snapshot', () => {
		expect(parseV2State(JSON.stringify(V2_STATE))).toEqual(V2_STATE);
	});

	it('fills defaults for missing new fields and clamps tweak drafts', () => {
		const normalised = normaliseV2State({
			version: 2,
			colours: ['#abc', '2274A5'],
			locked: ['yes'],
			method: 'NOPE',
			theme: 'sepia',
			activeView: 'unknown',
			colorblindType: 'unknown',
			tweakActive: 'yes',
			tweakDraft: {
				hue: 999,
				saturation: -999,
				brightness: Number.NaN,
				temperature: 'hot'
			}
		});

		expect(normalised).not.toBeNull();
		expect(normalised?.colours).toEqual(['aabbcc', '2274a5']);
		expect(normalised?.locked).toEqual([true, false]);
		expect(normalised?.method).toBe('AUTO');
		expect(normalised?.theme).toBe('system');
		expect(normalised?.activeView).toBe('default');
		expect(normalised?.colorblindType).toBe('protanopia');
		expect(normalised?.tweakActive).toBe(false);
		expect(normalised?.tweakDraft).toEqual({
			hue: TWEAK_DRAFT_LIMITS.hue.max,
			saturation: TWEAK_DRAFT_LIMITS.saturation.min,
			brightness: DEFAULT_TWEAK_DRAFT.brightness,
			temperature: DEFAULT_TWEAK_DRAFT.temperature
		});
	});

	it('caps colours at the 16-slot maximum', () => {
		const colours = Array.from({ length: 20 }, () => 'abcdef');
		const normalised = normaliseV2State({ version: 2, colours, locked: [] });
		expect(normalised?.colours).toHaveLength(MAX_SLOTS);
		expect(normalised?.locked).toHaveLength(MAX_SLOTS);
	});

	it('rejects corrupt or invalid snapshots safely', () => {
		expect(parseV2State(null)).toBeNull();
		expect(parseV2State('{not json')).toBeNull();
		expect(parseV2State(JSON.stringify({ version: 1, colours: ['aabbcc', 'ddeeff'] }))).toBeNull();
		expect(parseV2State(JSON.stringify({ version: 2, colours: ['only-one'] }))).toBeNull();
		expect(
			parseV2State(JSON.stringify({ version: 2, colours: ['aabbcc', 'not-a-colour'] }))
		).toBeNull();
	});
});

describe('state migration', () => {
	it('reads legacy v1 state into a v2-shaped snapshot', () => {
		const legacy = parseLegacyV1State(JSON.stringify(V1_STATE));
		expect(legacy).not.toBeNull();
		expect(legacy?.colours).toEqual(['1d2b2a', '2f6f6a', '8fd0c0', 'f0e6d6', 'faf7f0']);
		expect(legacy?.locked).toEqual([true, false, true, false, false]);
		expect(legacy?.method).toBe('TRIADIC');

		const migrated = migrateV1ToV2(legacy!);
		expect(migrated).toEqual({
			version: 2,
			colours: legacy?.colours,
			locked: legacy?.locked,
			method: 'TRIADIC',
			theme: 'system',
			activeView: 'default',
			colorblindType: 'protanopia',
			tweakActive: false,
			tweakDraft: DEFAULT_TWEAK_DRAFT
		});
	});

	it('migrates v1 on load, writes v2, and removes the legacy key', () => {
		const storage = memoryStorage({ [LEGACY_STATE_STORAGE_KEY]: JSON.stringify(V1_STATE) });
		const loaded = loadPersistedState(storage);

		expect(loaded.migrated).toBe(true);
		expect(loaded.state?.version).toBe(2);
		expect(loaded.state?.colours).toEqual(
			V1_STATE.colours.map((hex) => hex.replace('#', '').toLowerCase())
		);
		expect(loaded.state?.locked).toEqual(V1_STATE.locked);
		expect(loaded.state?.method).toBe('TRIADIC');
		expect(storage.has(LEGACY_STATE_STORAGE_KEY)).toBe(false);
		expect(parseV2State(storage.peek(STATE_STORAGE_KEY) ?? null)).toEqual(loaded.state);
	});

	it('loads v2 directly without migrating', () => {
		const storage = memoryStorage({ [STATE_STORAGE_KEY]: JSON.stringify(V2_STATE) });
		expect(loadPersistedState(storage)).toEqual({ state: V2_STATE, migrated: false });
	});

	it('returns empty state and does not throw for corrupt storage', () => {
		const storage = memoryStorage({
			[STATE_STORAGE_KEY]: '{broken',
			[LEGACY_STATE_STORAGE_KEY]: JSON.stringify({ colours: ['bad'] })
		});
		expect(loadPersistedState(storage)).toEqual({ state: null, migrated: false });
	});

	it('handles a storage that throws', () => {
		const throwing = {
			getItem: () => {
				throw new Error('denied');
			},
			setItem: () => {
				throw new Error('denied');
			},
			removeItem: () => {
				throw new Error('denied');
			}
		};
		expect(loadPersistedState(throwing)).toEqual({ state: null, migrated: false });
		expect(savePersistedState(V2_STATE, throwing)).toBe(false);
	});
});

describe('state persistence helpers', () => {
	it('round-trips a saved snapshot', () => {
		const storage = memoryStorage();
		expect(savePersistedState(V2_STATE, storage)).toBe(true);
		expect(loadPersistedState(storage)).toEqual({ state: V2_STATE, migrated: false });
	});

	it('creates a default v2 snapshot with the showcase palette', () => {
		const state = createDefaultState('light');
		expect(state.version).toBe(2);
		expect(state.theme).toBe('light');
		expect(state.colours).toHaveLength(5);
		expect(state.locked.every((value) => value === false)).toBe(true);
		expect(state.method).toBe('AUTO');
	});

	it('updates only the persisted theme preference', () => {
		const storage = memoryStorage({ [STATE_STORAGE_KEY]: JSON.stringify(V2_STATE) });
		expect(updatePersistedTheme('light', storage)).toBe(true);
		const updated = loadPersistedState(storage).state;
		expect(updated?.theme).toBe('light');
		expect(updated?.colours).toEqual(V2_STATE.colours);
		expect(updated?.tweakDraft).toEqual(V2_STATE.tweakDraft);

		const fresh = memoryStorage();
		expect(updatePersistedTheme('dark', fresh)).toBe(true);
		expect(loadPersistedState(fresh).state?.theme).toBe('dark');
	});
});
