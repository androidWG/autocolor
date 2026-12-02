/*
 * Runtime Auto generator.
 *
 * Pipeline: normalise the incoming slots and describe the locks -> sample a
 * recipe (how many hue families, neutrals and tones) -> instantiate Oklch
 * starting colours for the free slots -> repair them with simulated annealing
 * against the prior plus a CIEDE2000 separation term -> return bare lowercase
 * hex with the locked slots preserved exactly.
 *
 * The cassette is never touched here: everything comes from the committed
 * statistical prior (`src/lib/prior.json`).
 */

import type { AutoOptions, AutoTuning, Prior, RecipePlan } from './types';
import type { Oklch, Random } from '../color';
import { hexToOklch, normaliseHex } from '../color';
import { hueFamilies } from '../palette';
import { clamp, gaussian, mulberry32, normal, wrapHue } from '../stats';
import { DEFAULT_AUTO_TUNING } from './tuning';
import { validateAndLoad, validatePrior } from './prior';
import { sampleRecipeWithPrior, overlayLocksOnPlan, type LockInfo } from './sample';
import { repair } from './anneal';
import { slotPlans, sampleChroma } from './energy';

export { prior, validatePrior, validateAndLoad } from './prior';
export { DEFAULT_PALETTE } from './defaults';
export type { Prior, AutoOptions } from './types';

/** Describe the caller's locks in the terms the sampler and repair pass use. */
export function lockInfoOf(normalised: readonly (string | null)[]): LockInfo {
	const slots: (Oklch | null)[] = normalised.map((hex) => (hex ? hexToOklch(hex) : null));
	const locked = normalised.filter((hex): hex is string => hex !== null);
	const chromatic = normalised
		.map((hex, index) => ({ hex, index }))
		.filter((entry): entry is { hex: string; index: number } => entry.hex !== null)
		.map((entry) => entry.hex)
		.filter((hex) => hexToOklch(hex).c >= 0.04);

	const hueClusters = hueFamilies(chromatic).map((family) => family.center);
	const lightness = locked.map((hex) => hexToOklch(hex).l);
	return { slots, hueClusters, lightness };
}

/** Instantiate a starting Oklch for every free slot from the plan. */
function instantiate(
	plan: RecipePlan,
	lockedFlags: readonly boolean[],
	p: Prior,
	random: Random
): (Oklch | null)[] {
	const plans = slotPlans(plan, lockedFlags, p);
	const familyHue = dominantHue(plan);
	return plans.map((slotPlan, slot) => {
		if (lockedFlags[slot]) return null;
		const targetL = slotPlan.targetL;
		if (slotPlan.neutral) {
			// Neutrals carry the corpus's faint tint rather than being pure grey:
			// sample their chroma from the tint distribution and pull their hue
			// toward the palette's own families.
			const tint = p.hue.neutralTint;
			const c = clamp(Math.abs(normal(tint.mean, tint.sd, random)), 0, 0.038);
			return {
				l: clamp(targetL + gaussian(random) * 0.02, 0, 1),
				c,
				h: wrapHue(familyHue + normal(0, Math.max(8, tint.gap), random))
			};
		}
		const family = plan.families[slotPlan.family];
		const center = family ? family.center : random() * 360;
		const hue = family ? slotPlan.targetHue : center;
		return {
			l: clamp(targetL + gaussian(random) * 0.02, 0, 1),
			c: sampleChroma(p, targetL, hue, random),
			h: wrapHue(hue + gaussian(random) * (slotPlan.hueTolerance / 3))
		};
	});
}

/** Circular mean hue of the plan's families; a neutral tint anchor. */
function dominantHue(plan: RecipePlan): number {
	if (plan.families.length === 0) return 0;
	let x = 0;
	let y = 0;
	for (const family of plan.families) {
		const rad = (family.center * Math.PI) / 180;
		x += Math.cos(rad);
		y += Math.sin(rad);
	}
	const angle = (Math.atan2(y, x) * 180) / Math.PI;
	return angle < 0 ? angle + 360 : angle;
}

/** Merge a full tuning from the bundled defaults and any per-call override. */
function resolveTuning(options: AutoOptions): AutoTuning {
	return { ...DEFAULT_AUTO_TUNING, ...options.tuning };
}

/**
 * Generate a palette from the statistical prior.
 *
 * - `slots` may hold hex strings (with or without `#`), `null` or `undefined`
 *   for free slots. The input is never mutated.
 * - Locked slots are normalised and preserved exactly; free slots are filled.
 * - No colour is ever returned twice.
 */
export function generateFromPrior(
	slots: readonly (string | null | undefined)[],
	options?: AutoOptions
): (string | null)[] {
	const opts = options ?? {};
	const size = slots.length;
	if (size === 0) return [];

	const random: Random = opts.random ?? mulberry32(Date.now() >>> 0);
	const tuning = resolveTuning(opts);
	const p: Prior = opts.prior ?? validateAndLoad();
	if (opts.prior) validatePrior(p);

	const normalised: (string | null)[] = slots.map((slot) =>
		slot === null || slot === undefined || slot === '' ? null : normaliseHex(slot)
	);

	// Nothing to do when every slot is already locked.
	if (normalised.every((hex) => hex !== null)) return normalised;

	const locked = lockInfoOf(normalised);
	const lockedFlags = normalised.map((hex) => hex !== null);
	const independent = (opts.lockMode ?? 'independent') === 'independent';

	const plan = sampleRecipeWithPrior(p, size, tuning, random, tuning.novelty, locked, !independent);
	const overlay = independent ? overlayLocksOnPlan(plan, locked.slots) : plan;
	const state = instantiate(overlay, lockedFlags, p, random);
	const filled = repair(overlay, state, tuning, p, random, normalised);

	// Final safety net: normalise, preserve locks, and break any residual
	// duplicate by walking the offending value forward.
	const out: (string | null)[] = new Array<string | null>(size).fill(null);
	const used = new Set<string>();
	for (let i = 0; i < size; i += 1) {
		if (lockedFlags[i]) {
			const hex = normalised[i] as string;
			out[i] = hex;
			used.add(hex);
		}
	}
	for (let i = 0; i < size; i += 1) {
		if (lockedFlags[i]) continue;
		const colour = filled[i];
		let hex = colour ? normaliseHex(colour) : fallbackHex(out, used, random);
		if (used.has(hex)) hex = uniqueWobble(hex, used);
		used.add(hex);
		out[i] = hex;
	}
	return out;
}

/** A deterministic-ish replacement hex when repair handed back nothing. */
function fallbackHex(
	out: readonly (string | null)[],
	used: ReadonlySet<string>,
	random: Random
): string {
	for (let attempt = 0; attempt < 64; attempt += 1) {
		const value = Math.floor(random() * 0xffffff);
		const hex = value.toString(16).padStart(6, '0');
		if (!used.has(hex)) return hex;
	}
	for (let value = 0; value < 0xffffff; value += 1) {
		const hex = value.toString(16).padStart(6, '0');
		if (!used.has(hex)) return hex;
	}
	void out;
	return '000000';
}

/** Walk a hex value forward until it is not already used. */
function uniqueWobble(hex: string, used: ReadonlySet<string>): string {
	let value = parseInt(hex, 16);
	for (let attempt = 0; attempt < 0xffff; attempt += 1) {
		value = (value + 1) & 0xffffff;
		const candidate = value.toString(16).padStart(6, '0');
		if (!used.has(candidate)) return candidate;
	}
	return hex;
}
