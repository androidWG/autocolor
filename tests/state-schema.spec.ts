import { describe, expect, it } from 'vitest';
import {
	DEFAULT_CONTRAST_PAIR,
	DEFAULT_TWEAK_DRAFT,
	MAX_SLOTS,
	normaliseContrastPair,
	normaliseV2State,
	parseV2State,
	STATE_MIGRATIONS,
	TWEAK_DRAFT_LIMITS,
	sanitizeTweakDraft,
	type PersistedState
} from '#lib/state/schema';
import { COLORBLIND_MODES } from '#lib/color/colorblind';

const V2_STATE: PersistedState = {
	version: 2,
	colours: ['1d2b2a', '2f6f6a'],
	locked: [true, false],
	method: 'ANALOGOUS',
	theme: 'dark',
	activeView: 'contrast',
	colorblindType: 'deuteranopia',
	tweakActive: true,
	colorFormat: 'rgb',
	contrastPair: [1, 0],
	tweakDraft: { hue: 12, saturation: -20, brightness: 5, temperature: -8 },
	history: [['1d2b2a', '2f6f6a']],
	// Structurally valid anchor fixture: schema parsing only normalises hex and
	// aligns length. Ramp membership is owned by palette/shades
	// normaliseShadeAnchors, so '2274a5' must survive here even though '1d2b2a'
	// is not a row of its ramp.
	shadeAnchors: ['2274a5', null]
};

describe('state v2 validation', () => {
	it('accepts each simulation mode and defaults missing or invalid filters to protanopia', () => {
		for (const mode of COLORBLIND_MODES) {
			expect(normaliseV2State({ ...V2_STATE, colorblindType: mode })?.colorblindType).toBe(mode);
		}
		for (const mode of [undefined, null, 'unknown', 1]) {
			expect(normaliseV2State({ ...V2_STATE, colorblindType: mode })?.colorblindType).toBe(
				'protanopia'
			);
		}
	});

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
		expect(normalised?.contrastPair).toEqual([0, 1]);
		expect(normalised?.tweakDraft).toEqual({
			hue: TWEAK_DRAFT_LIMITS.hue.max,
			saturation: TWEAK_DRAFT_LIMITS.saturation.min,
			brightness: DEFAULT_TWEAK_DRAFT.brightness,
			temperature: DEFAULT_TWEAK_DRAFT.temperature
		});
		expect(normalised?.history).toEqual([]);
		expect(normalised?.shadeAnchors).toEqual([null, null]);
	});

	it('normalises additive shade anchors structurally against palette length', () => {
		expect(
			normaliseV2State({ ...V2_STATE, shadeAnchors: ['#2274A5', 'nope', 'extra'] })?.shadeAnchors
		).toEqual(['2274a5', null]);
		expect(normaliseV2State({ ...V2_STATE, shadeAnchors: ['2274a5'] })?.shadeAnchors).toEqual([
			'2274a5',
			null
		]);
		expect(
			normaliseV2State({
				...V2_STATE,
				colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
				shadeAnchors: ['#ABC']
			})?.shadeAnchors
		).toEqual(['aabbcc', null, null]);
		for (const shadeAnchors of [undefined, null, 'corrupt', 12, {}]) {
			expect(normaliseV2State({ ...V2_STATE, shadeAnchors })?.shadeAnchors).toEqual([null, null]);
		}
		expect(normaliseV2State({ ...V2_STATE, shadeAnchors: ['2274a5', 42] })?.shadeAnchors).toEqual([
			'2274a5',
			null
		]);
		expect(normaliseV2State({ ...V2_STATE, shadeAnchors: [null, ''] })?.shadeAnchors).toEqual([
			null,
			null
		]);
	});

	it('validates history snapshots, skips invalid entries and caps the stack', () => {
		for (const history of [undefined, null, 'nope', {}, 12]) {
			expect(normaliseV2State({ ...V2_STATE, history })?.history).toEqual([]);
		}
		const validEntry = ['2274a5', 'e7eb90'];
		const normalised = normaliseV2State({
			...V2_STATE,
			history: [validEntry, ['not-a-colour', 'ffffff'], ['only-one'], ['#abc', '2274A5'], null]
		});
		expect(normalised?.history).toEqual([validEntry, ['aabbcc', '2274a5']]);

		const many = Array.from({ length: 60 }, (_, index) => [
			`${index.toString(16).padStart(2, '0')}0000`,
			'ffffff'
		]);
		const capped = normaliseV2State({ ...V2_STATE, history: many })?.history ?? [];
		expect(capped).toHaveLength(50);
		expect(capped[0]).toEqual(['0a0000', 'ffffff']);
		expect(capped.at(-1)).toEqual(['3b0000', 'ffffff']);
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

	it('accepts distinct in-range contrast pairs and falls back for malformed pairs', () => {
		expect(normaliseContrastPair([1, 3], 4)).toEqual([1, 3]);
		expect(normaliseContrastPair([0, 1], 2)).toEqual([0, 1]);
		expect(normaliseContrastPair([4, 0], 5)).toEqual([4, 0]);
		const invalid: unknown[] = [
			undefined,
			null,
			'0,1',
			[0],
			[0, 1, 2],
			[0, 0],
			[0, 4],
			[-1, 0],
			[0.5, 1],
			['0', 1],
			[Number.NaN, 1],
			[0, true]
		];
		for (const value of invalid) {
			const pair = normaliseContrastPair(value, 4);
			expect(pair).toEqual([0, 1]);
			expect(pair).toEqual([...DEFAULT_CONTRAST_PAIR]);
			expect(pair).not.toBe(DEFAULT_CONTRAST_PAIR);
		}
	});

	it('defaults absent or unsupported picker format in existing v2 data', () => {
		for (const bad of [undefined, 'unknown', 12]) {
			expect(parseV2State(JSON.stringify({ ...V2_STATE, colorFormat: bad }))).toMatchObject({
				colorFormat: 'hex'
			});
		}
	});

	it('defaults missing contrast pairs and rejects invalid stored pairs', () => {
		for (const pair of [undefined, [0, 0], [0, 2], [-1, 0], [0.5, 1], [0, 1, 2]]) {
			expect(
				parseV2State(JSON.stringify({ ...V2_STATE, contrastPair: pair }))?.contrastPair
			).toEqual([0, 1]);
		}
		expect(
			parseV2State(JSON.stringify({ ...V2_STATE, contrastPair: [1, 0] }))?.contrastPair
		).toEqual([1, 0]);
	});
});

describe('state schema helpers', () => {
	it('registers version migrations through a registry map', () => {
		const legacy = JSON.stringify({
			colours: ['#1D2B2A', '2f6f6a'],
			locked: [true, false],
			method: 'TRIADIC'
		});
		const migrated = STATE_MIGRATIONS[1](legacy);
		expect(migrated?.version).toBe(2);
		expect(migrated?.colours).toEqual(['1d2b2a', '2f6f6a']);
		expect(migrated?.contrastPair).toEqual([0, 1]);
		expect(migrated?.history).toEqual([]);
		expect(migrated?.shadeAnchors).toEqual([null, null]);
		expect(STATE_MIGRATIONS[99]).toBeUndefined();
	});

	it('sanitizes tweak drafts in a loop over the shared bounds', () => {
		expect(
			sanitizeTweakDraft({ hue: 500, saturation: -500, brightness: 5, temperature: NaN })
		).toEqual({
			hue: TWEAK_DRAFT_LIMITS.hue.max,
			saturation: TWEAK_DRAFT_LIMITS.saturation.min,
			brightness: 5,
			temperature: DEFAULT_TWEAK_DRAFT.temperature
		});
	});
});
