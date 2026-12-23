/*
 * Loader and validator for the committed statistical prior.
 *
 * The prior is a plain JSON artifact produced offline by `pnpm prior`
 * (scripts/build-prior.ts -> scripts/prior/train.ts). We import it statically so
 * it is bundled into the client build; nothing here fetches at runtime.
 *
 * `validatePrior` is intentionally defensive: it is the one place that knows
 * the exact histogram shapes, so a stale or hand-edited artifact fails loudly
 * instead of producing a silently broken palette.
 */

import raw from '../../data/prior.json';
import type { Prior } from './types';

/**
 * The bundled prior. Cast through `unknown` because the JSON module widens every
 * literal (`version` becomes `number`, empty arrays become `never[]`), which the
 * frozen `Prior` interface refines.
 */
export const prior: Prior = raw as unknown as Prior;

/** Throw if a value is not a finite number. */
function finite(value: unknown, path: string): number {
	if (typeof value !== 'number' || !Number.isFinite(value)) {
		throw new Error(`prior: ${path} must be a finite number`);
	}
	return value;
}

/** Throw unless the value is an array of exactly `length` finite numbers. */
function finiteArray(value: unknown, length: number, path: string): void {
	if (!Array.isArray(value)) throw new Error(`prior: ${path} must be an array`);
	if (value.length !== length) {
		throw new Error(`prior: ${path} must have length ${length}, got ${value.length}`);
	}
	value.forEach((entry, index) => finite(entry, `${path}[${index}]`));
}

/** Throw unless the value is an array of any length holding finite numbers. */
function finiteAnyArray(value: unknown, path: string, min = 0): void {
	if (!Array.isArray(value)) throw new Error(`prior: ${path} must be an array`);
	if (value.length < min) throw new Error(`prior: ${path} must have at least ${min} entries`);
	value.forEach((entry, index) => finite(entry, `${path}[${index}]`));
}

/**
 * Check that the prior has every required field with the expected shape and only
 * finite weights. Throws a `Error` naming the offending field on failure.
 */
export function validatePrior(p: Prior): void {
	if (!p || typeof p !== 'object') throw new Error('prior: must be an object');
	if (p.version !== 1) throw new Error(`prior: unsupported version ${String(p.version)}`);

	if (!p.source || typeof p.source !== 'object') throw new Error('prior: source must be an object');
	finite(p.source.rows, 'source.rows');
	finite(p.source.unique, 'source.unique');
	if (typeof p.source.sha256 !== 'string') throw new Error('prior: source.sha256 must be a string');

	if (!p.hue || typeof p.hue !== 'object') throw new Error('prior: hue must be an object');
	finiteArray(p.hue.familyCount, 6, 'hue.familyCount');
	finiteArray(p.hue.centerBins, 24, 'hue.centerBins');
	finiteArray(p.hue.gap2Bins, 24, 'hue.gap2Bins');
	finiteArray(p.hue.gap3Bins, 24 * 24, 'hue.gap3Bins');
	finite(p.hue.arcWidth?.mean, 'hue.arcWidth.mean');
	finite(p.hue.arcWidth?.sd, 'hue.arcWidth.sd');
	finite(p.hue.tailRate, 'hue.tailRate');
	finite(p.hue.neutralChroma, 'hue.neutralChroma');
	finite(p.hue.neutralTint?.mean, 'hue.neutralTint.mean');
	finite(p.hue.neutralTint?.sd, 'hue.neutralTint.sd');
	finite(p.hue.neutralTint?.gap, 'hue.neutralTint.gap');
	finite(p.hue.siblingSpread?.mean, 'hue.siblingSpread.mean');
	finite(p.hue.siblingSpread?.sd, 'hue.siblingSpread.sd');
	finite(p.tone.neutralLight, 'tone.neutralLight');

	if (!p.tone || typeof p.tone !== 'object') throw new Error('prior: tone must be an object');
	finite(p.tone.minL?.mean, 'tone.minL.mean');
	finite(p.tone.minL?.sd, 'tone.minL.sd');
	finite(p.tone.maxL?.mean, 'tone.maxL.mean');
	finite(p.tone.maxL?.sd, 'tone.maxL.sd');
	finite(p.tone.minRange, 'tone.minRange');
	finiteAnyArray(p.tone.gapShape, 'tone.gapShape', 1);
	finite(p.tone.gapConcentration, 'tone.gapConcentration');
	if (!Array.isArray(p.tone.chromaByL)) throw new Error('prior: tone.chromaByL must be an array');
	if (p.tone.chromaByL.length === 0) throw new Error('prior: tone.chromaByL must not be empty');
	if (!Array.isArray(p.tone.chromaByHueL))
		throw new Error('prior: tone.chromaByHueL must be an array');
	if (p.tone.chromaByHueL.length !== p.tone.chromaByL.length * 24)
		throw new Error(
			`prior: tone.chromaByHueL must have length ${p.tone.chromaByL.length * 24}, got ${p.tone.chromaByHueL.length}`
		);
	p.tone.chromaByHueL.forEach((cell, index) => {
		finite(cell?.meanLog, `tone.chromaByHueL[${index}].meanLog`);
		finite(cell?.sdLog, `tone.chromaByHueL[${index}].sdLog`);
	});
	if (!Array.isArray(p.hueL)) throw new Error('prior: hueL must be an array');
	if (p.hueL.length !== 24)
		throw new Error(`prior: hueL must have length 24, got ${p.hueL.length}`);
	p.hueL.forEach((entry, index) => {
		finite(entry?.mean, `hueL[${index}].mean`);
		finite(entry?.sd, `hueL[${index}].sd`);
		finite(entry?.rank, `hueL[${index}].rank`);
		finite(entry?.weight, `hueL[${index}].weight`);
	});
	p.tone.chromaByL.forEach((band, index) => {
		finite(band?.lo, `tone.chromaByL[${index}].lo`);
		finite(band?.hi, `tone.chromaByL[${index}].hi`);
		finite(band?.meanLog, `tone.chromaByL[${index}].meanLog`);
		finite(band?.sdLog, `tone.chromaByL[${index}].sdLog`);
		finite(band?.neutral, `tone.chromaByL[${index}].neutral`);
	});

	if (!p.structure || typeof p.structure !== 'object') {
		throw new Error('prior: structure must be an object');
	}
	finiteArray(p.structure.neutralCount, 6, 'structure.neutralCount');
	if (!Array.isArray(p.structure.recipes5))
		throw new Error('prior: structure.recipes5 must be an array');
	if (p.structure.recipes5.length === 0)
		throw new Error('prior: structure.recipes5 must not be empty');
	p.structure.recipes5.forEach((recipe, index) => {
		const path = `structure.recipes5[${index}]`;
		finite(recipe?.w, `${path}.w`);
		if (recipe.w < 0) throw new Error(`prior: ${path}.w must be non-negative`);
		finite(recipe?.neutrals, `${path}.neutrals`);
		finite(recipe?.families, `${path}.families`);
		if (!Array.isArray(recipe.counts)) throw new Error(`prior: ${path}.counts must be an array`);
		if (recipe.counts.length !== recipe.families) {
			throw new Error(`prior: ${path}.counts length must equal families`);
		}
		recipe.counts.forEach((count, i) => {
			finite(count, `${path}.counts[${i}]`);
			if (count < 0) throw new Error(`prior: ${path}.counts[${i}] must be non-negative`);
		});
	});

	if (!p.pair || typeof p.pair !== 'object') throw new Error('prior: pair must be an object');
	finite(p.pair.hueBins, 'pair.hueBins');
	finiteArray(p.pair.pmi, 25 * 25, 'pair.pmi');
	finite(p.pair.pmiScale, 'pair.pmiScale');

	if (!p.novelty || typeof p.novelty !== 'object')
		throw new Error('prior: novelty must be an object');
	finite(p.novelty.wildRate, 'novelty.wildRate');
}

let validated = false;

/** Validate the bundled prior once and return it. */
export function validateAndLoad(): Prior {
	if (!validated) {
		validatePrior(prior);
		validated = true;
	}
	return prior;
}
