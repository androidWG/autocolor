/*
 * Shared types for the offline prior and the runtime Auto generator.
 *
 * The prior is a compact statistical fingerprint of the training corpus,
 * produced by scripts/build-prior.ts and committed as src/lib/data/prior.json. The
 * generator samples a palette *recipe* from it and then repairs the colours,
 * so the corpus itself never ships to the browser.
 */

/**
 * Hue histogram resolution: 24 bins of 15 degrees. Bin 24 is the "neutral"
 * bucket used only by the co-occurrence matrix.
 */
export const HUE_BINS = 24;
export const HUE_BIN_WIDTH = 360 / HUE_BINS;

/** Oklch chroma below which a colour counts as neutral in the prior. */
export const PRIOR_NEUTRAL_CHROMA = 0.04;

/** A log-normal stand-in: mean and standard deviation of log(chroma). */
export interface LogNormal {
	meanLog: number;
	sdLog: number;
}

/**
 * Log-chroma statistics for one (hue bin, lightness band) cell.
 *
 * Chroma does not depend on lightness alone: sRGB simply cannot hold as much
 * chroma in a red at L 0.6 as it can in an orange, so a single lightness-band
 * target makes warm hues look washed out while cool hues look saturated. These
 * cells carry the hue-specific expectation.
 */
export interface ChromaCell {
	meanLog: number;
	sdLog: number;
}

/** Chroma behaviour for one lightness band, plus its neutral rate. */
export interface ChromaBand {
	/** Inclusive lower bound of the band in Oklch lightness, 0..1. */
	lo: number;
	/** Exclusive upper bound of the band in Oklch lightness, 0..1. */
	hi: number;
	meanLog: number;
	sdLog: number;
	/** Fraction of colours in this band that are neutral. */
	neutral: number;
}

/** Lightness placement of one hue bin across the corpus rows. */
export interface HueLightness {
	/** Mean Oklch lightness this hue bin takes when it appears. */
	mean: number;
	/** Standard deviation of that lightness. */
	sd: number;
	/** Mean within-palette lightness rank, 0 = darkest .. 1 = lightest. */
	rank: number;
	/** Share of chromatic colours that fall in this bin (renormalised). */
	weight: number;
}

/** One empirical recipe: how a five-colour row is built. */
export interface Recipe {
	/** Sampling weight (row count). */
	w: number;
	/** Number of neutral colours. */
	neutrals: number;
	/** Number of chromatic hue families. */
	families: number;
	/** Colours per chromatic family, sorted descending. */
	counts: number[];
}

export interface Prior {
	version: 1;
	source: {
		rows: number;
		unique: number;
		sha256: string;
	};
	hue: {
		/** Weight per hue-family count k = 0..5. */
		familyCount: number[];
		/** Density over HUE_BINS hue bins, normalized to sum to 1. */
		centerBins: number[];
		/** Density over 24 bins covering 0..180 degrees of pairwise gap. */
		gap2Bins: number[];
		/** Joint density for three-family gaps, HUE_BINS x HUE_BINS. */
		gap3Bins: number[];
		/** Typical half-width of a family, in degrees. */
		arcWidth: { mean: number; sd: number };
		/** Probability a row carries one far-out accent colour. */
		tailRate: number;
		/** Oklch chroma below which a colour counts as neutral. */
		neutralChroma: number;
		/**
		 * How far apart the members of one hue family sit, in degrees. The corpus
		 * spreads siblings across an arc rather than clustering them on the centre;
		 * collapsing them makes two colours read as near-duplicates.
		 */
		siblingSpread: { mean: number; sd: number };
		/**
		 * How the corpus tints its neutrals: the typical chroma of a neutral and
		 * the mean hue distance from it to the palette's dominant family.
		 */
		neutralTint: { mean: number; sd: number; gap: number };
	};
	tone: {
		minL: { mean: number; sd: number };
		maxL: { mean: number; sd: number };
		/** Minimum acceptable lightness range, in Oklch units. */
		minRange: number;
		/** Normalized mean gaps between sorted lightnesses (length N-1 for N=5). */
		gapShape: number[];
		/** Dirichlet concentration for the gap proportions. */
		gapConcentration: number;
		chromaByL: ChromaBand[];
		/**
		 * Share of neutrals that sit in the light half of the tonal ladder. The
		 * corpus strongly prefers light neutrals, so forcing the odd neutral to
		 * the dark end over-produces dark greys.
		 */
		neutralLight: number;
		/**
		 * Hue x lightness chroma cells, `HUE_BINS` hue bins by `chromaByL.length`
		 * bands, flattened bin-major: index = hueBin * bands + bandIndex. Stats are
		 * shrunk toward the matching `chromaByL` entry so sparse cells stay sane.
		 */
		chromaByHueL: ChromaCell[];
	};
	/**
	 * Hue-conditioned lightness: how the corpus places each hue band on the
	 * tonal ladder. Hue families are not interchangeable — greens sit light and
	 * warm/olive tones sit dark — so a hue-blind ladder loses that structure.
	 * One entry per HUE_BINS hue bin, in bin order.
	 */
	hueL: HueLightness[];
	structure: {
		/** Weight per neutral count 0..5. */
		neutralCount: number[];
		/** Exact recipe catalog for five-colour rows. */
		recipes5: Recipe[];
	};
	pair: {
		hueBins: number;
		/** log-PMI values, flat (HUE_BINS+1)^2, row-major; decode with pmiScale. */
		pmi: number[];
		pmiScale: number;
	};
	novelty: {
		wildRate: number;
	};
}

/** A sampled plan for one palette, before colours are instantiated. */
export interface RecipePlan {
	/** Number of colours. */
	size: number;
	/** Family descriptors, one per chromatic family. */
	families: { center: number; width: number; count: number }[];
	/** Count of neutrals. */
	neutrals: number;
	/** Target Oklch lightness per slot, index-aligned to the palette. */
	ladder: number[];
	/** True when this generation used the "wild" novelty branch. */
	wild: boolean;
	/** Slot indices that should be treated as the far-out accent(s). */
	accents: number[];
	/**
	 * Total hue degrees a multi-member family should span, sampled from the
	 * prior so siblings read as a family rather than one repeated colour.
	 */
	siblingSpread: number;
}

export interface AutoTuning {
	/** Weight on the hue-attraction term. */
	wHue: number;
	/** Weight on the tone (lightness/chroma) term. */
	wTone: number;
	/** Weight on the hue-conditioned lightness term. */
	wHueL: number;
	/** Weight on the hue co-occurrence (PMI) term. */
	wPair: number;
	/** Weight on the separation term. */
	wSep: number;
	/** Hard minimum CIEDE2000 between two colours. */
	minSeparation: number;
	/** Soft target CIEDE2000 between two colours. */
	targetSeparation: number;
	/** Upper bound above which pairs are only lightly discouraged. */
	maxSeparation: number;
	/** Standard deviation of the per-parameter proposal jitter. */
	jitter: { l: number; c: number; h: number };
	/** Annealing iterations per colour. */
	iterationsPerColour: number;
	/** Minimum and maximum annealing iterations. */
	minIterations: number;
	maxIterations: number;
	/** Stop after this many iterations with no accepted improvement. */
	stagnation: number;
	/** Starting and ending temperature. */
	temperature: { start: number; end: number };
	/** Default novelty rate; the wild branch fires this often. */
	novelty: number;
}

export interface AutoOptions {
	random?: () => number;
	/** Override the bundled prior (tests, evaluation). */
	prior?: Prior;
	tuning?: Partial<AutoTuning>;
	/** Override the novelty rate for this call. */
	novelty?: number;
	/**
	 * How locks interact with the colours generated around them.
	 *
	 * - `independent` (default): sample a full palette as if nothing were
	 *   locked, then pin the locks over it. Free colours are unrelated to the
	 *   locks.
	 * - `anchored`: build the recipe and tonal ladder around the locks, so the
	 *   whole palette hangs together with them.
	 */
	lockMode?: 'independent' | 'anchored';
}
