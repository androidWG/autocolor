/*
 * Simulated-annealing repair for a sampled recipe.
 *
 * `sampleRecipe` gives a coarse plan; this pass nudges the free colours until the
 * energy in `energy.ts` settles near a local minimum that also clears a hard
 * CIEDE2000 floor. Locked slots are fixed constraints: they never move, and no
 * proposal may come within 2 dE of a locked colour.
 *
 * The proposal jitters one free slot's Oklch lightness, chroma and hue; a
 * Metropolis rule accepts worse states early and freezes toward the end. For a
 * given seed the whole thing is deterministic.
 *
 * After annealing we map every Oklch back to hex (gamut-clamped), break any
 * duplicate by resampling the offender, then shuffle the free colours into the
 * free slots so the output order is not just a lightness ramp.
 */

import type { AutoTuning, Prior, RecipePlan } from './types';
import type { Oklch, Random } from '../../color/color';
import { deltaE2000, hexToLab, oklchToHex } from '../../color/color';
import type { Lab } from '../../color/color';
import { clamp, gaussian, hueDelta, wrapHue } from '../stats';
import { energyOf, slotPlans, targetChroma, type AutoState } from './energy';

/** Reject any proposal this close (dE) to a locked colour. */
const LOCK_CLEARANCE = 2;

/** Hard cap on proposals, regardless of tuning, so repair always terminates. */
const HARD_GUARD = 200_000;

/** Bounded attempts to break a duplicate hex by resampling. */
const DEDUPE_ATTEMPTS = 40;

function proposal(base: Oklch, tuning: AutoTuning, random: Random): Oklch {
	return {
		l: clamp(base.l + gaussian(random) * tuning.jitter.l, 0, 1),
		c: clamp(base.c + gaussian(random) * tuning.jitter.c, 0, 0.4),
		h: wrapHue(base.h + gaussian(random) * tuning.jitter.h)
	};
}

/** Nearest CIEDE2000 distance from one Oklch colour to any locked colour. */
function nearestLocked(colour: Oklch, lockedLab: readonly Lab[]): number {
	if (lockedLab.length === 0) return Infinity;
	const lab = hexToLab(oklchToHex(colour));
	let nearest = Infinity;
	for (const other of lockedLab) {
		const distance = deltaE2000(lab, other);
		if (distance < nearest) nearest = distance;
	}
	return nearest;
}

/**
 * Repair a palette. `palette` is index-aligned to `plan`: locked slots hold
 * their fixed Oklch (unchanged), free slots hold the starting Oklch to improve.
 * Returns bare lowercase hex, locked values preserved exactly.
 */
export function repair(
	plan: RecipePlan,
	palette: readonly (Oklch | null)[],
	tuning: AutoTuning,
	p: Prior,
	random: Random,
	lockedHex?: readonly (string | null)[]
): (string | null)[] {
	const size = palette.length;
	const lockedFlags = palette.map((colour) => colour === null);
	const freeSlots: number[] = [];
	for (let i = 0; i < size; i += 1) if (!lockedFlags[i]) freeSlots.push(i);

	const lockedLab = lockedHex
		? lockedHex.filter((hex): hex is string => hex !== null).map((hex) => hexToLab(hex))
		: [];

	// Locked Oklch come straight from the caller; free Oklch are our working set.
	const state: AutoState = palette.map((colour) => (colour ? { ...colour } : null));

	let current = energyOf(state, plan, tuning, p);
	let best = current;
	let bestState = state.map((colour) => (colour ? { ...colour } : null));

	const iterations = Math.round(
		clamp(size * tuning.iterationsPerColour, tuning.minIterations, tuning.maxIterations)
	);
	const schedule = tuning.temperature;
	const stagnantLimit = Math.max(1, tuning.stagnation);

	let stagnant = 0;
	for (let iter = 0; iter < iterations && iter < HARD_GUARD; iter += 1) {
		const fraction = iterations <= 1 ? 1 : iter / (iterations - 1);
		const temperature = schedule.start * Math.pow(schedule.end / schedule.start, fraction);
		const slot = freeSlots[Math.floor(random() * freeSlots.length)];
		const base = state[slot];
		if (!base) continue;

		const candidate = proposal(base, tuning, random);
		if (lockedLab.length && nearestLocked(candidate, lockedLab) < LOCK_CLEARANCE) continue;

		state[slot] = candidate;
		const next = energyOf(state, plan, tuning, p);
		const delta = next - current;
		const accept = delta <= 0 || random() < Math.exp(-delta / Math.max(temperature, 1e-6));

		if (accept) {
			current = next;
			if (next < best) {
				best = next;
				bestState = state.map((colour) => (colour ? { ...colour } : null));
				stagnant = 0;
			} else {
				stagnant += 1;
			}
		} else {
			state[slot] = base;
			stagnant += 1;
		}
		if (stagnant >= stagnantLimit) break;
	}

	/* ---------------- guarantee a minimum pairwise separation ---------------- */
	// The annealer minimises an averaged energy, so a single pathological pair
	// can survive. Two colours this close read as the same colour twice; nudge
	// the later one off its sibling rather than ship it.
	resolveNearDuplicates(bestState, plan, lockedFlags, p);

	/* ---------------- convert to hex, breaking duplicates ---------------- */
	const result: (string | null)[] = new Array<string | null>(size).fill(null);
	const used = new Set<string>();
	// Locked colours are fixed; seed the "used" set so a free colour never
	// collides with one of them.
	for (let i = 0; i < size; i += 1) {
		if (!lockedFlags[i]) continue;
		const locked = lockedHex?.[i] ?? null;
		result[i] = locked;
		if (locked) used.add(locked);
	}
	for (let i = 0; i < size; i += 1) {
		if (lockedFlags[i]) continue;
		const colour = bestState[i];
		if (!colour) continue;
		let hex = oklchToHex(colour);
		if (used.has(hex))
			hex = breakDuplicate(hex, colour, plan, i, lockedFlags, p, tuning, random, used);
		used.add(hex);
		result[i] = hex;
	}

	/* ---------------- shuffle free colours into free slots ---------------- */
	const freeColours: string[] = [];
	for (const slot of freeSlots) {
		const colour = result[slot];
		if (colour) freeColours.push(colour);
	}
	shuffle(freeColours, random);

	const out: (string | null)[] = new Array<string | null>(size).fill(null);
	for (let i = 0; i < size; i += 1) if (lockedFlags[i]) out[i] = result[i];
	let next = 0;
	for (let i = 0; i < size; i += 1) {
		if (lockedFlags[i]) continue;
		out[i] = freeColours[next] ?? freeColours[0] ?? null;
		next += 1;
	}
	return out;
}

/** Pick a nearby but unused hex for a colour that collided with an earlier one. */
function breakDuplicate(
	initial: string,
	colour: Oklch,
	plan: RecipePlan,
	slot: number,
	lockedFlags: readonly boolean[],
	p: Prior,
	tuning: AutoTuning,
	random: Random,
	used: ReadonlySet<string>
): string {
	const plans = slotPlans(plan, lockedFlags, p);
	const targetL = plans[slot]?.targetL ?? colour.l;
	const targetHue = plans[slot]?.targetHue ?? colour.h;
	const neutral = plans[slot]?.neutral ?? false;
	const targetC = targetChroma(p, targetL, neutral, colour.h);
	const spread = 0.03 + tuning.jitter.l;

	for (let attempt = 0; attempt < DEDUPE_ATTEMPTS; attempt += 1) {
		const jittered: Oklch = {
			l: clamp(targetL + gaussian(random) * spread, 0, 1),
			c: clamp(targetC + gaussian(random) * (tuning.jitter.c + 0.02), 0, 0.4),
			h: wrapHue(targetHue + gaussian(random) * 12)
		};
		const hex = oklchToHex(jittered);
		if (!used.has(hex)) return hex;
	}
	// Last resort: walk the hex value forward until it is unused.
	let value = parseInt(initial, 16);
	for (let attempt = 0; attempt < 4096; attempt += 1) {
		value = (value + 1) & 0xffffff;
		const hex = value.toString(16).padStart(6, '0');
		if (!used.has(hex)) return hex;
	}
	return initial;
}

/** Smallest CIEDE2000 gap two free colours may keep in the finished palette. */
const MIN_PAIR_DE = 3;

/**
 * Nudge apart any free pair that finished below `MIN_PAIR_DE`.
 *
 * The move is split between hue and lightness so it stays small: a hue step
 * away from the sibling plus a lightness step. The hue stays within the slot's
 * own family arc, so the repair never invents a colour the plan did not ask
 * for.
 */
function resolveNearDuplicates(
	state: AutoState,
	plan: RecipePlan,
	lockedFlags: readonly boolean[],
	p: Prior
): void {
	const size = state.length;
	const plans = slotPlans(plan, lockedFlags, p);
	for (let pass = 0; pass < 12; pass += 1) {
		let worstI = -1;
		let worstJ = -1;
		let worst = Infinity;
		for (let i = 0; i < size; i += 1) {
			const a = state[i];
			if (!a) continue;
			// Compare the colours that will actually ship: gamut mapping can pull
			// two distinct Oklch values onto near-identical hex near black/white.
			const labA = hexToLab(oklchToHex(a));
			for (let j = i + 1; j < size; j += 1) {
				const b = state[j];
				if (!b) continue;
				const dE = deltaE2000(labA, hexToLab(oklchToHex(b)));
				if (dE < worst) {
					worst = dE;
					worstI = i;
					worstJ = j;
				}
			}
		}
		if (worstI < 0 || worst >= MIN_PAIR_DE) return;

		const a = state[worstI];
		const b = state[worstJ];
		if (!a || !b) return;
		const slotPlan = plans[worstJ];

		// Push the sibling away from the colour it collided with, on both axes.
		const hueDirection = Math.sign(hueDelta(a.h, b.h)) || 1;
		const hueStep = Math.min(30, 5 + (MIN_PAIR_DE - worst) * 5);
		const cappedHue = slotPlan ? clampHueToPlan(b.h + hueDirection * hueStep, slotPlan) : b.h;
		b.h = wrapHue(cappedHue);

		// Near black or white the gamut collapses: a hue or chroma step barely
		// changes the colour, so separation has to come from lightness. There,
		// step back toward mid-lightness instead of further into the corner.
		const atLightEdge = b.l > 0.9;
		const atDarkEdge = b.l < 0.12;
		const lightDirection = atLightEdge ? -1 : atDarkEdge ? 1 : b.l >= a.l ? 1 : -1;
		const lightStep = Math.min(0.1, 0.02 + (MIN_PAIR_DE - worst) * 0.03);
		b.l = clamp(b.l + lightDirection * lightStep, 0.04, 0.96);

		// A near-grey has almost no hue to move; give it a little chroma back so
		// the hue step actually registers, without crossing the neutral line.
		if (b.c < 0.05) b.c = clamp(b.c + 0.008, 0.02, 0.05);
	}
}

/** Clamp a hue to the slot's family arc, allowing a little overshoot. */
function clampHueToPlan(
	hue: number,
	slotPlan: { targetHue: number; hueTolerance: number }
): number {
	const limit = Math.max(18, slotPlan.hueTolerance * 2);
	const delta = hueDelta(slotPlan.targetHue, hue);
	return (((slotPlan.targetHue + clamp(delta, -limit, limit)) % 360) + 360) % 360;
}

/** In-place Fisher-Yates using the supplied deterministic source. */ function shuffle(
	values: string[],
	random: Random
): void {
	for (let i = values.length - 1; i > 0; i -= 1) {
		const j = Math.floor(random() * (i + 1));
		[values[i], values[j]] = [values[j], values[i]];
	}
}
