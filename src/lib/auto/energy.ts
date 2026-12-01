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
import { hueDelta } from '../stats';

/** Index-aligned Oklch per slot; null marks a locked (immovable) slot. */
export type AutoState = (Oklch | null)[];

/** Stable per-slot interpretation of a plan: which family, which tone target. */
export interface SlotPlan {
	/** Family index for the slot, or -1 for a neutral. */
	family: number;
	neutral: boolean;
	targetL: number;
}

/**
 * Interpret a plan against the set of locked slots. This mirrors the assignment
 * rule in `sample.ts` (neutrals take the extreme lightness ranks, then the
 * chromatic slots are dealt out to families) so the energy agrees with the plan.
 */
export function slotPlans(plan: RecipePlan, lockedFlags: readonly boolean[]): SlotPlan[] {
	const free: number[] = [];
	for (let i = 0; i < plan.size; i += 1) if (!lockedFlags[i]) free.push(i);
	free.sort((a, b) => plan.ladder[a] - plan.ladder[b] || a - b);

	const neutral = new Set<number>();
	const darkCount = Math.ceil(plan.neutrals / 2);
	const lightCount = plan.neutrals - darkCount;
	for (let d = 0; d < darkCount && d < free.length; d += 1) neutral.add(free[d]);
	for (let q = 0; q < lightCount && q < free.length; q += 1) neutral.add(free[free.length - 1 - q]);

	const chromatic = free.filter((slot) => !neutral.has(slot));
	const familyOf = new Map<number, number>();
	let cp = 0;
	plan.families.forEach((family, fi) => {
		for (let c = 0; c < family.count && cp < chromatic.length; c += 1) {
			familyOf.set(chromatic[cp], fi);
			cp += 1;
		}
	});
	while (cp < chromatic.length) {
		familyOf.set(chromatic[cp], plan.families.length ? 0 : -1);
		cp += 1;
	}

	return plan.ladder.map((targetL, slot) => {
		const family = familyOf.get(slot) ?? -1;
		return { targetL, neutral: family < 0, family };
	});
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
export function targetChroma(p: Prior, l: number, neutral: boolean): number {
	if (neutral) return 0;
	return Math.exp(bandForL(p, l).meanLog);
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
	const plans = slotPlans(plan, lockedFlags);
	const points: (Point | null)[] = state.map((colour) => (colour ? pointOf(colour, p) : null));
	const colours = state;

	/* hue */
	let hueSum = 0;
	let hueN = 0;
	for (let slot = 0; slot < size; slot += 1) {
		const colour = colours[slot];
		if (!colour || plans[slot].family < 0) continue;
		const width = Math.max(plan.families[plans[slot].family].width, 1);
		const scaled = hueDelta(colour.h, plan.families[plans[slot].family].center) / width;
		hueSum += scaled * scaled;
		hueN += 1;
	}

	/* tone */
	let toneSum = 0;
	let toneN = 0;
	for (let slot = 0; slot < size; slot += 1) {
		const colour = colours[slot];
		if (!colour) continue;
		const targetC = targetChroma(p, plans[slot].targetL, plans[slot].neutral);
		toneSum +=
			Math.pow((colour.l - plans[slot].targetL) / 0.12, 2) +
			Math.pow((colour.c - targetC) / 0.08, 2);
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
	const targets = separationTargets(size, tuning);
	let sepSum = 0;
	let sepN = 0;
	for (let i = 0; i < size; i += 1) {
		const pointI = points[i];
		if (!pointI) continue;
		for (let j = i + 1; j < size; j += 1) {
			const pointJ = points[j];
			if (!pointJ) continue;
			sepSum += separationPenalty(deltaE2000(pointI.lab, pointJ.lab), targets);
			sepN += 1;
		}
	}

	const energy =
		tuning.wHue * (hueN ? hueSum / hueN : 0) +
		tuning.wTone * (toneN ? toneSum / toneN : 0) +
		tuning.wPair * (pairN ? pairSum / pairN : 0) +
		tuning.wSep * (sepN ? sepSum / sepN : 0);
	return Number.isFinite(energy) ? energy : Number.MAX_VALUE;
}
