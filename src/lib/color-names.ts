import { colornames } from 'color-name-list/bestof';
import { deltaE2000, hexToLab, normaliseHex, type Lab } from './color';

export interface NamedColor {
	name: string;
	hex: string;
}

/**
 * Curated subset of meodai/color-names (`color-name-list/bestof`, 5,000
 * entries) kept as a bundled table — no runtime fetch. Names are matched by
 * CIEDE2000 distance in Lab space so close colours get a sensible name.
 */
export const COLOR_NAMES: readonly NamedColor[] = colornames.map(({ name, hex }) => ({
	name,
	hex: hex.toLowerCase()
}));

const TIE_EPSILON = 1e-12;

const labsCache = new WeakMap<readonly NamedColor[], Lab[]>();
const lookupCache = new WeakMap<readonly NamedColor[], Map<string, string | null>>();

function labsFor(table: readonly NamedColor[]): Lab[] {
	let labs = labsCache.get(table);
	if (!labs) {
		labs = table.map((entry) => hexToLab(entry.hex));
		labsCache.set(table, labs);
	}
	return labs;
}

function cacheFor(table: readonly NamedColor[]): Map<string, string | null> {
	let cache = lookupCache.get(table);
	if (!cache) {
		cache = new Map();
		lookupCache.set(table, cache);
	}
	return cache;
}

/**
 * Nearest colour name from `table` (defaults to the bundled `bestof` list).
 * Exact distance ties resolve to the earliest table entry. Returns `null` for
 * an empty/missing table or an invalid hex instead of throwing.
 */
export function nearestColorName(
	hex: string,
	table: readonly NamedColor[] | null = COLOR_NAMES
): string | null {
	if (!table || table.length === 0) return null;

	let normalised: string;
	try {
		normalised = normaliseHex(hex);
	} catch {
		return null;
	}

	const cache = cacheFor(table);
	const cached = cache.get(normalised);
	if (cached !== undefined) return cached;

	const target = hexToLab(normalised);
	const labs = labsFor(table);
	let bestDistance = Infinity;
	let bestName: string | null = null;

	for (let index = 0; index < table.length; index += 1) {
		const candidate = labs[index];
		if (!candidate) continue;
		const distance = deltaE2000(target, candidate);
		if (distance < bestDistance - TIE_EPSILON) {
			bestDistance = distance;
			bestName = table[index].name;
		}
	}

	cache.set(normalised, bestName);
	return bestName;
}
