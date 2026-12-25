import { describe, expect, it } from 'vitest';
import {
	createDefaultState,
	LEGACY_STATE_STORAGE_KEY,
	loadPersistedState,
	migrateV1ToV2,
	parseLegacyV1State,
	parseV2State,
	savePersistedState,
	STATE_STORAGE_KEY,
	updatePersistedTheme,
	type PersistedState
} from '#lib/state';
import { DEFAULT_TWEAK_DRAFT } from '#lib/state/schema';
import { COLORBLIND_MODES } from '#lib/color/colorblind';
import { HISTORY_LIMIT } from '#lib/palette/history';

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
	colorFormat: 'lab',
	contrastPair: [1, 0],
	tweakDraft: { hue: 12, saturation: -20, brightness: 5, temperature: -8 },
	history: [['1d2b2a', '2f6f6a']],
	shadeAnchors: ['2274a5', null]
};

describe('state storage and migration', () => {
	it('round-trips each colorblind filter without changing v2 palette data', () => {
		for (const colorblindType of COLORBLIND_MODES) {
			const storage = memoryStorage();
			const state = { ...V2_STATE, colorblindType };
			expect(savePersistedState(state, storage)).toBe(true);
			expect(loadPersistedState(storage)).toEqual({ state, migrated: false });
		}
	});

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
			colorFormat: 'hex',
			contrastPair: [0, 1],
			tweakDraft: DEFAULT_TWEAK_DRAFT,
			history: [],
			shadeAnchors: [null, null, null, null, null]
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

	it('loads older v2 states without history and recovers corrupt history safely', () => {
		const withoutHistory = { ...V2_STATE, history: undefined };
		const oldStorage = memoryStorage({ [STATE_STORAGE_KEY]: JSON.stringify(withoutHistory) });
		expect(loadPersistedState(oldStorage).state?.history).toEqual([]);

		const corruptHistoryStorage = memoryStorage({
			[STATE_STORAGE_KEY]: JSON.stringify({ ...V2_STATE, history: 'corrupt' })
		});
		expect(loadPersistedState(corruptHistoryStorage).state?.history).toEqual([]);

		const mixedHistoryStorage = memoryStorage({
			[STATE_STORAGE_KEY]: JSON.stringify({
				...V2_STATE,
				history: [V2_STATE.history[0], ['bad'], ['2274a5', 'e7eb90']]
			})
		});
		expect(loadPersistedState(mixedHistoryStorage).state?.history).toEqual([
			['1d2b2a', '2f6f6a'],
			['2274a5', 'e7eb90']
		]);
	});

	it('loads older v2 states without shade anchors as nulls and sanitises corrupt anchors', () => {
		const withoutAnchors = { ...V2_STATE, shadeAnchors: undefined };
		const oldStorage = memoryStorage({ [STATE_STORAGE_KEY]: JSON.stringify(withoutAnchors) });
		expect(loadPersistedState(oldStorage).state?.shadeAnchors).toEqual([null, null]);

		for (const shadeAnchors of ['corrupt', 12, {}, ['not-a-colour', 42]]) {
			const storage = memoryStorage({
				[STATE_STORAGE_KEY]: JSON.stringify({ ...V2_STATE, shadeAnchors })
			});
			const loaded = loadPersistedState(storage).state;
			expect(loaded?.shadeAnchors).toEqual([null, null]);
		}
		const mixedStorage = memoryStorage({
			[STATE_STORAGE_KEY]: JSON.stringify({ ...V2_STATE, shadeAnchors: ['#2274A5', 'nope'] })
		});
		expect(loadPersistedState(mixedStorage).state?.shadeAnchors).toEqual(['2274a5', null]);
	});

	it('saves shade anchors aligned to the palette length', () => {
		const storage = memoryStorage();
		expect(
			savePersistedState(
				{ ...V2_STATE, shadeAnchors: ['#2274A5', null, 'ffffff', 'extra'] },
				storage
			)
		).toBe(true);
		expect(loadPersistedState(storage).state?.shadeAnchors).toEqual(['2274a5', null]);

		expect(
			savePersistedState(
				{ ...V2_STATE, colours: ['1d2b2a', '2f6f6a', '8fd0c0'], shadeAnchors: ['#2274A5'] },
				storage
			)
		).toBe(true);
		expect(loadPersistedState(storage).state?.shadeAnchors).toEqual(['2274a5', null, null]);
	});

	it('persists history across reloads and caps it when saving', () => {
		const storage = memoryStorage();
		expect(savePersistedState(V2_STATE, storage)).toBe(true);
		expect(loadPersistedState(storage).state?.history).toEqual(V2_STATE.history);

		const many = Array.from({ length: HISTORY_LIMIT + 3 }, (_, index) => [
			`${index.toString(16).padStart(2, '0')}0000`,
			'ffffff'
		]);
		expect(savePersistedState({ ...V2_STATE, history: many }, storage)).toBe(true);
		const loaded = loadPersistedState(storage).state?.history ?? [];
		expect(loaded).toHaveLength(HISTORY_LIMIT);
		expect(loaded[0]).toEqual(['030000', 'ffffff']);
		expect(loaded.at(-1)).toEqual([`${(HISTORY_LIMIT + 2).toString(16)}0000`, 'ffffff']);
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

	it('round-trips a saved snapshot', () => {
		const storage = memoryStorage();
		expect(savePersistedState(V2_STATE, storage)).toBe(true);
		expect(loadPersistedState(storage)).toEqual({ state: V2_STATE, migrated: false });
	});

	it('normalises the contrast pair against the palette size when saving', () => {
		const storage = memoryStorage();
		expect(savePersistedState({ ...V2_STATE, contrastPair: [4, 4] }, storage)).toBe(true);
		expect(loadPersistedState(storage).state?.contrastPair).toEqual([0, 1]);
		expect(savePersistedState({ ...V2_STATE, contrastPair: [1, 0] }, storage)).toBe(true);
		expect(loadPersistedState(storage).state?.contrastPair).toEqual([1, 0]);
	});

	it('creates a default v2 snapshot with the showcase palette', () => {
		const state = createDefaultState('light');
		expect(state.version).toBe(2);
		expect(state.theme).toBe('light');
		expect(state.colours).toHaveLength(5);
		expect(state.locked.every((value) => value === false)).toBe(true);
		expect(state.method).toBe('AUTO');
		expect(state.contrastPair).toEqual([0, 1]);
		expect(state.history).toEqual([]);
		expect(state.shadeAnchors).toEqual([null, null, null, null, null]);
	});

	it('updates only the persisted theme preference', () => {
		const storage = memoryStorage({ [STATE_STORAGE_KEY]: JSON.stringify(V2_STATE) });
		expect(updatePersistedTheme('light', storage)).toBe(true);
		const updated = loadPersistedState(storage).state;
		expect(updated?.theme).toBe('light');
		expect(updated?.colours).toEqual(V2_STATE.colours);
		expect(updated?.tweakDraft).toEqual(V2_STATE.tweakDraft);
		expect(updated?.shadeAnchors).toEqual(V2_STATE.shadeAnchors);

		const fresh = memoryStorage();
		expect(updatePersistedTheme('dark', fresh)).toBe(true);
		expect(loadPersistedState(fresh).state?.theme).toBe('dark');
	});
});
