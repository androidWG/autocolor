/**
 * Pure rolling-number model: keyed tokens, spring reels, stagger and scramble faces.
 * No DOM, Svelte, performance, rAF or matchMedia; only deterministic math and Intl formatting.
 */

export type RollingAlign = 'start' | 'center' | 'end';

export type RollingTokenKind = 'P' | 'I' | 'G' | 'D' | 'F' | 'S';

export interface RollingToken {
	keyId: string;
	kind: RollingTokenKind;
	run: number;
	n: number;
	glyph: string;
}

export interface ParsedRollingText {
	tokens: RollingToken[];
	magnitudes: number[];
}

export interface ParseRollingOptions {
	scramble?: string;
	locale?: string;
}

export interface RollingMetrics {
	lineHeight: number;
	advance(glyph: string): number;
}

export interface RollingModelOptions {
	duration: number;
	bounce: number;
	stagger: number;
	speed: number;
	motionBlur: boolean;
	blurAmount: number;
	preservesTypedPrefix: boolean;
	locale?: string;
	scramble: string;
}

export interface RollingSpringView {
	readonly value: number;
	readonly target: number;
	readonly velocity: number;
	readonly settled: boolean;
}

export interface RollingSlotView {
	readonly keyId: string;
	readonly kind: RollingTokenKind;
	readonly run: number;
	readonly n: number;
	readonly isReel: boolean;
	readonly removing: boolean;
	readonly delay: number;
	readonly reel: RollingSpringView;
	readonly fade: RollingSpringView;
	readonly presence: RollingSpringView;
	readonly from: string | null;
	readonly to: string | null;
	readonly faces: ReadonlyMap<number, string>;
	readonly seed: number;
	readonly generation: number;
}

export interface RollingReelFaceSource {
	readonly faces: ReadonlyMap<number, string>;
	readonly seed: number;
}

export type RollingFrameContent =
	| { type: 'reel'; position: number; slot: RollingReelFaceSource }
	| { type: 'symbol'; from: string | null; to: string | null; progress: number };

export interface RollingFrameSlot {
	x: number;
	width: number;
	opacity: number;
	rise: number;
	blur: number;
	smear: number;
	content: RollingFrameContent;
}

export interface RollingFrame {
	slots: RollingFrameSlot[];
	width: number;
	settled: boolean;
}

export const ROLLING_STEP_HZ = 240;
/**
 * Cap simulated time per frame at one second so slow or dropped frames track
 * wall time, while a hidden-tab resume catches up in one bounded frame and
 * settles the tuned app roll immediately instead of replaying it.
 */
export const ROLLING_MAX_FRAME_SECONDS = 1;
export const ROLLING_STAGGER_CAP_RATIO = 0.3;
export const ROLLING_FADE_STIFFNESS = 1.6;
export const ROLLING_REST_POSITION = 0.005;
export const ROLLING_REST_VELOCITY = 0.02;
export const SCRAMBLE_MIN_FACES = 5;
export const SCRAMBLE_MAX_FACES = 8;
export const SCRAMBLE_SEED_STEP = 7919;
export const ROLLING_HASH_MULTIPLIER_A = 374761393;
export const ROLLING_HASH_MULTIPLIER_B = 668265263;
export const ROLLING_HASH_MIX = 1274126177;
export const ROLLING_HASH_SEED_MULTIPLIER = 131;
export const ROLLING_HASH_SEED = 977;

const SCRAMBLE_FACE_RANGE = SCRAMBLE_MAX_FACES - SCRAMBLE_MIN_FACES + 1;
const GROUPING_EXTRA = ['\u00a0', '\u202f', "'", '\u2019', ','];
const DEFAULT_OPTIONS: RollingModelOptions = {
	duration: 0.45,
	bounce: 0.1,
	stagger: 0.035,
	speed: 1,
	motionBlur: true,
	blurAmount: 1,
	preservesTypedPrefix: false,
	locale: undefined,
	scramble: ''
};

type SortTuple = readonly [number, number, number, number];

interface RollingKey {
	id: string;
	kind: RollingTokenKind;
	run: number;
	n: number;
	sort: SortTuple;
}

const KEY_SORT: Record<RollingTokenKind, (run: number, n: number) => SortTuple> = {
	P: (run, n) => [run, 0, n, 0],
	I: (run, n) => [run, 1, -n, 1],
	G: (run, n) => [run, 1, -n, 2],
	D: (run) => [run, 2, 0, 0],
	F: (run, n) => [run, 3, n, 0],
	S: (_run, n) => [Number.MAX_SAFE_INTEGER, 0, n, 0]
};

function makeKey(kind: RollingTokenKind, run: number, n: number): RollingKey {
	return { id: `${kind}:${run}:${n}`, kind, run, n, sort: KEY_SORT[kind](run, n) };
}

function compareKeys(a: RollingKey, b: RollingKey): number {
	for (let index = 0; index < 4; index += 1) {
		if (a.sort[index] !== b.sort[index]) return a.sort[index] - b.sort[index];
	}
	return 0;
}

function runOf(key: RollingKey): number | null {
	return key.kind === 'I' || key.kind === 'G' || key.kind === 'D' || key.kind === 'F'
		? key.run
		: null;
}

function clamp(value: number, low: number, high: number): number {
	return Math.min(high, Math.max(low, value));
}

/** Swift-style rounding: halves round away from zero. */
function swiftRound(value: number): number {
	return Math.sign(value) * Math.round(Math.abs(value));
}

function wrapDigit(face: number): number {
	return ((face % 10) + 10) % 10;
}

function isAsciiDigit(glyph: string): boolean {
	return glyph.length === 1 && glyph >= '0' && glyph <= '9';
}

export function rollingHash(a: number, b: number): number {
	let h = (Math.imul(a, ROLLING_HASH_MULTIPLIER_A) + Math.imul(b, ROLLING_HASH_MULTIPLIER_B)) | 0;
	h = Math.imul(h ^ (h >>> 13), ROLLING_HASH_MIX);
	return (h ^ (h >>> 16)) >>> 0;
}

export function unwrapRollingFace(digit: number, value: number, up: boolean): number {
	const rounded = swiftRound(value);
	if (Math.abs(rounded - value) < 0.0001 && wrapDigit(rounded) === digit) return rounded;
	const base = Math.floor(value / 10) * 10;
	let above = base + digit;
	while (above < value - 0.0001) above += 10;
	if (above - value >= 10) above -= 10;
	const below = above - 10;
	const preferred = up ? above : below;
	const other = up ? below : above;
	if (Math.abs(preferred - value) <= 5) return preferred;
	return Math.abs(other - value) < Math.abs(preferred - value) ? other : preferred;
}

export function rollingStaggerDelay(duration: number, rank: number, stagger: number): number {
	return Math.min(duration * ROLLING_STAGGER_CAP_RATIO, rank * stagger);
}

interface SegmenterLike {
	segment(input: string): Iterable<{ segment: string }>;
}

type SegmenterConstructor = new (
	locale?: string,
	options?: { granularity: 'grapheme' }
) => SegmenterLike;

function glyphClusters(text: string): string[] {
	const ctor = (Intl as unknown as { Segmenter?: SegmenterConstructor }).Segmenter;
	if (typeof ctor === 'function') {
		const segmenter = new ctor(undefined, { granularity: 'grapheme' });
		return Array.from(segmenter.segment(text), (part) => part.segment);
	}
	return Array.from(text);
}

function separators(locale?: string): { decimal: string; group: string } {
	try {
		const parts = new Intl.NumberFormat(locale).formatToParts(1234567.5);
		return {
			decimal: parts.find((part) => part.type === 'decimal')?.value ?? '.',
			group: parts.find((part) => part.type === 'group')?.value ?? ','
		};
	} catch {
		return { decimal: '.', group: ',' };
	}
}

interface ParsedTokens {
	tokens: Array<[RollingKey, string]>;
	magnitudes: number[];
}

function parseTokens(
	text: string,
	sep: { decimal: string; group: string },
	isReel: (glyph: string) => boolean,
	numeric: boolean
): ParsedTokens {
	const chars = glyphClusters(text);
	const extraGroups = GROUPING_EXTRA;

	const isGrouping = (index: number): boolean => {
		const glyph = chars[index];
		if (glyph === sep.decimal) return false;
		if (!(glyph === sep.group || extraGroups.includes(glyph))) return false;
		if (index <= 0 || index + 1 >= chars.length) return false;
		return isReel(chars[index - 1]) && isReel(chars[index + 1]);
	};
	const isDecimal = (index: number): boolean => {
		const glyph = chars[index];
		if (!(glyph === sep.decimal || (glyph === '.' && sep.group !== '.'))) return false;
		if (index <= 0 || index + 1 >= chars.length) return false;
		return isReel(chars[index - 1]) && isReel(chars[index + 1]);
	};

	const tokens: Array<[RollingKey, string]> = [];
	const magnitudes: number[] = [];
	let index = 0;
	let run = 0;

	while (index < chars.length) {
		if (!isReel(chars[index])) {
			const start = index;
			while (index < chars.length && !isReel(chars[index])) index += 1;
			const hasMore = index < chars.length;
			for (let offset = 0; offset < index - start; offset += 1) {
				tokens.push([
					hasMore ? makeKey('P', run, offset) : makeKey('S', 0, offset),
					chars[start + offset]
				]);
			}
			continue;
		}

		const runStart = index;
		let decimalIndex = -1;
		while (index < chars.length) {
			if (isReel(chars[index])) {
				index += 1;
			} else if (numeric && decimalIndex < 0 && isGrouping(index)) {
				index += 1;
			} else if (numeric && decimalIndex < 0 && isDecimal(index)) {
				decimalIndex = index;
				index += 1;
			} else {
				break;
			}
		}
		const runEnd = index;
		const integerEnd = decimalIndex >= 0 ? decimalIndex : runEnd;

		let remaining = 0;
		for (let cursor = runStart; cursor < integerEnd; cursor += 1) {
			if (isReel(chars[cursor])) remaining += 1;
		}
		let clean = '';
		for (let cursor = runStart; cursor < integerEnd; cursor += 1) {
			const glyph = chars[cursor];
			if (isReel(glyph)) {
				remaining -= 1;
				tokens.push([makeKey('I', run, remaining), glyph]);
				clean += glyph;
			} else {
				tokens.push([makeKey('G', run, remaining), glyph]);
			}
		}
		if (decimalIndex >= 0) {
			tokens.push([makeKey('D', run, 0), chars[decimalIndex]]);
			clean += '.';
			for (let offset = 0; offset < runEnd - decimalIndex - 1; offset += 1) {
				const glyph = chars[decimalIndex + 1 + offset];
				tokens.push([makeKey('F', run, offset), glyph]);
				clean += glyph;
			}
		}
		let magnitude = numeric ? Number(clean) || 0 : 0;
		if (
			numeric &&
			runStart > 0 &&
			(chars[runStart - 1] === '-' || chars[runStart - 1] === '\u2212')
		) {
			magnitude = -magnitude;
		}
		magnitudes.push(magnitude);
		run += 1;
	}
	return { tokens, magnitudes };
}

export function parseRollingText(
	text: string,
	options: ParseRollingOptions = {}
): ParsedRollingText {
	const scramble = options.scramble ?? '';
	const scrambleGlyphs = Array.from(scramble);
	const scrambleSet = new Set(scrambleGlyphs);
	const isReel = scramble ? (glyph: string) => scrambleSet.has(glyph) : isAsciiDigit;
	const parsed = parseTokens(text, separators(options.locale), isReel, scramble.length === 0);
	return {
		tokens: parsed.tokens.map(([key, glyph]) => ({
			keyId: key.id,
			kind: key.kind,
			run: key.run,
			n: key.n,
			glyph
		})),
		magnitudes: parsed.magnitudes
	};
}

class RollingSpring {
	value: number;
	target: number;
	velocity: number;

	constructor(value: number, target: number = value, velocity = 0) {
		this.value = value;
		this.target = target;
		this.velocity = velocity;
	}

	get settled(): boolean {
		return (
			Math.abs(this.value - this.target) < ROLLING_REST_POSITION &&
			Math.abs(this.velocity) < ROLLING_REST_VELOCITY
		);
	}

	step(dt: number, stiffness: number, damping: number): void {
		this.velocity += (-stiffness * (this.value - this.target) - damping * this.velocity) * dt;
		this.value += this.velocity * dt;
	}
}

class RollingSlot implements RollingReelFaceSource {
	reel = new RollingSpring(0);
	from: string | null = null;
	to: string | null = null;
	fade = new RollingSpring(1);
	presence = new RollingSpring(1);
	delay = 0;
	removing = false;
	faces = new Map<number, string>();
	seed = 0;
	generation = 0;

	constructor(
		public key: RollingKey,
		public isReel: boolean
	) {}
}

function springView(spring: RollingSpring): RollingSpringView {
	return {
		value: spring.value,
		target: spring.target,
		velocity: spring.velocity,
		settled: spring.settled
	};
}

export class RollingModel {
	private slotList: RollingSlot[] = [];
	private lastStep: number | null = null;
	private stiffness = 0;
	private damping = 0;
	private options: RollingModelOptions = { ...DEFAULT_OPTIONS };
	private scrambleGlyphs: string[] = [];
	private scrambleSet = new Set<string>();

	shownText: string | null = null;
	isMoving = false;

	constructor(options: Partial<RollingModelOptions> = {}) {
		this.configure(options);
	}

	configure(options: Partial<RollingModelOptions>): void {
		const merged = { ...this.options, ...options };
		this.options = merged;
		const duration = Math.max(merged.duration, 0.05);
		this.stiffness = ((2 * Math.PI) / duration) ** 2;
		this.damping = (4 * Math.PI * (1 - clamp(merged.bounce, 0, 0.9))) / duration;
		this.scrambleGlyphs = Array.from(merged.scramble);
		this.scrambleSet = new Set(this.scrambleGlyphs);
	}

	get slots(): readonly RollingSlotView[] {
		return this.slotList.map((slot) => ({
			keyId: slot.key.id,
			kind: slot.key.kind,
			run: slot.key.run,
			n: slot.key.n,
			isReel: slot.isReel,
			removing: slot.removing,
			delay: slot.delay,
			reel: springView(slot.reel),
			fade: springView(slot.fade),
			presence: springView(slot.presence),
			from: slot.from,
			to: slot.to,
			faces: new Map(slot.faces),
			seed: slot.seed,
			generation: slot.generation
		}));
	}

	reset(): void {
		this.slotList = [];
		this.shownText = null;
		this.isMoving = false;
		this.lastStep = null;
	}

	private isReelChar = (glyph: string): boolean =>
		this.options.scramble ? this.scrambleSet.has(glyph) : isAsciiDigit(glyph);

	glyphAt(slot: RollingReelFaceSource, face: number): string {
		if (!this.options.scramble) return String(wrapDigit(face));
		const override = slot.faces.get(face);
		if (override !== undefined) return override;
		if (this.scrambleGlyphs.length === 0) return '';
		return this.scrambleGlyphs[rollingHash(slot.seed, face) % this.scrambleGlyphs.length];
	}

	private parse(text: string): ParsedTokens {
		return parseTokens(
			text,
			separators(this.options.locale),
			this.isReelChar,
			this.options.scramble.length === 0
		);
	}

	private reelAdvance(slot: RollingSlot, reel: number, metrics: RollingMetrics): number {
		const low = Math.floor(reel);
		const fraction = reel - low;
		const first = metrics.advance(this.glyphAt(slot, low));
		const second = metrics.advance(this.glyphAt(slot, low + 1));
		return first + (second - first) * fraction;
	}

	restWidth(text: string, metrics: RollingMetrics): number {
		const parsed = this.parse(text);
		let width = 0;
		for (const token of parsed.tokens) width += metrics.advance(token[1]);
		return Math.max(0, Math.ceil(width - 0.001));
	}

	private makeSlot(key: RollingKey, glyph: string, arriving: boolean): RollingSlot {
		const slot = new RollingSlot(key, this.isReelChar(glyph));
		if (slot.isReel) {
			if (this.options.scramble) {
				slot.seed = rollingHash(key.run * ROLLING_HASH_SEED_MULTIPLIER + key.n, ROLLING_HASH_SEED);
				slot.faces = new Map([[0, glyph]]);
			} else {
				slot.reel = new RollingSpring(Number(glyph));
			}
		}
		slot.to = glyph;
		if (arriving) {
			slot.fade = new RollingSpring(0, 1);
			slot.presence = new RollingSpring(0, 1);
		} else {
			slot.from = glyph;
		}
		return slot;
	}

	sync(text: string, animated: boolean, nowSeconds: number): void {
		if (text === this.shownText && !(!animated && this.isMoving)) return;
		this.retarget(text, nowSeconds, animated);
	}

	private retarget(text: string, at: number, animated: boolean): void {
		const parsed = this.parse(text);
		const previous = this.shownText;
		if (!animated || previous === null) {
			this.slotList = parsed.tokens.map(([key, glyph]) => this.makeSlot(key, glyph, false));
			this.isMoving = false;
			this.lastStep = null;
			this.shownText = text;
			return;
		}
		if (previous === text) return;

		const numeric = this.options.scramble.length === 0;
		const whole = (value: string): boolean => value.length > 0 && /^[0-9]+$/.test(value);
		if (
			this.options.preservesTypedPrefix &&
			numeric &&
			whole(previous) &&
			whole(text) &&
			previous.length !== text.length &&
			(text.startsWith(previous) || previous.startsWith(text))
		) {
			const shift = text.length - previous.length;
			for (const slot of this.slotList) {
				if (slot.key.kind === 'I') slot.key = makeKey('I', slot.key.run, slot.key.n + shift);
			}
		}

		const previousParsed = this.parse(previous);
		const existing = new Map<string, RollingSlot>();
		for (const slot of this.slotList) existing.set(slot.key.id, slot);
		const atRest = new Set<RollingSlot>();
		for (const slot of this.slotList) {
			if (
				!slot.removing &&
				slot.delay <= 0 &&
				slot.reel.settled &&
				slot.fade.settled &&
				slot.presence.settled
			) {
				atRest.add(slot);
			}
		}
		const next: RollingSlot[] = [];
		const staggerEligible = new Set<RollingSlot>();

		for (const [key, glyph] of parsed.tokens) {
			const runIndex = runOf(key);
			const previousMagnitude = runIndex !== null ? (previousParsed.magnitudes[runIndex] ?? 0) : 0;
			const nextMagnitude = runIndex !== null ? (parsed.magnitudes[runIndex] ?? 0) : 0;
			const goingUp = nextMagnitude >= previousMagnitude;
			const slot = existing.get(key.id);
			const reelChar = this.isReelChar(glyph);

			if (slot && slot.isReel === reelChar) {
				const previousGlyph = slot.to;
				let changed = false;
				slot.removing = false;
				slot.presence.target = 1;
				if (reelChar && numeric) {
					slot.reel.target = unwrapRollingFace(Number(glyph), slot.reel.value, goingUp);
					changed = previousGlyph !== glyph;
				} else if (reelChar && slot.to !== glyph) {
					const inFlight = !slot.reel.settled || slot.delay > 0;
					if (inFlight) {
						const from = slot.reel.target;
						slot.generation += 1;
						const travel =
							SCRAMBLE_MIN_FACES + (rollingHash(slot.seed, slot.generation) % SCRAMBLE_FACE_RANGE);
						const target = from - travel;
						slot.faces.set(target, glyph);
						slot.reel.target = target;
					} else {
						const from = Math.round(slot.reel.value);
						const currentGlyph = slot.to ?? glyph;
						slot.seed += SCRAMBLE_SEED_STEP;
						slot.generation += 1;
						slot.faces = new Map([[from, currentGlyph]]);
						const travel =
							SCRAMBLE_MIN_FACES + (rollingHash(slot.seed, slot.generation) % SCRAMBLE_FACE_RANGE);
						const target = from - travel;
						slot.faces.set(target, glyph);
						slot.reel.target = target;
					}
					changed = true;
				} else if (!reelChar && slot.to !== glyph) {
					slot.from = slot.fade.value > 0.5 ? slot.to : slot.from;
					slot.fade = new RollingSpring(0, 1);
					changed = true;
				}
				slot.to = glyph;
				next.push(slot);
				if (changed && atRest.has(slot)) staggerEligible.add(slot);
			} else {
				const arriving = this.makeSlot(key, glyph, true);
				next.push(arriving);
				staggerEligible.add(arriving);
			}
		}

		const nextIds = new Set(next.map((slot) => slot.key.id));
		for (const slot of this.slotList) {
			if (nextIds.has(slot.key.id)) continue;
			slot.removing = true;
			slot.presence.target = 0;
			next.push(slot);
		}
		next.sort((a, b) => compareKeys(a.key, b.key));

		const rankByRun = new Map<number, number>();
		for (let index = next.length - 1; index >= 0; index -= 1) {
			const slot = next[index];
			slot.delay = 0;
			if (slot.removing) continue;
			if (!staggerEligible.has(slot)) continue;
			const run = runOf(slot.key) ?? -1;
			const rank = rankByRun.get(run) ?? 0;
			rankByRun.set(run, rank + 1);
			slot.delay = rollingStaggerDelay(this.options.duration, rank, this.options.stagger);
		}

		this.slotList = next;
		this.isMoving = true;
		this.lastStep = at;
		this.shownText = text;
	}

	frame(
		atSeconds: number,
		metrics: RollingMetrics,
		canvasWidth: number,
		align: RollingAlign
	): RollingFrame {
		this.step(atSeconds);
		let x = 0;
		let settled = true;
		const out: RollingFrameSlot[] = [];

		for (const slot of this.slotList) {
			const presence = clamp(slot.presence.value, 0, 1);
			if (!(slot.delay <= 0 && slot.reel.settled && slot.fade.settled && slot.presence.settled)) {
				settled = false;
			}
			let full: number;
			let content: RollingFrameContent;
			if (slot.isReel) {
				full = this.reelAdvance(slot, slot.reel.value, metrics);
				content = { type: 'reel', position: slot.reel.value, slot };
			} else {
				const fromWidth = slot.from !== null ? metrics.advance(slot.from) : 0;
				const toWidth = slot.to !== null ? metrics.advance(slot.to) : 0;
				const progress = clamp(slot.fade.value, 0, 1);
				full = fromWidth + (toWidth - fromWidth) * progress;
				content = { type: 'symbol', from: slot.from, to: slot.to, progress };
			}
			const width = full * presence;
			const hold = slot.key.kind === 'G' ? 0.2 : 0.14;
			const shown = slot.removing
				? Math.max(0, presence - 0.45) / 0.55
				: Math.max(0, presence - hold) / (1 - hold);
			const rise = slot.removing ? -(1 - presence) * 0.28 : slot.isReel ? (1 - shown) * 0.24 : 0;
			const blur = this.options.motionBlur ? (1 - shown) * metrics.lineHeight * 0.09 : 0;
			let smear = 0;
			if (this.options.motionBlur && slot.isReel) {
				const amount = clamp((Math.abs(slot.reel.velocity) - 4) / 20, 0, 1);
				if (amount > 0.02) {
					smear = amount * metrics.lineHeight * 0.12 * this.options.blurAmount;
				}
			}
			out.push({ x, width, opacity: shown, rise, blur, smear, content });
			x += width;
		}

		const contentWidth = Math.max(x, canvasWidth, 1);
		const offset =
			align === 'end' ? contentWidth - x : align === 'center' ? (contentWidth - x) / 2 : 0;
		if (Math.abs(offset) > 0.001) {
			for (const slot of out) slot.x += offset;
		}

		if (settled) {
			this.slotList = this.slotList.filter((slot) => !slot.removing);
			for (const slot of this.slotList) {
				if (slot.isReel) {
					if (this.options.scramble) {
						const target = slot.reel.target;
						slot.reel = new RollingSpring(target);
						slot.faces = new Map([[target, slot.to ?? '']]);
					} else {
						const digit = wrapDigit(swiftRound(slot.reel.target));
						slot.reel = new RollingSpring(digit);
					}
				}
				slot.delay = 0;
				slot.from = slot.to;
			}
			this.isMoving = false;
		}

		return { slots: out, width: x, settled };
	}

	private step(atSeconds: number): void {
		const last = this.lastStep;
		if (!this.isMoving || last === null) {
			this.lastStep = atSeconds;
			return;
		}
		let elapsed =
			clamp(atSeconds - last, 0, ROLLING_MAX_FRAME_SECONDS) * Math.max(0.05, this.options.speed);
		this.lastStep = atSeconds;
		const dt = 1 / ROLLING_STEP_HZ;
		const fadeStiffness = this.stiffness * ROLLING_FADE_STIFFNESS;
		const fadeDamping = 2 * Math.sqrt(fadeStiffness);
		const presenceDamping = 2 * Math.sqrt(this.stiffness);
		while (elapsed > 0) {
			const step = Math.min(dt, elapsed);
			elapsed -= step;
			for (const slot of this.slotList) {
				if (slot.delay > 0) {
					slot.delay = Math.max(0, slot.delay - step);
					continue;
				}
				slot.reel.step(step, this.stiffness, this.damping);
				slot.fade.step(step, fadeStiffness, fadeDamping);
				slot.presence.step(step, this.stiffness, presenceDamping);
			}
		}
	}
}
