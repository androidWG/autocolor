/*
 * Recipe sampler: turns the committed prior into a concrete plan for one
 * palette, before any colour is instantiated.
 *
 * A plan says how many hue families to use, where their centres and widths sit,
 * how many neutrals to place and at which lightness ranks, and the tonal ladder
 * every slot should aim for. `sampleRecipe` is pure (it only reads `random` and
 * the prior) and never mutates its inputs.
 *
 * Everything is conditioned on the caller's locks: chromatic locks pull family
 * centres toward their hues (clustered at 35 degrees), and locked lightnesses
 * become anchors in the tonal ladder.
 */

import type { AutoTuning, Prior, RecipePlan } from './types';
import { HUE_BINS, HUE_BIN_WIDTH, PRIOR_NEUTRAL_CHROMA } from './types';
import type { Oklch, Random } from '../../color/color';
import {
	clamp,
	dirichlet,
	hueDelta,
	hueDistance,
	normal,
	normalClamped,
	symmetricDirichlet,
	weightedIndex,
	wrapHue
} from '../stats';
import { prior as bundledPrior } from './prior';

/** The gap histograms are 24 bins over 0..180 degrees (7.5 degrees each). */
const GAP_BINS = 24;
const GAP_WIDTH = 180 / GAP_BINS;

const MIN_ARC = 10;
const MAX_ARC = 70;

/** Oklch extremes a sampled family centre is pulled toward when locks exist. */
const LOCK_PULL = 0.5;

export interface LockInfo {
	/** Oklch per palette slot; null where the slot is free. Index-aligned. */
	slots: readonly (Oklch | null)[];
	/** Mean hue of each locked chromatic cluster, clustered at 35 degrees. */
	hueClusters: number[];
	/** Oklch lightness of every locked colour. */
	lightness: number[];
}

/** The role the plan assigns to one palette slot. */
export interface SlotRole {
	slot: number;
	neutral: boolean;
	/** Index into `plan.families`, or -1 for a neutral. */
	family: number;
	/** Target Oklch lightness for this slot. */
	targetL: number;
}

/** Sample a value from a 0..180-degree bin histogram, jittered inside the bin. */
function sampleGap(hist: readonly number[], random: Random): number {
	const bin = weightedIndex(hist, random);
	return (bin + random()) * GAP_WIDTH;
}

/** Sample one family width, clamped to a sane arc. */
function sampleWidth(p: Prior, random: Random, wild: boolean): number {
	const base = normal(p.hue.arcWidth.mean, p.hue.arcWidth.sd, random);
	return clamp(wild ? base * 1.5 : base, MIN_ARC, MAX_ARC);
}

/**
 * Sample how far apart one family's members should sit, in hue degrees. The
 * corpus spreads siblings across an arc instead of stacking them on one hue.
 */
function sampleSiblingSpread(p: Prior, random: Random): number {
	const spread = normal(p.hue.siblingSpread.mean, p.hue.siblingSpread.sd, random);
	return clamp(spread, 10, 90);
}

/** Sample the k-1 circular gaps that lay out k hue families. */
function sampleGaps(p: Prior, k: number, random: Random): number[] {
	if (k <= 1) return [];
	if (k === 2) return [clamp(sampleGap(p.hue.gap2Bins, random), 25, 170)];

	// Three families: the two smallest arcs come from the joint 24x24 histogram.
	const flat = weightedIndex(p.hue.gap3Bins, random);
	const i = Math.floor(flat / GAP_BINS);
	const j = flat % GAP_BINS;
	let g1 = clamp((i + 0.15 + random() * 0.7) * GAP_WIDTH, 10, 175);
	let g2 = clamp((j + 0.15 + random() * 0.7) * GAP_WIDTH, 10, 175);
	if (g1 > g2) [g1, g2] = [g2, g1];
	if (g1 + g2 > 330) {
		const scale = 330 / (g1 + g2);
		g1 *= scale;
		g2 *= scale;
	}
	const gaps = [g1, g2];

	// k >= 4: keep drawing gaps from the pairwise histogram until the wheel is
	// full enough, rejecting anything cramped or that closes the loop.
	let attempts = 0;
	const maxAttempts = (k - 3) * 60 + 300;
	while (gaps.length < k - 1 && attempts < maxAttempts) {
		attempts += 1;
		const g = sampleGap(p.hue.gap2Bins, random);
		if (g < 25) continue;
		const total = gaps.reduce((sum, value) => sum + value, 0);
		if (total + g >= 330) continue;
		gaps.push(g);
	}
	while (gaps.length < k - 1) gaps.push(25);
	return gaps;
}

/** Split `chromatic` colours across `families` positive integer counts. */
function splitCounts(chromatic: number, families: number, random: Random): number[] {
	if (families <= 0 || chromatic <= 0) return [];
	const k = Math.min(families, chromatic);
	const props = symmetricDirichlet(k, 2.2, random);
	const counts = props.map((prop) => Math.max(1, Math.floor(prop * chromatic)));
	let sum = counts.reduce((total, value) => total + value, 0);
	while (sum > chromatic) {
		let idx = 0;
		for (let i = 1; i < counts.length; i += 1) if (counts[i] > counts[idx]) idx = i;
		if (counts[idx] <= 1) break;
		counts[idx] -= 1;
		sum -= 1;
	}
	while (sum < chromatic) {
		let idx = 0;
		for (let i = 1; i < counts.length; i += 1) if (counts[i] < counts[idx]) idx = i;
		counts[idx] += 1;
		sum += 1;
	}
	return counts.sort((a, b) => b - a);
}

/** Build the sorted target-lightness ladder for `size` slots. */
export function buildSortedLadder(p: Prior, size: number, random: Random, wild: boolean): number[] {
	const minBand = p.tone.minL;
	const maxBand = p.tone.maxL;
	const draw = () => ({
		minL: normalClamped(minBand.mean, minBand.sd, 0.02, 0.62, random),
		maxL: normalClamped(maxBand.mean, maxBand.sd, 0.5, 0.99, random)
	});
	let { minL, maxL } = draw();
	let guard = 0;
	while (maxL - minL < p.tone.minRange && guard < 60) {
		guard += 1;
		({ minL, maxL } = draw());
	}
	if (maxL - minL < p.tone.minRange) {
		minL = 0.26;
		maxL = 0.9;
	}
	if (wild) {
		minL = Math.max(0.03, minL - 0.05);
		maxL = Math.min(0.99, maxL + 0.05);
	}

	const nGaps = Math.max(1, size - 1);
	let props: number[];
	if (size === 5 && p.tone.gapShape.length === nGaps) {
		const concentration = Math.max(1, p.tone.gapConcentration);
		props = dirichlet(
			p.tone.gapShape.map((value) => Math.max(1e-3, value * concentration)),
			random
		);
	} else {
		props = symmetricDirichlet(nGaps, 2.2, random);
	}
	if (props.length !== nGaps) props = symmetricDirichlet(nGaps, 2.2, random);

	const total = props.reduce((sum, value) => sum + value, 0) || 1;
	const range = maxL - minL;
	const ladder = new Array<number>(size).fill(minL);
	ladder[0] = minL;
	let acc = minL;
	for (let i = 0; i < nGaps; i += 1) {
		acc += (props[i] / total) * range;
		ladder[i + 1] = acc;
	}
	ladder[size - 1] = maxL;
	return ladder;
}

/** Index of the family whose centre is nearest `hue`, by circular distance. */
function nearestFamilyIndex(families: RecipePlan['families'], hue: number): number {
	let best = 0;
	let bestD = Infinity;
	for (let i = 0; i < families.length; i += 1) {
		const d = hueDistance(hue, families[i].center);
		if (d < bestD) {
			bestD = d;
			best = i;
		}
	}
	return best;
}

/**
 * Pick a sorted lightness ladder and assign its ranks to slots. Locked slots
 * keep their own lightness; free slots take the leftover ranks, with neutrals
 * on the extreme ranks (darkest first, then lightest) and chromatic slots in
 * between.
 */
function assignLadder(
	p: Prior,
	size: number,
	recipeNeutrals: number,
	locked: LockInfo | undefined,
	freeIdx: number[],
	random: Random,
	wild: boolean
): { slotL: number[]; freeNeutrals: number } {
	const sorted = buildSortedLadder(p, size, random, wild);
	const rankUsed = new Array<boolean>(size).fill(false);
	const slotL = new Array<number>(size).fill(0.5);

	const lockedSlots = locked?.slots ?? [];
	for (let i = 0; i < size; i += 1) {
		const lock = lockedSlots[i];
		if (!lock) continue;
		const target = clamp(lock.l, 0, 1);
		let best = -1;
		let bestD = Infinity;
		for (let r = 0; r < size; r += 1) {
			if (rankUsed[r]) continue;
			const d = Math.abs(sorted[r] - target);
			if (d < bestD) {
				bestD = d;
				best = r;
			}
		}
		if (best >= 0) {
			rankUsed[best] = true;
			sorted[best] = target;
			slotL[i] = target;
		}
	}
	sorted.sort((a, b) => a - b);

	const lockedNeutrals = lockedSlots.reduce(
		(count, lock) => (lock && lock.c < PRIOR_NEUTRAL_CHROMA ? count + 1 : count),
		0
	);
	const freeCount = freeIdx.length;
	const freeNeutrals = clamp(recipeNeutrals - lockedNeutrals, 0, freeCount);
	// Place neutrals where the corpus places them: mostly in the light half.
	const darkCount = Math.round(freeNeutrals * (1 - p.tone.neutralLight));
	const lightCount = freeNeutrals - darkCount;

	const remaining: number[] = [];
	for (let r = 0; r < size; r += 1) if (!rankUsed[r]) remaining.push(r);

	let ptr = 0;
	for (let d = 0; d < darkCount && ptr < freeIdx.length; d += 1) {
		slotL[freeIdx[ptr]] = sorted[remaining[d]];
		ptr += 1;
	}
	for (let q = 0; q < lightCount && ptr < freeIdx.length; q += 1) {
		slotL[freeIdx[ptr]] = sorted[remaining[remaining.length - 1 - q]];
		ptr += 1;
	}
	const mid = remaining.slice(darkCount, remaining.length - lightCount);
	let mp = 0;
	while (ptr < freeIdx.length) {
		const rank = mid[Math.min(mp, mid.length - 1)];
		slotL[freeIdx[ptr]] = rank === undefined ? 0.5 : sorted[rank];
		ptr += 1;
		mp += 1;
	}

	return { slotL, freeNeutrals };
}

/**
 * Lay out `k` hue-family centres around the wheel.
 *
 * Only the first centre is drawn from the corpus hue histogram; the rest follow
 * from drawn hue gaps, which flattens the layout and quietly under-samples hues
 * that are popular but sit between common gaps (orange loses to blue). Draw
 * several candidate layouts and keep one with probability proportional to how
 * likely the corpus considers that whole set of hues.
 */
function sampleCenters(p: Prior, k: number, random: Random): number[] {
	if (k <= 0) return [];
	const density = p.hue.centerBins;
	const candidates = k === 1 ? 1 : 3;
	let best: number[] = [];
	let bestWeight = -Infinity;
	for (let c = 0; c < candidates; c += 1) {
		const gaps = sampleGaps(p, k, random);
		let acc = (weightedIndex(density, random) + random()) * HUE_BIN_WIDTH;
		const centers = [wrapHue(acc)];
		for (const gap of gaps) {
			acc += gap;
			centers.push(wrapHue(acc));
		}
		const weight = centers.reduce((sum, hue) => {
			const bin = Math.min(HUE_BINS - 1, Math.floor(wrapHue(hue) / HUE_BIN_WIDTH));
			return sum + Math.log(0.004 + (density[bin] ?? 0));
		}, 0);
		// Boltzmann-sample the candidates: the more corpus-plausible layout usually
		// wins, but not always, so the hue mix does not collapse onto one pattern.
		const u = Math.max(1e-9, random());
		const gumbel = -Math.log(-Math.log(u));
		const score = weight + 0.35 * gumbel;
		if (score > bestWeight) {
			bestWeight = score;
			best = centers;
		}
	}
	return best;
}

/**
 * Turn a structure recipe (neutral count + per-family counts) into a full plan.
 * Split out so the lock overlay can re-derive a plan from the same recipe.
 */
export function planFromRecipe(
	p: Prior,
	size: number,
	recipeNeutrals: number,
	counts: number[],
	random: Random,
	wild: boolean
): RecipePlan {
	const slotL = buildSortedLadder(p, size, random, wild);
	const k = counts.length;
	const centers: number[] = [];
	const widths: number[] = [];
	if (k > 0) {
		centers.push(...sampleCenters(p, k, random));
		for (let i = 0; i < k; i += 1) widths.push(sampleWidth(p, random, wild));
	}
	const families = counts.map((count, index) => ({
		center: centers[index] ?? 0,
		width: widths[index] ?? 30,
		count
	}));
	return {
		size,
		families,
		neutrals: recipeNeutrals,
		ladder: slotL,
		wild,
		accents: [],
		siblingSpread: sampleSiblingSpread(p, random)
	};
}

/**
 * Independent-lock overlay: keep the recipe but place the locked colours on
 * their own slots and give every free slot a tonal rank that is not already
 * taken by a lock. The locks are not used to steer hues or family centres.
 */
export function overlayLocksOnPlan(
	plan: RecipePlan,
	lockedSlots: readonly (Oklch | null)[]
): RecipePlan {
	const size = plan.size;
	const lockLs: { slot: number; l: number }[] = [];
	const lockedFlags = new Array<boolean>(size).fill(false);
	for (let i = 0; i < size; i += 1) {
		const lock = lockedSlots[i];
		if (!lock) continue;
		lockedFlags[i] = true;
		lockLs.push({ slot: i, l: clamp(lock.l, 0, 1) });
	}
	if (lockLs.length === 0) return plan;

	// The ladder the plan would have used for a palette of this size.
	const sorted = [...plan.ladder].sort((a, b) => a - b);
	const rankUsed = new Array<boolean>(size).fill(false);
	const ladder = [...plan.ladder];

	const claimNearest = (targetL: number): number => {
		let best = -1;
		let bestD = Infinity;
		for (let r = 0; r < size; r += 1) {
			if (rankUsed[r]) continue;
			const d = Math.abs(sorted[r] - targetL);
			if (d < bestD) {
				bestD = d;
				best = r;
			}
		}
		if (best >= 0) rankUsed[best] = true;
		return best;
	};

	// Darker locks claim first so both ends of the ladder get covered.
	for (const lock of [...lockLs].sort((a, b) => a.l - b.l)) {
		const rank = claimNearest(lock.l);
		if (rank >= 0) ladder[rank] = lock.l;
		ladder[lock.slot] = lock.l;
	}

	// Hand the remaining ranks to free slots in existing ladder order.
	const remaining: number[] = [];
	for (let r = 0; r < size; r += 1) if (!rankUsed[r]) remaining.push(r);
	const freeSlots: number[] = [];
	for (let i = 0; i < size; i += 1) if (!lockedFlags[i]) freeSlots.push(i);
	freeSlots.sort((a, b) => plan.ladder[a] - plan.ladder[b] || a - b);
	for (let q = 0; q < freeSlots.length; q += 1) {
		const rank = remaining[Math.min(q, remaining.length - 1)];
		if (rank !== undefined) ladder[freeSlots[q]] = sorted[rank];
	}

	const lockedNeutrals = lockedSlots.reduce(
		(count, lock) => (lock && lock.c < PRIOR_NEUTRAL_CHROMA ? count + 1 : count),
		0
	);
	const neutrals = clamp(plan.neutrals - lockedNeutrals, 0, freeSlots.length);
	return { ...plan, neutrals, ladder };
}

/** Reproduce the plan's slot roles from the plan and the lock flags. */
export function slotRoles(
	plan: RecipePlan,
	lockedFlags: readonly boolean[],
	lightShare = 0.5
): SlotRole[] {
	const size = plan.size;
	const free: number[] = [];
	for (let i = 0; i < size; i += 1) if (!lockedFlags[i]) free.push(i);

	const order = [...free].sort((a, b) => plan.ladder[a] - plan.ladder[b] || a - b);
	const roles: SlotRole[] = plan.ladder.map((targetL, slot) => ({
		slot,
		neutral: false,
		family: -1,
		targetL
	}));

	const darkCount = Math.round(plan.neutrals * (1 - lightShare));
	const lightCount = plan.neutrals - darkCount;
	for (let d = 0; d < darkCount && d < order.length; d += 1) roles[order[d]].neutral = true;
	for (let q = 0; q < lightCount && q < order.length; q += 1) {
		roles[order[order.length - 1 - q]].neutral = true;
	}

	const chromatic = order.filter((slot) => !roles[slot].neutral);
	let cp = 0;
	plan.families.forEach((family, fi) => {
		for (let c = 0; c < family.count && cp < chromatic.length; c += 1) {
			roles[chromatic[cp]].family = fi;
			cp += 1;
		}
	});
	while (cp < chromatic.length) {
		roles[chromatic[cp]].family = plan.families.length ? 0 : -1;
		cp += 1;
	}
	return roles;
}

/**
 * Sample a recipe against the bundled prior. Kept as a thin wrapper so the
 * documented signature stays stable; callers that need a different prior (tests)
 * use `sampleRecipeWithPrior`.
 */
export function sampleRecipe(
	size: number,
	tuning: AutoTuning,
	random: Random,
	novelty: number,
	locked?: LockInfo,
	condition = true
): RecipePlan {
	return sampleRecipeWithPrior(bundledPrior, size, tuning, random, novelty, locked, condition);
}

/**
 * Sample a recipe from an explicit prior. Pure; never mutates `locked`.
 *
 * When `condition` is false the locks are ignored entirely, so the plan is an
 * ordinary palette for `size` slots. Callers then overlay the locked colours and
 * only repair the free slots, which keeps locks independent of the generated
 * colours.
 */
export function sampleRecipeWithPrior(
	p: Prior,
	size: number,
	tuning: AutoTuning,
	random: Random,
	novelty: number,
	locked?: LockInfo,
	condition = true
): RecipePlan {
	const wildRate = Number.isFinite(novelty) ? novelty : tuning.novelty;
	const wild = random() < clamp(wildRate, 0, 1);

	// In `independent` mode the recipe is sampled as if nothing were locked; the
	// locks are overlaid afterwards and only the free slots get repaired.
	const conditionOn = condition ? locked : undefined;

	/* ---------------- structure: neutrals + family counts ---------------- */
	let recipeNeutrals: number;
	let counts: number[];
	if (size === 5) {
		const idx = weightedIndex(
			p.structure.recipes5.map((recipe) => recipe.w),
			random
		);
		const recipe = p.structure.recipes5[idx];
		recipeNeutrals = recipe.neutrals;
		counts = [...recipe.counts];
	} else {
		const maxNeutrals = Math.min(5, size);
		recipeNeutrals = weightedIndex(p.structure.neutralCount.slice(0, maxNeutrals + 1), random);
		const chromatic = size - recipeNeutrals;
		const capFamilies = Math.min(5, chromatic);
		let families = weightedIndex(p.hue.familyCount.slice(0, capFamilies + 1), random);
		// If the draw says zero families but there are chromatic slots to place,
		// fall back to a single family rather than leaving them unassigned.
		if (chromatic > 0 && families === 0) families = 1;
		counts = splitCounts(chromatic, families, random);
	}

	// Wild branch: break the largest family in two when there is room.
	if (wild && counts.length > 0 && counts.length < Math.min(5, size)) {
		let idx = 0;
		for (let i = 1; i < counts.length; i += 1) if (counts[i] > counts[idx]) idx = i;
		if (counts[idx] > 1) {
			const split = counts[idx];
			counts.splice(idx, 1, split - 1, 1);
			counts.sort((a, b) => b - a);
		}
	}
	counts = counts.filter((count) => count > 0);

	// Large palettes need more families than the five-colour catalog covers: a
	// user asking for sixteen colours wants variety, not sixteen shades of one
	// hue. Grow the family count toward a target of roughly one family per four
	// chromatic slots, capped by what the corpus shows and by the slot count.
	if (size > 5 && counts.length > 0) {
		const chromatic = counts.reduce((sum, count) => sum + count, 0);
		const wanted = clamp(Math.round(chromatic / 3.2), counts.length, Math.min(chromatic, 6));
		if (wanted > counts.length) counts = splitCounts(chromatic, wanted, random);
	}

	/* ---------------- hue plan ---------------- */
	const k = counts.length;
	const centers: number[] = [];
	const widths: number[] = [];
	if (k > 0) {
		centers.push(...sampleCenters(p, k, random));
		for (let i = 0; i < k; i += 1) widths.push(sampleWidth(p, random, wild));
	}

	// Condition family centres on locked hue clusters.
	const clusters = conditionOn?.hueClusters ?? [];
	if (clusters.length && centers.length) {
		for (let f = 0; f < centers.length; f += 1) {
			if (f < clusters.length) {
				centers[f] = wrapHue(clusters[f] + normal(0, 5, random));
			} else {
				const nearest =
					clusters[
						nearestFamilyIndex(
							clusters.map((c) => ({ center: c, width: 0, count: 0 })),
							centers[f]
						)
					];
				centers[f] = wrapHue(centers[f] + LOCK_PULL * hueDelta(nearest, centers[f]));
			}
		}
	}

	/* ---------------- tonal ladder ---------------- */
	const freeIdx: number[] = [];
	for (let i = 0; i < size; i += 1) if (!(conditionOn?.slots[i] ?? null)) freeIdx.push(i);
	const { slotL, freeNeutrals } = assignLadder(
		p,
		size,
		recipeNeutrals,
		conditionOn,
		freeIdx,
		random,
		wild
	);

	const families = counts.map((count, index) => ({
		center: centers[index] ?? 0,
		width: widths[index] ?? 30,
		count
	}));
	const siblingSpread = sampleSiblingSpread(p, random);

	/* ---------------- wild accent ---------------- */
	const accents: number[] = [];
	if (wild && families.length > 0) {
		const meanHue = (() => {
			let x = 0;
			let y = 0;
			for (const family of families) {
				x += Math.cos((family.center * Math.PI) / 180);
				y += Math.sin((family.center * Math.PI) / 180);
			}
			const angle = (Math.atan2(y, x) * 180) / Math.PI;
			return angle < 0 ? angle + 360 : angle;
		})();
		let accentFamily = 0;
		let worst = -1;
		families.forEach((family, index) => {
			const d = hueDistance(family.center, meanHue);
			if (d > worst) {
				worst = d;
				accentFamily = index;
			}
		});
		const lockedFlags = new Array<boolean>(size).fill(false);
		for (let i = 0; i < size; i += 1) if (conditionOn?.slots[i] ?? null) lockedFlags[i] = true;
		const roles = slotRoles(
			{ size, families, neutrals: freeNeutrals, ladder: slotL, wild, accents: [], siblingSpread },
			lockedFlags,
			p.tone.neutralLight
		);
		const slot = roles.find((role) => role.family === accentFamily && !lockedFlags[role.slot]);
		if (slot) accents.push(slot.slot);
	}

	return {
		size,
		families,
		neutrals: freeNeutrals,
		ladder: slotL,
		wild,
		accents,
		siblingSpread
	};
}
