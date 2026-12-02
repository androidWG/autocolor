/*
 * Energy function for the annealing repair pass.
 *
 * The energy is a weighted sum of four terms, each averaged so palettes of
 * different sizes are comparable:
 *
 *   hue   how far each chromatic colour sits from its family centre, in units of
 *         the family half-width (squared, so it hugs the centre but tolerates
 *         the occasional shade);
 *   tone  how far each colour's Oklch lightness and chroma sit from the prior's
 *         band for that slot (chroma target derived from the log-chroma mean; 0
 *         for neutrals);
 *   pair  negative log-PMI of the hue bins the colours occupy, which nudges the
 *         palette toward hue combinations the training rows actually used;
 *   sep   a CIEDE2000 separation term: heavy below `minSeparation`, a soft pull
 *         toward `targetSeparation`, light above `maxSeparation`. Both targets
 *         shrink as the palette grows, because packing many colours into a fixed
 *         gamut forces them together.
 *
 * Colour math stays in memory on Oklch/Oklab/Lab tuples. We deliberately do not
 * call `distance(hex, hex)`: that path writes into a module-level cache that
 * would grow without bound over thousands of annealing iterations.
 *
 * The state representation (`AutoState`) is index-aligned to `plan.ladder`:
 * entry `slot` is that slot's Oklch, or null when the slot is locked and must
 * not move. Locked colours are fixed constraints, never proposals.
 */

import type { AutoTuning, Prior, RecipePlan } from './types';
import { HUE_BINS, HUE_BIN_WIDTH } from './types';
import type { Lab, Oklch } from '../color';
import { deltaE2000, oklabToRgb, oklchToOklab, rgbToLab } from '../color';
import { clamp, hueDelta } from '../stats';

/** Index-aligned Oklch per slot; null marks a locked (immovable) slot. */
export type AutoState = (Oklch | null)[];

/** Stable per-slot interpretation of a plan: which family, which tone target. */
export interface SlotPlan {
	/** Family index for the slot, or -1 for a neutral. */
	family: number;
	neutral: boolean;
	targetL: number;
	/**
	 * Hue this slot should aim for. A family's members are spread across its arc
	 * instead of all pulling to the centre, which is what keeps two shades of one
	 * hue from collapsing into a near-duplicate.
	 */
	targetHue: number;
	/**
	 * Allowed hue deviation from `targetHue`, in degrees. Derived from the
	 * spacing between family siblings so members stay distinguishable.
	 */
	hueTolerance: number;
}

/**
 * Interpret a plan against the set of locked slots. This mirrors the assignment
 * rule in `sample.ts` (neutrals take the extreme lightness ranks, then the
 * chromatic slots are dealt out to families) so the energy agrees with the plan.
 *
 * When `p` is supplied, chromatic families are dealt out in order of the hue
 * lightness rank the corpus gives them, so a green family claims the light ranks
 * and a deep blue or violet claims the dark ones.
 */
export function slotPlans(
	plan: RecipePlan,
	lockedFlags: readonly boolean[],
	p?: Prior
): SlotPlan[] {
	const free: number[] = [];
	for (let i = 0; i < plan.size; i += 1) if (!lockedFlags[i]) free.push(i);
	free.sort((a, b) => plan.ladder[a] - plan.ladder[b] || a - b);

	const neutral = new Set<number>();
	// Mirror the corpus's preference for light neutrals, so the odd neutral is not
	// always dumped at the dark end.
	const lightShare = p?.tone.neutralLight ?? 0.5;
	const darkCount = Math.round(plan.neutrals * (1 - lightShare));
	const lightCount = plan.neutrals - darkCount;
	for (let d = 0; d < darkCount && d < free.length; d += 1) neutral.add(free[d]);
	for (let q = 0; q < lightCount && q < free.length; q += 1) neutral.add(free[free.length - 1 - q]);

	const chromatic = free.filter((slot) => !neutral.has(slot));
	const familyOf = new Map<number, number>();

	if (p) {
		// Order families by the lightness rank their hue takes in the corpus;
		// the chromatic slots are already sorted darkest-first.
		const ranked = plan.families
			.map((family, index) => ({ index, rank: hueLightnessRank(p, family.center) }))
			.sort((a, b) => a.rank - b.rank);
		let order = 0;
		for (const { index } of ranked) {
			const family = plan.families[index];
			for (let c = 0; c < family.count && order < chromatic.length; c += 1) {
				familyOf.set(chromatic[order], index);
				order += 1;
			}
		}
	} else {
		let cp = 0;
		plan.families.forEach((family, fi) => {
			for (let c = 0; c < family.count && cp < chromatic.length; c += 1) {
				familyOf.set(chromatic[cp], fi);
				cp += 1;
			}
		});
	}
	let cp = 0;
	while (cp < chromatic.length) {
		if (!familyOf.has(chromatic[cp])) {
			familyOf.set(chromatic[cp], plan.families.length ? 0 : -1);
		}
		cp += 1;
	}

	// Spread each family's members across its arc. `chromatic` is ladder-sorted,
	// so a family's slots come out in ascending lightness order; assign hue
	// offsets in that same order and the siblings end up distinct on both axes.
	const members = new Map<number, number[]>();
	for (const slot of chromatic) {
		const family = familyOf.get(slot) ?? -1;
		if (family < 0) continue;
		const list = members.get(family);
		if (list) list.push(slot);
		else members.set(family, [slot]);
	}
	const hueTarget = new Map<number, { targetHue: number; hueTolerance: number }>();
	for (const [family, slots] of members) {
		const descriptor = plan.families[family];
		const center = descriptor?.center ?? 0;
		const spread = Math.max(0, plan.siblingSpread);
		const n = slots.length;
		for (let k = 0; k < n; k += 1) {
			if (n === 1) {
				hueTarget.set(slots[k], {
					targetHue: center,
					hueTolerance: Math.max(9, Math.max(descriptor?.width ?? 0, 1))
				});
				continue;
			}
			const offset = (k / (n - 1) - 0.5) * spread;
			const spacing = spread / (n - 1);
			hueTarget.set(slots[k], {
				targetHue: (((center + offset) % 360) + 360) % 360,
				hueTolerance: Math.max(5, spacing * 0.6)
			});
		}
	}

	return plan.ladder.map((targetL, slot) => {
		const family = familyOf.get(slot) ?? -1;
		const hue = hueTarget.get(slot);
		const center = family >= 0 ? (plan.families[family]?.center ?? 0) : 0;
		return {
			targetL,
			neutral: family < 0,
			family,
			targetHue: hue?.targetHue ?? center,
			hueTolerance: hue?.hueTolerance ?? 30
		};
	});
}

/** Corpus lightness rank for a hue, 0 = darkest .. 1 = lightest. */
export function hueLightnessRank(p: Prior, hue: number): number {
	const entry = p.hueL[hueBinOf(hue)];
	return entry ? entry.rank : 0.5;
}

/** The prior's chroma band that contains lightness `l`. */
function bandForL(p: Prior, l: number) {
	const bands = p.tone.chromaByL;
	for (const band of bands) {
		if (l >= band.lo && l < band.hi) return band;
	}
	return bands[bands.length - 1];
}

/** Prior mean Oklch chroma for one (lightness, neutral) role; 0 for neutrals. */
export function targetChroma(p: Prior, l: number, neutral: boolean, hue?: number): number {
	if (neutral) return 0;
	const cell = hue === undefined ? undefined : chromaCellFor(p, l, hue);
	if (cell) return Math.exp(cell.meanLog);
	return Math.exp(bandForL(p, l).meanLog);
}

/**
 * Hue-aware chroma cell for a lightness and hue. Falls back to the plain
 * lightness band when the prior predates the hue x lightness table.
 */
function chromaCellFor(p: Prior, l: number, hue: number) {
	const bands = p.tone.chromaByL;
	const cells = p.tone.chromaByHueL;
	if (!cells || cells.length !== bands.length * HUE_BINS) return undefined;
	let band = bands.length - 1;
	for (let i = 0; i < bands.length; i += 1) {
		if (l >= bands[i].lo && l < bands[i].hi) {
			band = i;
			break;
		}
	}
	return cells[hueBinOf(hue) * bands.length + band];
}

/**
 * Sample a starting chroma for a chromatic slot from the prior's log-normal
 * chroma distribution at this lightness. Using the fitted spread (not just the
 * mean) preserves the corpus's accent range: the brightest chromatic colours
 * are noticeably more saturated than the average.
 *
 * The floor keeps the slot genuinely chromatic: a draw from the tail must not
 * quietly turn a planned hue family into a grey, which would erode the palette's
 * structure as the annealing pass runs.
 */
export function sampleChroma(p: Prior, l: number, hue: number, random: () => number): number {
	const cell = chromaCellFor(p, l, hue);
	const band = cell ?? bandForL(p, l);
	const logC = band.meanLog + Math.max(0.08, band.sdLog) * normal01(random);
	return clamp(Math.exp(logC), 0.055, 0.4);
}

/** Standard normal draw from a plain uniform source. */
function normal01(random: () => number): number {
	const u = Math.max(1e-9, random());
	const v = random();
	return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** CIEDE2000 separation targets for a palette of `size` colours. */
export function separationTargets(
	size: number,
	tuning: AutoTuning
): { target: number; min: number; max: number } {
	const target =
		size <= 5 ? tuning.targetSeparation : Math.max(14, tuning.targetSeparation - 2.2 * (size - 5));
	const min = size <= 8 ? tuning.minSeparation : 4;
	return { target, min, max: tuning.maxSeparation };
}

/**
 * Non-negative penalty shaped by the three separation thresholds. Zero in the
 * comfortable band, steep below the floor, a gentler quadratic pull while under
 * target, and a light nudge above the ceiling.
 */
export function separationPenalty(
	dE: number,
	targets: { target: number; min: number; max: number }
): number {
	if (dE < targets.min) return ((targets.min - dE) / targets.min) ** 2 * 4;
	if (dE < targets.target) return ((targets.target - dE) / targets.target) ** 2;
	if (dE > targets.max) return ((dE - targets.max) / targets.max) ** 2 * 0.1;
	return 0;
}

interface Point {
	lab: Lab;
	bin: number;
}

/** Hue bin index 0..HUE_BINS-1 for a hue in degrees. */
function hueBinOf(hue: number): number {
	const wrapped = ((hue % 360) + 360) % 360;
	const index = Math.floor(wrapped / HUE_BIN_WIDTH);
	return index >= HUE_BINS ? HUE_BINS - 1 : index;
}

/** Convert one Oklch colour to a CIELAB point plus its co-occurrence bin. */
function pointOf(colour: Oklch, p: Prior): Point {
	const lab = rgbToLab(oklabToRgb(oklchToOklab(colour)));
	const hue = ((colour.h % 360) + 360) % 360;
	const neutral = colour.c < p.hue.neutralChroma;
	const bin = neutral ? HUE_BINS : Math.min(HUE_BINS - 1, Math.floor(hue / HUE_BIN_WIDTH));
	return { lab, bin };
}

/** Decode one PMI entry from the flat 25x25 matrix. Missing entries read 0. */
export function decodePmi(p: Prior, a: number, b: number): number {
	const raw = p.pair.pmi[a * (HUE_BINS + 1) + b];
	return Number.isFinite(raw) ? raw / p.pair.pmiScale : 0;
}

/**
 * Energy of a state against a plan. Lower is better. Locked slots (null) are
 * skipped, not scored, so they act purely as fixed constraints.
 */
export function energyOf(
	state: readonly (Oklch | null)[],
	plan: RecipePlan,
	tuning: AutoTuning,
	p: Prior
): number {
	const size = state.length;
	if (size === 0) return 0;

	const lockedFlags = state.map((colour) => colour === null);
	const plans = slotPlans(plan, lockedFlags, p);
	const points: (Point | null)[] = state.map((colour) => (colour ? pointOf(colour, p) : null));
	const colours = state;

	/* hue */
	let hueSum = 0;
	let hueN = 0;
	for (let slot = 0; slot < size; slot += 1) {
		const colour = colours[slot];
		if (!colour || plans[slot].family < 0) continue;
		const scaled = hueDelta(colour.h, plans[slot].targetHue) / plans[slot].hueTolerance;
		hueSum += scaled * scaled;
		hueN += 1;
	}

	/* hue-conditioned lightness: does this hue sit where the corpus puts it? */
	let hueLSum = 0;
	let hueLN = 0;
	for (let slot = 0; slot < size; slot += 1) {
		const colour = colours[slot];
		if (!colour || plans[slot].family < 0) continue;
		const bin = hueBinOf(colour.h);
		const entry = p.hueL[bin];
		if (!entry) continue;
		const sd = Math.max(0.08, entry.sd);
		const diff = (colour.l - entry.mean) / sd;
		hueLSum += diff * diff;
		hueLN += 1;
	}

	/* tone: chroma only for slots the plan marked chromatic */
	let toneSum = 0;
	let toneN = 0;
	const neutralTargetC = Math.min(0.038, p.hue.neutralTint.mean);
	const neutralCeiling = p.hue.neutralChroma;
	for (let slot = 0; slot < size; slot += 1) {
		const colour = colours[slot];
		if (!colour) continue;
		if (plans[slot].neutral) {
			// Keep neutrals neutral: hold their faint tint near the corpus value
			// so annealing cannot drift them over the chromatic threshold.
			toneSum +=
				Math.pow((colour.l - plans[slot].targetL) / 0.12, 2) +
				Math.pow((colour.c - neutralTargetC) / 0.02, 2) +
				Math.pow(Math.max(0, colour.c - neutralCeiling) / 0.01, 2);
			toneN += 1;
			continue;
		}
		// Target the chroma the corpus holds at this hue and lightness, not a
		// lightness-only average: warm hues have far more headroom in sRGB than
		// cool ones, so one target makes reds pale and blues electric.
		const targetC = targetChroma(p, colour.l, false, colour.h);
		toneSum +=
			Math.pow((colour.l - plans[slot].targetL) / 0.12, 2) +
			Math.pow((colour.c - targetC) / 0.08, 2) +
			// A chromatic slot that fades below the neutral threshold has silently
			// left its hue family, which erodes the palette's structure.
			Math.pow(Math.max(0, neutralCeiling - colour.c) / 0.01, 2);
		toneN += 1;
	}

	/* pair co-occurrence, only meaningful when the plan has hue families */
	let pairSum = 0;
	let pairN = 0;
	if (plan.families.length) {
		for (let i = 0; i < size; i += 1) {
			const pointI = points[i];
			if (!pointI) continue;
			for (let j = i + 1; j < size; j += 1) {
				const pointJ = points[j];
				if (!pointJ) continue;
				pairSum += -decodePmi(p, pointI.bin, pointJ.bin);
				pairN += 1;
			}
		}
	}

	/* separation */
	// Score each colour by its *nearest* sibling rather than averaging over every
	// pair. Averaging dilutes one clashing pair by the nine comfortable ones
	// around it, so a palette can carry a near-duplicate and barely notice.
	const targets = separationTargets(size, tuning);
	const nearest = new Array<number>(size).fill(Infinity);
	for (let i = 0; i < size; i += 1) {
		const pointI = points[i];
		if (!pointI) continue;
		for (let j = i + 1; j < size; j += 1) {
			const pointJ = points[j];
			if (!pointJ) continue;
			const dE = deltaE2000(pointI.lab, pointJ.lab);
			if (dE < nearest[i]) nearest[i] = dE;
			if (dE < nearest[j]) nearest[j] = dE;
		}
	}
	let sepSum = 0;
	let sepN = 0;
	for (let i = 0; i < size; i += 1) {
		if (!points[i] || !Number.isFinite(nearest[i])) continue;
		sepSum += separationPenalty(nearest[i], targets);
		sepN += 1;
	}

	const energy =
		tuning.wHue * (hueN ? hueSum / hueN : 0) +
		tuning.wHueL * (hueLN ? hueLSum / hueLN : 0) +
		tuning.wTone * (toneN ? toneSum / toneN : 0) +
		tuning.wPair * (pairN ? pairSum / pairN : 0) +
		tuning.wSep * (sepN ? sepSum / sepN : 0);
	return Number.isFinite(energy) ? energy : Number.MAX_VALUE;
}
