import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	MOTION_SEQUENCE_CAP_MS,
	ROLLING_HEX_SCRAMBLE,
	ROLLING_NUMBER_MOTION
} from '#lib/ui/motion';
import {
	parseRollingText,
	ROLLING_FADE_STIFFNESS,
	ROLLING_HASH_MULTIPLIER_A,
	ROLLING_HASH_MULTIPLIER_B,
	ROLLING_HASH_MIX,
	ROLLING_HASH_SEED,
	ROLLING_HASH_SEED_MULTIPLIER,
	ROLLING_MAX_FRAME_SECONDS,
	ROLLING_REST_POSITION,
	ROLLING_REST_VELOCITY,
	ROLLING_STAGGER_CAP_RATIO,
	ROLLING_STEP_HZ,
	RollingModel,
	type RollingAlign,
	type RollingMetrics,
	type RollingModelOptions,
	type RollingSlotView,
	rollingHash,
	rollingStaggerDelay,
	SCRAMBLE_MAX_FACES,
	SCRAMBLE_MIN_FACES,
	SCRAMBLE_SEED_STEP,
	unwrapRollingFace
} from '#lib/ui/rolling-number';

const METRICS: RollingMetrics = { lineHeight: 20, advance: () => 10 };
const HEX = ROLLING_HEX_SCRAMBLE;

function tuned(overrides: Partial<RollingModelOptions> = {}): RollingModel {
	return new RollingModel({
		duration: 0.16,
		bounce: 0.1,
		stagger: 0.018,
		speed: 1,
		motionBlur: true,
		blurAmount: 1,
		preservesTypedPrefix: false,
		scramble: '',
		...overrides
	});
}

function tunedHex(overrides: Partial<RollingModelOptions> = {}): RollingModel {
	return new RollingModel({
		...ROLLING_NUMBER_MOTION,
		motionBlur: true,
		blurAmount: 1,
		preservesTypedPrefix: false,
		scramble: HEX,
		...overrides
	});
}

function slotByKey(model: RollingModel, keyId: string): RollingSlotView {
	const slot = model.slots.find((entry) => entry.keyId === keyId);
	if (!slot) throw new Error(`Missing slot ${keyId}`);
	return slot;
}

function driveToSettle(
	model: RollingModel,
	start: number,
	metrics: RollingMetrics = METRICS,
	options: { maxSeconds?: number; step?: number; canvasWidth?: number; align?: RollingAlign } = {}
) {
	const step = options.step ?? 1 / 240;
	const maxSeconds = options.maxSeconds ?? 3;
	const canvasWidth = options.canvasWidth ?? 0;
	const align = options.align ?? 'start';
	let at = start;
	let frame = model.frame(at, metrics, canvasWidth, align);
	while (!frame.settled && at - start < maxSeconds) {
		at += step;
		frame = model.frame(at, metrics, canvasWidth, align);
	}
	return { at, frame };
}

describe('rolling number constants and hashing', () => {
	it('exports the motion and settle constants from the contract', () => {
		expect(ROLLING_STEP_HZ).toBe(240);
		expect(ROLLING_MAX_FRAME_SECONDS).toBe(1);
		expect(ROLLING_STAGGER_CAP_RATIO).toBe(0.3);
		expect(ROLLING_FADE_STIFFNESS).toBe(1.6);
		expect(ROLLING_REST_POSITION).toBe(0.005);
		expect(ROLLING_REST_VELOCITY).toBe(0.02);
		expect(SCRAMBLE_MIN_FACES).toBe(5);
		expect(SCRAMBLE_MAX_FACES).toBe(8);
		expect(SCRAMBLE_SEED_STEP).toBe(7919);
		expect(ROLLING_HASH_MULTIPLIER_A).toBe(374761393);
		expect(ROLLING_HASH_MULTIPLIER_B).toBe(668265263);
		expect(ROLLING_HASH_MIX).toBe(1274126177);
		expect(ROLLING_HASH_SEED_MULTIPLIER).toBe(131);
		expect(ROLLING_HASH_SEED).toBe(977);
	});

	it('computes fixed deterministic hash values without randomness', () => {
		expect(rollingHash(0, 0)).toBe(0);
		expect(rollingHash(1, 2)).toBe(3792824159);
		expect(rollingHash(12345, 977)).toBe(4001841041);
		expect(rollingHash(0, 977)).toBe(3384038055);
		expect(rollingHash(131, 977)).toBe(517376768);
		expect(rollingHash(0, 1)).toBe(3299714085);
	});

	it('contains no Math.random call in the pure model module', () => {
		const source = readFileSync(
			new URL('../src/lib/ui/rolling-number.ts', import.meta.url),
			'utf8'
		);
		expect(source).not.toContain('Math.random');
	});
});

describe('rolling text parsing and token keys', () => {
	it('parses classic numbers with place-counted integer, grouping and fraction keys', () => {
		const parsed = parseRollingText('1,234.56', { locale: 'en' });
		expect(parsed.tokens.map((token) => [token.keyId, token.kind, token.glyph])).toEqual([
			['I:0:3', 'I', '1'],
			['G:0:3', 'G', ','],
			['I:0:2', 'I', '2'],
			['I:0:1', 'I', '3'],
			['I:0:0', 'I', '4'],
			['D:0:0', 'D', '.'],
			['F:0:0', 'F', '5'],
			['F:0:1', 'F', '6']
		]);
		expect(parsed.magnitudes).toEqual([1234.56]);
		expect(
			parseRollingText('1,234.56', { locale: 'en' }).tokens.every((token) => token.run === 0)
		).toBe(true);
	});

	it('uses locale decimal and grouping separators, including NBSP grouping', () => {
		const german = parseRollingText('1.234,56', { locale: 'de' });
		expect(german.tokens.map((token) => [token.kind, token.glyph])).toEqual([
			['I', '1'],
			['G', '.'],
			['I', '2'],
			['I', '3'],
			['I', '4'],
			['D', ','],
			['F', '5'],
			['F', '6']
		]);
		expect(german.magnitudes).toEqual([1234.56]);

		const spaced = parseRollingText('1\u00a0234,56', { locale: 'de' });
		expect(spaced.tokens.filter((token) => token.kind === 'G').map((token) => token.glyph)).toEqual(
			['\u00a0']
		);
		expect(spaced.magnitudes).toEqual([1234.56]);

		const unflanked = parseRollingText('12,', { locale: 'en' });
		expect(unflanked.tokens.map((token) => token.kind)).toEqual(['I', 'I', 'S']);
		expect(unflanked.magnitudes).toEqual([12]);
	});

	it('keeps independent runs, prefix/suffix offsets and signed magnitudes', () => {
		const twoRuns = parseRollingText('1 sub · 2 shells', { locale: 'en' });
		expect(twoRuns.magnitudes).toEqual([1, 2]);
		expect(twoRuns.tokens.map((token) => [token.keyId, token.kind, token.glyph])).toEqual([
			['I:0:0', 'I', '1'],
			['P:1:0', 'P', ' '],
			['P:1:1', 'P', 's'],
			['P:1:2', 'P', 'u'],
			['P:1:3', 'P', 'b'],
			['P:1:4', 'P', ' '],
			['P:1:5', 'P', '·'],
			['P:1:6', 'P', ' '],
			['I:1:0', 'I', '2'],
			['S:0:0', 'S', ' '],
			['S:0:1', 'S', 's'],
			['S:0:2', 'S', 'h'],
			['S:0:3', 'S', 'e'],
			['S:0:4', 'S', 'l'],
			['S:0:5', 'S', 'l'],
			['S:0:6', 'S', 's']
		]);

		const prefixed = parseRollingText('$1,200', { locale: 'en' });
		expect(prefixed.tokens[0]).toMatchObject({ keyId: 'P:0:0', glyph: '$' });
		expect(prefixed.magnitudes).toEqual([1200]);

		expect(parseRollingText('-100', { locale: 'en' }).magnitudes).toEqual([-100]);
		expect(parseRollingText('\u2212100', { locale: 'en' }).magnitudes).toEqual([-100]);
	});

	it('parses scramble runs as one reel run with non-set characters as symbols', () => {
		const hex = parseRollingText('#22A4F5', { scramble: HEX });
		expect(hex.tokens.map((token) => [token.keyId, token.kind, token.run, token.glyph])).toEqual([
			['P:0:0', 'P', 0, '#'],
			['I:0:5', 'I', 0, '2'],
			['I:0:4', 'I', 0, '2'],
			['I:0:3', 'I', 0, 'A'],
			['I:0:2', 'I', 0, '4'],
			['I:0:1', 'I', 0, 'F'],
			['I:0:0', 'I', 0, '5']
		]);
		expect(hex.magnitudes).toEqual([0]);

		const split = parseRollingText('A#B', { scramble: 'AB01' });
		expect(split.tokens.map((token) => [token.keyId, token.glyph])).toEqual([
			['I:0:0', 'A'],
			['P:1:0', '#'],
			['I:1:0', 'B']
		]);
		expect(split.magnitudes).toEqual([0, 0]);
	});

	it('splits grapheme clusters without splitting combining marks', () => {
		const parsed = parseRollingText('e\u0301', { scramble: '' });
		expect(parsed.tokens).toHaveLength(1);
		expect(parsed.tokens[0]).toMatchObject({ keyId: 'S:0:0', kind: 'S', glyph: 'e\u0301' });
	});
});

describe('classic unwrap and rolling direction', () => {
	it('returns the exact rounded value when already on the digit', () => {
		expect(unwrapRollingFace(5, 15, true)).toBe(15);
		expect(unwrapRollingFace(5, 15.00005, false)).toBe(15);
		expect(unwrapRollingFace(5, 14.99995, true)).toBe(15);
	});

	it('picks the 15→8 shortest path instead of sweeping through zero', () => {
		expect(unwrapRollingFace(8, 15, true)).toBe(18);
		expect(unwrapRollingFace(8, 15, false)).toBe(18);
		expect(unwrapRollingFace(3, 15, false)).toBe(13);
		expect(unwrapRollingFace(7, 15, true)).toBe(17);
	});

	it('prefers the direction of change on a five-face tie', () => {
		expect(unwrapRollingFace(0, 15, true)).toBe(20);
		expect(unwrapRollingFace(0, 15, false)).toBe(10);
	});

	it('rolls classic digits in the numeric direction of change', () => {
		const model = tuned();
		model.sync('10', true, 0);
		model.sync('11', true, 0);
		expect(slotByKey(model, 'I:0:0').reel.target).toBe(1);
		model.sync('15', true, 0);
		model.frame(0.03, METRICS, 0, 'start');
		expect(slotByKey(model, 'I:0:0').reel.value).toBeGreaterThan(0);
		model.sync('10', true, 0.03);
		const tens = slotByKey(model, 'I:0:1');
		expect(tens.reel.value).toBe(1);
		expect(tens.reel.target).toBe(1);
		const ones = slotByKey(model, 'I:0:0');
		expect(ones.reel.target).toBe(0);
		expect(ones.reel.target).toBeLessThan(ones.reel.value);
	});

	it('uses signed magnitude with a minus prefix to choose direction', () => {
		const positive = tuned();
		positive.sync('100', true, 0);
		expect(slotByKey(positive, 'I:0:2').reel.target).toBe(1);
		positive.sync('600', true, 0);
		expect(slotByKey(positive, 'I:0:2').reel.target).toBeGreaterThan(1);

		const negative = tuned();
		negative.sync('-100', true, 0);
		expect(slotByKey(negative, 'I:0:2').reel.target).toBe(1);
		negative.sync('-600', true, 0);
		const hundreds = slotByKey(negative, 'I:0:2');
		expect(hundreds.reel.target).toBe(-4);
		expect(hundreds.reel.target).toBeLessThan(hundreds.reel.value);
	});
});

describe('scramble mode rolling', () => {
	it('seeds reel glyphs from the key and hashes intermediate faces deterministically', () => {
		const model = tunedHex();
		model.sync('2274A5', true, 0);
		expect(model.slots.map((slot) => slot.keyId)).toEqual([
			'I:0:5',
			'I:0:4',
			'I:0:3',
			'I:0:2',
			'I:0:1',
			'I:0:0'
		]);
		for (const slot of model.slots) {
			expect(slot.isReel).toBe(true);
			expect(slot.seed).toBe(
				rollingHash(slot.run * ROLLING_HASH_SEED_MULTIPLIER + slot.n, ROLLING_HASH_SEED)
			);
			expect(slot.reel.value).toBe(0);
			expect(slot.reel.target).toBe(0);
			expect(slot.faces.get(0)).toBe(slot.to);
			expect(model.glyphAt(slot, 0)).toBe(slot.to);
			const intermediate = model.glyphAt(slot, -3);
			const expected = Array.from(HEX)[rollingHash(slot.seed, -3) % Array.from(HEX).length];
			expect(intermediate).toBe(expected);
		}
	});

	it('rolls only changed characters through deterministic 5–8 face travel', () => {
		const model = tunedHex();
		const twin = tunedHex();
		model.sync('2274A5', true, 0);
		twin.sync('2274A5', true, 0);
		const before = new Map(model.slots.map((slot) => [slot.keyId, { ...slot }]));
		model.sync('2274A6', true, 0);
		twin.sync('2274A6', true, 0);
		for (const keyId of ['I:0:5', 'I:0:4', 'I:0:3', 'I:0:2', 'I:0:1']) {
			const slot = slotByKey(model, keyId);
			expect(slot.reel.target, keyId).toBe(0);
			expect(slot.delay, keyId).toBe(0);
			expect(slot.to, keyId).toBe(before.get(keyId)?.to);
			expect(slot.seed, keyId).toBe(before.get(keyId)?.seed);
		}
		const changed = slotByKey(model, 'I:0:0');
		const twinChanged = slotByKey(twin, 'I:0:0');
		expect(changed.reel.value).toBe(0);
		expect(changed.reel.target).toBeGreaterThanOrEqual(-SCRAMBLE_MAX_FACES);
		expect(changed.reel.target).toBeLessThanOrEqual(-SCRAMBLE_MIN_FACES);
		expect(changed.seed).toBe((before.get('I:0:0')?.seed ?? 0) + SCRAMBLE_SEED_STEP);
		expect(changed.generation).toBe(1);
		expect(changed.faces.get(0)).toBe('5');
		expect(changed.faces.get(changed.reel.target)).toBe('6');
		expect(changed.to).toBe('6');
		expect(changed.delay).toBe(0);
		expect(twinChanged.reel.target).toBe(changed.reel.target);
		expect(twinChanged.seed).toBe(changed.seed);
		expect(twinChanged.generation).toBe(changed.generation);
		for (let face = -20; face <= 4; face += 1) {
			expect(model.glyphAt(changed, face)).toBe(twin.glyphAt(twinChanged, face));
		}
	});

	it('freezes intermediate glyphs during a roll and retargets in flight without restarting', () => {
		const model = tunedHex();
		model.sync('2274A5', true, 0);
		model.sync('2274A6', true, 0);
		const start = slotByKey(model, 'I:0:0');
		const startTarget = start.reel.target;
		const startSeed = start.seed;
		const startGeneration = start.generation;
		const glyphsBefore = new Map<number, string>();
		for (let face = -20; face <= 4; face += 1) {
			glyphsBefore.set(face, model.glyphAt(start, face));
		}
		model.frame(0.04, METRICS, 0, 'start');
		const moving = slotByKey(model, 'I:0:0');
		expect(moving.reel.velocity).toBeLessThan(0);
		const valueBefore = moving.reel.value;
		const velocityBefore = moving.reel.velocity;

		// Same text mid-flight is a no-op.
		model.sync('2274A6', true, 0.04);
		expect(slotByKey(model, 'I:0:0').reel.value).toBe(valueBefore);
		expect(slotByKey(model, 'I:0:0').reel.velocity).toBe(velocityBefore);
		for (let face = -20; face <= 4; face += 1) {
			expect(model.glyphAt(slotByKey(model, 'I:0:0'), face)).toBe(glyphsBefore.get(face));
		}

		model.sync('2274A7', true, 0.04);
		const retargeted = slotByKey(model, 'I:0:0');
		expect(retargeted.reel.value).toBe(valueBefore);
		expect(retargeted.reel.velocity).toBe(velocityBefore);
		expect(retargeted.seed).toBe(startSeed);
		expect(retargeted.generation).toBe(startGeneration + 1);
		expect(retargeted.faces.get(startTarget)).toBe('6');
		expect(retargeted.reel.target).toBeGreaterThanOrEqual(startTarget - SCRAMBLE_MAX_FACES);
		expect(retargeted.reel.target).toBeLessThanOrEqual(startTarget - SCRAMBLE_MIN_FACES);
		expect(retargeted.faces.get(retargeted.reel.target)).toBe('7');
		expect(retargeted.to).toBe('7');
		expect(retargeted.delay).toBe(0);
		for (let face = -20; face <= 4; face += 1) {
			if (face === retargeted.reel.target) continue;
			expect(model.glyphAt(retargeted, face)).toBe(glyphsBefore.get(face));
		}

		const settled = driveToSettle(model, 0.04);
		expect(settled.frame.settled).toBe(true);
		expect(model.isMoving).toBe(false);
		const rest = slotByKey(model, 'I:0:0');
		expect(rest.reel.value).toBe(rest.reel.target);
		expect(rest.reel.velocity).toBe(0);
		expect(rest.faces.size).toBe(1);
		expect(rest.faces.get(rest.reel.target)).toBe('7');
		expect(rest.from).toBe('7');
		expect(rest.delay).toBe(0);

		// A fresh roll after rest reseeds and re-randomises intermediates deterministically.
		const seedAfterRetarget = rest.seed;
		const previousGlyphs = Array.from({ length: 21 }, (_, index) =>
			model.glyphAt(rest, index - 20)
		);
		model.sync('2274A8', true, settled.at);
		const fresh = slotByKey(model, 'I:0:0');
		expect(fresh.seed).toBe(seedAfterRetarget + SCRAMBLE_SEED_STEP);
		expect(fresh.faces.get(rest.reel.target)).toBe('7');
		expect(fresh.reel.target).toBeGreaterThanOrEqual(rest.reel.target - SCRAMBLE_MAX_FACES);
		expect(fresh.reel.target).toBeLessThanOrEqual(rest.reel.target - SCRAMBLE_MIN_FACES);
		expect(fresh.faces.get(fresh.reel.target)).toBe('8');
		const freshGlyphs = Array.from({ length: 21 }, (_, index) => model.glyphAt(fresh, index - 20));
		expect(freshGlyphs).not.toEqual(previousGlyphs);
	});
});

describe('stagger and retargeting', () => {
	it('computes stagger delays capped at 30% of duration', () => {
		expect(rollingStaggerDelay(0.16, 0, 0.018)).toBe(0);
		expect(rollingStaggerDelay(0.16, 1, 0.018)).toBeCloseTo(0.018, 10);
		expect(rollingStaggerDelay(0.16, 2, 0.018)).toBeCloseTo(0.036, 10);
		expect(rollingStaggerDelay(0.16, 3, 0.018)).toBeCloseTo(0.048, 10);
		expect(rollingStaggerDelay(0.16, 9, 0.018)).toBeCloseTo(0.048, 10);
		expect(rollingStaggerDelay(0.45, 5, 0.035)).toBeCloseTo(0.135, 10);
	});

	it('staggers changed digits right-to-left with the cap and no delay for unchanged places', () => {
		const model = tuned({ scramble: '' });
		model.sync('000000', true, 0);
		model.sync('123456', true, 0);
		const delays = model.slots
			.filter((slot) => slot.kind === 'I')
			.map((slot) => [slot.n, slot.delay] as const)
			.sort((a, b) => a[0] - b[0]);
		expect(delays).toEqual([
			[0, 0],
			[1, 0.018],
			[2, 0.036],
			[3, 0.048],
			[4, 0.048],
			[5, 0.048]
		]);

		const sparse = tuned({ scramble: '' });
		sparse.sync('123456', true, 0);
		sparse.sync('103406', true, 0);
		expect(slotByKey(sparse, 'I:0:1').delay).toBe(0);
		expect(slotByKey(sparse, 'I:0:4').delay).toBeCloseTo(0.018, 10);
		for (const n of [0, 2, 3, 5]) {
			expect(slotByKey(sparse, `I:0:${n}`).delay).toBe(0);
		}
	});

	it('clears delays for in-flight and queued tokens while newly changed at-rest tokens stagger', () => {
		const model = tuned({ scramble: '' });
		model.sync('000000', true, 0);
		model.sync('123456', true, 0);
		expect(slotByKey(model, 'I:0:5').delay).toBeCloseTo(0.048, 10);
		model.sync('234567', true, 0);
		for (const slot of model.slots) expect(slot.delay, slot.keyId).toBe(0);

		const fresh = tuned({ scramble: '' });
		fresh.sync('0000', true, 0);
		fresh.sync('1000', true, 0);
		const movingDigit = slotByKey(fresh, 'I:0:3');
		expect(movingDigit.reel.target).not.toBe(movingDigit.reel.value);
		fresh.sync('1111', true, 0.016);
		expect(slotByKey(fresh, 'I:0:3').delay).toBe(0);
		expect(slotByKey(fresh, 'I:0:2').delay).toBeCloseTo(0.036, 10);
		expect(slotByKey(fresh, 'I:0:1').delay).toBeCloseTo(0.018, 10);
		expect(slotByKey(fresh, 'I:0:0').delay).toBe(0);
	});

	it('preserves spring position and velocity when retargeting classic digits', () => {
		const model = tuned({ scramble: '' });
		model.sync('10', true, 0);
		model.sync('15', true, 0);
		model.frame(0.04, METRICS, 0, 'start');
		const before = slotByKey(model, 'I:0:0');
		expect(before.reel.value).toBeGreaterThan(0);
		expect(before.reel.velocity).toBeGreaterThan(0);
		const value = before.reel.value;
		const velocity = before.reel.velocity;
		model.sync('14', true, 0.04);
		const after = slotByKey(model, 'I:0:0');
		expect(after.reel.value).toBe(value);
		expect(after.reel.velocity).toBe(velocity);
		expect(after.reel.target).not.toBe(before.reel.target);
		expect(after.to).toBe('4');
		expect(model.isMoving).toBe(true);
		expect(model.shownText).toBe('14');
		const settled = driveToSettle(model, 0.04);
		expect(settled.frame.settled).toBe(true);
		const rest = slotByKey(model, 'I:0:0');
		expect(rest.reel.value).toBe(4);
		expect(rest.from).toBe('4');
	});

	it('keeps leading digits on their reels when preservesTypedPrefix shifts place keys', () => {
		const model = tuned({ scramble: '', preservesTypedPrefix: true });
		model.sync('12', true, 0);
		model.sync('120', true, 0);
		expect(
			model.slots.map((slot) => [slot.keyId, slot.to, slot.reel.target, slot.presence.value])
		).toEqual([
			['I:0:2', '1', 1, 1],
			['I:0:1', '2', 2, 1],
			['I:0:0', '0', 0, 0]
		]);
		expect(slotByKey(model, 'I:0:2').delay).toBe(0);
		expect(slotByKey(model, 'I:0:0').presence.target).toBe(1);

		const without = tuned({ scramble: '' });
		without.sync('12', true, 0);
		without.sync('120', true, 0);
		expect(slotByKey(without, 'I:0:1').to).toBe('2');
		expect(slotByKey(without, 'I:0:1').reel.target).not.toBe(1);

		const notPrefix = tuned({ scramble: '', preservesTypedPrefix: true });
		notPrefix.sync('12', true, 0);
		notPrefix.sync('13', true, 0);
		expect(notPrefix.slots.map((slot) => slot.keyId)).toEqual(['I:0:1', 'I:0:0']);
		expect(slotByKey(notPrefix, 'I:0:0').to).toBe('3');
	});
});

describe('symbols, frame geometry and presence', () => {
	it('cross-fades non-reel symbols including classic A–F while digits roll on reels', () => {
		const parsed = parseRollingText('A1B2', { scramble: '' });
		expect(parsed.tokens.map((token) => [token.keyId, token.glyph])).toEqual([
			['P:0:0', 'A'],
			['I:0:0', '1'],
			['P:1:0', 'B'],
			['I:1:0', '2']
		]);

		const model = tuned({ scramble: '' });
		model.sync('A1B2', true, 0);
		expect(model.slots.map((slot) => [slot.keyId, slot.isReel])).toEqual([
			['P:0:0', false],
			['I:0:0', true],
			['P:1:0', false],
			['I:1:0', true]
		]);
		model.sync('C1B2', true, 0);
		const prefix = slotByKey(model, 'P:0:0');
		expect(prefix.from).toBe('A');
		expect(prefix.to).toBe('C');
		expect(prefix.isReel).toBe(false);
		expect(prefix.fade.value).toBe(0);
		expect(prefix.fade.target).toBe(1);
		expect(slotByKey(model, 'I:0:0').reel.target).toBe(1);
		const initialFrame = model.frame(0, METRICS, 0, 'start');
		const symbolSlot = initialFrame.slots[0];
		expect(symbolSlot.content).toEqual({ type: 'symbol', from: 'A', to: 'C', progress: 0 });
		const settled = driveToSettle(model, 0);
		expect(settled.frame.settled).toBe(true);
		const rest = slotByKey(model, 'P:0:0');
		expect(rest.from).toBe('C');
		expect(rest.to).toBe('C');
		expect(rest.fade.value).toBeCloseTo(1, 2);
	});

	it('cross-fades classic letters without creating digit reels', () => {
		const model = tuned({ scramble: '' });
		model.sync('ABCDEF', true, 0);
		expect(model.slots.every((slot) => !slot.isReel)).toBe(true);
		expect(model.slots.map((slot) => slot.keyId)).toEqual([
			'S:0:0',
			'S:0:1',
			'S:0:2',
			'S:0:3',
			'S:0:4',
			'S:0:5'
		]);
		model.sync('ABCDEG', true, 0);
		const last = slotByKey(model, 'S:0:5');
		expect(last.from).toBe('F');
		expect(last.to).toBe('G');
		expect(last.isReel).toBe(false);
	});

	it('derives rest width from parsed glyph advances', () => {
		const metrics: RollingMetrics = {
			lineHeight: 20,
			advance: (glyph) => (glyph === 'W' ? 16 : 10)
		};
		const model = tuned({ scramble: '' });
		expect(model.restWidth('W12', metrics)).toBe(36);
		expect(model.restWidth('1', metrics)).toBe(10);
		const hex = tunedHex();
		expect(hex.restWidth('22A4F5', metrics)).toBe(60);
	});

	it('lays out slots with alignment offsets, presence width, rise, blur and smear', () => {
		const metrics: RollingMetrics = {
			lineHeight: 20,
			advance: (glyph) => (glyph === 'W' ? 16 : 10)
		};
		const model = tuned({ scramble: '' });
		model.sync('W1', true, 0);
		const startFrame = model.frame(0, metrics, 100, 'start');
		expect(startFrame.width).toBe(26);
		expect(startFrame.slots.map((slot) => [slot.x, slot.width])).toEqual([
			[0, 16],
			[16, 10]
		]);
		expect(
			startFrame.slots.every((slot) => slot.smear === 0 && slot.blur === 0 && slot.rise === 0)
		).toBe(true);
		const endFrame = model.frame(0, metrics, 100, 'end');
		expect(endFrame.slots.map((slot) => slot.x)).toEqual([74, 90]);
		const centerFrame = model.frame(0, metrics, 100, 'center');
		expect(centerFrame.slots.map((slot) => slot.x)).toEqual([37, 53]);
		const autoWidthFrame = model.frame(0, metrics, 0, 'end');
		expect(autoWidthFrame.slots.map((slot) => slot.x)).toEqual([0, 16]);

		const symbolChange = tuned({ scramble: '' });
		symbolChange.sync('W1', true, 0);
		symbolChange.sync('X1', true, 0);
		const symbolStart = symbolChange.frame(0, metrics, 0, 'start');
		expect(symbolStart.slots[0].content).toMatchObject({
			type: 'symbol',
			from: 'W',
			to: 'X',
			progress: 0
		});
		expect(symbolStart.slots[0].width).toBe(16);
		const symbolSettled = driveToSettle(symbolChange, 0, metrics);
		expect(symbolSettled.frame.settled).toBe(true);
		expect(symbolSettled.frame.width).toBeCloseTo(20, 1);
		expect(symbolSettled.frame.slots[0].width).toBeCloseTo(10, 1);
	});

	it('animates arriving tokens with presence, rise and blur, then drops removed tokens at settle', () => {
		const model = tuned({ scramble: '' });
		model.sync('1', true, 0);
		model.sync('10', true, 0);
		const arrivalStart = model.frame(0, METRICS, 0, 'start');
		const arrival = arrivalStart.slots.find((slot) => slot.content.type === 'reel');
		const arrivingSlot = model.slots.find((slot) => slot.keyId === 'I:0:1')!;
		expect(arrivingSlot.presence.value).toBe(0);
		expect(arrivalStart.slots[0].x).toBe(0);
		expect(arrivalStart.slots[0].width).toBe(0);
		expect(arrivalStart.slots[0].opacity).toBe(0);
		expect(arrivalStart.slots[0].rise).toBeCloseTo(0.24, 6);
		expect(arrivalStart.slots[0].blur).toBeCloseTo(20 * 0.09, 6);
		expect(arrivalStart.slots[0].smear).toBe(0);
		expect(model.slots[0].presence.value).toBe(0);
		expect(arrival).toBeDefined();
		model.frame(0.04, METRICS, 0, 'start');
		const arrivalMid = model.frame(0.04, METRICS, 0, 'start');
		expect(arrivalMid.slots[0].opacity).toBeGreaterThan(0);
		expect(arrivalMid.slots[0].opacity).toBeLessThan(1);
		expect(arrivalMid.slots[0].width).toBeGreaterThan(0);
		expect(arrivalMid.slots[0].rise).toBeLessThan(0.24);
		expect(arrivalMid.slots[0].blur).toBeLessThan(20 * 0.09);

		const removalStart = tuned({ scramble: '' });
		removalStart.sync('123', true, 0);
		removalStart.sync('12', true, 0);
		const removalFrame = removalStart.frame(0, METRICS, 0, 'start');
		expect(removalFrame.slots).toHaveLength(3);
		const removingSlot = slotByKey(removalStart, 'I:0:2');
		expect(removingSlot.removing).toBe(true);
		expect(removingSlot.presence.target).toBe(0);
		expect(removingSlot.presence.value).toBe(1);
		expect(removalFrame.slots[0].content.type).toBe('reel');
		expect(removalFrame.slots[0].width).toBe(10);
		expect(removalFrame.slots[0].opacity).toBe(1);
		expect(removalFrame.slots[0].rise).toBeCloseTo(0, 10);
		expect(removalFrame.slots[0].blur).toBe(0);

		const settled = driveToSettle(removalStart, 0);
		expect(settled.frame.settled).toBe(true);
		expect(removalStart.slots).toHaveLength(2);
		expect(removalStart.slots.some((slot) => slot.removing)).toBe(false);
		const afterSettle = removalStart.frame(settled.at, METRICS, 0, 'start');
		expect(afterSettle.slots).toHaveLength(2);
		expect(afterSettle.settled).toBe(true);
	});

	it('tracks removal opacity, rise and blur mid-flight', () => {
		const model = tuned({ scramble: '' });
		model.sync('123', true, 0);
		model.sync('12', true, 0);
		const mid = model.frame(0.04, METRICS, 0, 'start');
		const removingSlot = slotByKey(model, 'I:0:2');
		expect(model.slots[0].keyId).toBe('I:0:2');
		const removingFrameSlot = mid.slots[0];
		const presence = removingSlot.presence.value;
		expect(presence).toBeGreaterThan(0);
		expect(presence).toBeLessThan(1);
		const shown = Math.max(0, presence - 0.45) / 0.55;
		expect(removingFrameSlot.opacity).toBeCloseTo(shown, 6);
		expect(removingFrameSlot.rise).toBeCloseTo(-(1 - presence) * 0.28, 6);
		expect(removingFrameSlot.blur).toBeCloseTo((1 - shown) * 20 * 0.09, 6);
		expect(removingFrameSlot.width).toBeCloseTo(10 * presence, 6);
	});

	it('applies the speed-to-smear envelope and disables blur when motionBlur is false', () => {
		const model = tuned({ scramble: '' });
		model.sync('0', true, 0);
		model.sync('5', true, 0);
		model.frame(0.03, METRICS, 0, 'start');
		const frame = model.frame(0.03, METRICS, 0, 'start');
		const slot = model.slots[0];
		const amount = Math.min(1, Math.max(0, (Math.abs(slot.reel.velocity) - 4) / 20));
		const expectedSmear = amount > 0.02 ? amount * METRICS.lineHeight * 0.12 : 0;
		expect(slot.reel.velocity).not.toBe(0);
		expect(frame.slots[0].smear).toBeCloseTo(expectedSmear, 6);
		if (expectedSmear > 0) expect(frame.slots[0].smear).toBeGreaterThan(0);

		const blurred = tuned({ scramble: '', blurAmount: 2 });
		blurred.sync('0', true, 0);
		blurred.sync('5', true, 0);
		blurred.frame(0.03, METRICS, 0, 'start');
		const blurredFrame = blurred.frame(0.03, METRICS, 0, 'start');
		const blurredAmount = Math.min(
			1,
			Math.max(0, (Math.abs(blurred.slots[0].reel.velocity) - 4) / 20)
		);
		if (blurredAmount > 0.02) {
			expect(blurredFrame.slots[0].smear).toBeCloseTo(
				blurredAmount * METRICS.lineHeight * 0.12 * 2,
				6
			);
		}

		const plain = tuned({ scramble: '', motionBlur: false });
		plain.sync('0', true, 0);
		plain.sync('5', true, 0);
		const plainFrame = plain.frame(0.03, METRICS, 0, 'start');
		expect(plainFrame.slots[0].smear).toBe(0);
		expect(plainFrame.slots[0].blur).toBe(0);
	});

	it('interpolates proportional glyph advances during symbol fades', () => {
		const metrics: RollingMetrics = {
			lineHeight: 20,
			advance: (glyph) => (glyph === 'W' ? 16 : 10)
		};
		const model = tuned({ scramble: '' });
		model.sync('W', true, 0);
		model.sync('X', true, 0);
		const start = model.frame(0, metrics, 0, 'start');
		expect(start.slots[0].width).toBe(16);
		const settled = driveToSettle(model, 0, metrics);
		expect(settled.frame.slots[0].width).toBeCloseTo(10, 1);
	});
});

describe('snap semantics, settle normalization and timing', () => {
	it('snaps the first render, disabled animation and mid-flight revocations', () => {
		const model = tuned({ scramble: '' });
		model.sync('123', true, 0);
		expect(model.isMoving).toBe(false);
		expect(model.frame(0, METRICS, 0, 'start').settled).toBe(true);

		model.sync('456', true, 0);
		expect(model.isMoving).toBe(true);
		model.frame(0.03, METRICS, 0, 'start');
		const ones = model.slots.find((slot) => slot.keyId === 'I:0:0')!;
		expect(ones.reel.velocity).not.toBe(0);
		model.sync('456', false, 0.03);
		expect(model.isMoving).toBe(false);
		expect(model.slots.every((slot) => slot.reel.velocity === 0 && slot.delay === 0)).toBe(true);
		expect(model.frame(0.03, METRICS, 0, 'start').settled).toBe(true);

		model.sync('456', true, 0.04);
		expect(model.isMoving).toBe(false);
		model.sync('789', true, 0.04);
		expect(model.isMoving).toBe(true);
		model.sync('789', true, 0.04);
		expect(model.isMoving).toBe(true);
		model.sync('789', false, 0.05);
		expect(model.isMoving).toBe(false);
		expect(model.shownText).toBe('789');
	});

	it('normalizes classic reels on settle, including wrapped negative targets', () => {
		const model = tuned({ scramble: '' });
		model.sync('0', true, 0);
		model.sync('19', true, 0);
		const ones = slotByKey(model, 'I:0:0');
		expect(ones.reel.target).toBe(-1);
		const settled = driveToSettle(model, 0);
		expect(settled.frame.settled).toBe(true);
		const restOnes = slotByKey(model, 'I:0:0');
		expect(restOnes.reel.value).toBe(9);
		expect(restOnes.reel.target).toBe(9);
		expect(restOnes.reel.velocity).toBe(0);
		expect(restOnes.from).toBe('9');
		expect(restOnes.to).toBe('9');
	});

	it('drops removed and normalized slots and stops moving at settle', () => {
		const model = tuned({ scramble: '' });
		model.sync('1000', true, 0);
		model.sync('100', true, 0);
		expect(slotByKey(model, 'I:0:3').removing).toBe(true);
		const settled = driveToSettle(model, 0);
		expect(settled.frame.settled).toBe(true);
		expect(model.isMoving).toBe(false);
		expect(model.slots).toHaveLength(3);
		expect(model.slots.some((slot) => slot.keyId === 'I:0:3')).toBe(false);
		for (const slot of model.slots) {
			expect(slot.delay).toBe(0);
			expect(slot.reel.settled).toBe(true);
			expect(slot.from).toBe(slot.to);
		}
	});

	it('settles a tuned six-digit hex roll within the 450ms sequence cap', () => {
		const model = tunedHex();
		model.sync('000000', true, 0);
		const start = 0.016;
		model.sync('123456', true, start);
		const settled = driveToSettle(model, start);
		const settleMs = (settled.at - start) * 1000;
		expect(settled.frame.settled).toBe(true);
		expect(settleMs).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
		expect(settleMs).toBeGreaterThan(150);

		const single = tunedHex();
		single.sync('000000', true, 0);
		single.sync('000001', true, start);
		const singleSettled = driveToSettle(single, start);
		expect((singleSettled.at - start) * 1000).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
	});

	it('settles a high-velocity in-flight hex retarget within the 450ms sequence cap', () => {
		const model = tunedHex();
		model.sync('000000', true, 0);
		model.sync('123456', true, 0.016);
		let at = 0.016;
		let peakSpeed = 0;
		let peakAt = at;
		for (let index = 0; index < 48; index += 1) {
			at += 1 / 240;
			model.frame(at, METRICS, 0, 'start');
			const speed = Math.max(...model.slots.map((slot) => Math.abs(slot.reel.velocity)));
			if (speed > peakSpeed) {
				peakSpeed = speed;
				peakAt = at;
			}
		}
		expect(peakSpeed).toBeGreaterThan(10);
		model.sync('ABCDEF', true, peakAt);
		const settled = driveToSettle(model, peakAt);
		const settleMs = (settled.at - peakAt) * 1000;
		expect(settled.frame.settled).toBe(true);
		expect(settleMs).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
	});

	it('keeps the normal tuned six-digit settle at about 317ms at 60fps', () => {
		const model = tunedHex();
		model.sync('000000', true, 0);
		const start = 0.016;
		model.sync('123456', true, start);
		const settled = driveToSettle(model, start, METRICS, { step: 1 / 60 });
		const settleMs = (settled.at - start) * 1000;
		expect(settled.frame.settled).toBe(true);
		expect(settleMs).toBeGreaterThan(300);
		expect(settleMs).toBeLessThan(330);
	});

	it('settles delayed 100ms and 200ms frame gaps within the 450ms wall-clock cap', () => {
		for (const step of [0.1, 0.2]) {
			const model = tunedHex();
			model.sync('000000', true, 0);
			const start = 0.016;
			model.sync('123456', true, start);
			const settled = driveToSettle(model, start, METRICS, { step });
			const settleMs = (settled.at - start) * 1000;
			const label = `${step * 1000}ms frame gaps`;
			expect(settled.frame.settled, label).toBe(true);
			expect(settleMs, label).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
		}
	});

	it('settles in one bounded catch-up frame after a long hidden-tab gap', () => {
		const model = tunedHex();
		model.sync('000000', true, 0);
		model.sync('123456', true, 0.016);
		const resumed = model.frame(60.016, METRICS, 0, 'start');
		expect(resumed.settled).toBe(true);
		expect(model.isMoving).toBe(false);
		for (const slot of model.slots) {
			expect(slot.delay).toBe(0);
			expect(slot.reel.settled).toBe(true);
		}
	});

	it('uses the tuned rolling config under the shared motion cap', () => {
		expect(ROLLING_NUMBER_MOTION.duration).toBeGreaterThan(0);
		expect(ROLLING_NUMBER_MOTION.duration).toBeLessThan(0.45);
		expect(ROLLING_NUMBER_MOTION.bounce).toBeGreaterThanOrEqual(0);
		expect(ROLLING_NUMBER_MOTION.bounce).toBeLessThanOrEqual(0.9);
		expect(ROLLING_NUMBER_MOTION.stagger).toBeGreaterThan(0);
		expect(ROLLING_NUMBER_MOTION.speed).toBeGreaterThanOrEqual(0.05);
		expect(ROLLING_HEX_SCRAMBLE).toBe('0123456789ABCDEF');
		expect(MOTION_SEQUENCE_CAP_MS).toBe(450);
	});
});
