import { m } from '#lib/paraglide/messages.js';
import { HUE_OFFSETS } from '../generate/generator';
import type { Method } from '../generate/generator';
import type { ColorblindMode } from '../color/colorblind';

export const methods: readonly Method[] = [
	'AUTO',
	'MONO',
	'ANALOGOUS',
	'COMPLEMENTARY',
	'SPLIT_COMPLEMENTARY',
	'TRIADIC',
	'TETRADIC',
	'SQUARE'
];
export type { Method } from '../generate/generator';

const labels: Record<Method, () => string> = {
	AUTO: m.method_auto,
	MONO: m.method_mono,
	ANALOGOUS: m.method_analogous,
	COMPLEMENTARY: m.method_complementary,
	SPLIT_COMPLEMENTARY: m.method_split_complementary,
	TRIADIC: m.method_triadic,
	TETRADIC: m.method_tetradic,
	SQUARE: m.method_square
};

export function methodLabel(method: Method): string {
	return labels[method]();
}

export function methodHint(method: Method): string | undefined {
	if (method === 'AUTO') return undefined;
	if (method === 'MONO') return m.method_mono_hint();
	if (method === 'ANALOGOUS') return m.method_analogous_hint();
	const offsets = HUE_OFFSETS[method].map((degree) => `${degree}°`).join(', ');
	return m.method_offsets_hint({ offsets });
}

const colorblindLabels: Record<ColorblindMode, () => string> = {
	protanopia: m.colorblind_protanopia,
	deuteranopia: m.colorblind_deuteranopia,
	tritanopia: m.colorblind_tritanopia,
	achromatopsia: m.colorblind_achromatopsia
};

export function colorblindLabel(type: ColorblindMode): string {
	return colorblindLabels[type]();
}

export function colorblindLabelFor(type: ColorblindMode): () => string {
	return colorblindLabels[type];
}
