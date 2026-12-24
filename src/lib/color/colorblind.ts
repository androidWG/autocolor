import {
	filterDeficiencyDeuter,
	filterDeficiencyProt,
	filterDeficiencyTrit,
	filterGrayscale,
	type Rgb as CuloriRgb
} from 'culori/fn';
import { hexToRgb, rgbToHex, type Hex } from './color';

export const COLORBLIND_MODES = [
	'protanopia',
	'deuteranopia',
	'tritanopia',
	'achromatopsia'
] as const;

export type ColorblindMode = (typeof COLORBLIND_MODES)[number];

/*
 * Culori 4.0.2 uses Machado et al. (2009) for the deficiency filters:
 * https://github.com/danburzo/culori/blob/v4.0.2/docs/api.md#filters
 * https://www.inf.ufrgs.br/~oliveira/pubs_files/CVD_Simulation/CVD_Simulation.html
 * Achromatopsia uses full CSS grayscale in sRGB as an approximation, not a
 * clinical reproduction. All four filters are fixed at full strength.
 */
const grayscale = filterGrayscale(1, 'rgb');
const filters: Record<ColorblindMode, (colour: CuloriRgb) => CuloriRgb> = {
	protanopia: filterDeficiencyProt(1),
	deuteranopia: filterDeficiencyDeuter(1),
	tritanopia: filterDeficiencyTrit(1),
	achromatopsia: (colour) => grayscale<'rgb'>(colour)
};

/**
 * Simulate one project hex colour for display without changing the source.
 * Filter results are clipped to sRGB by the shared rgbToHex convention and
 * returned as bare lowercase six-digit hex.
 */
export function simulateColorblind(hex: Hex, mode: ColorblindMode): Hex {
	const { r, g, b } = hexToRgb(hex);
	const simulated = filters[mode]({ mode: 'rgb', r: r / 255, g: g / 255, b: b / 255 });
	return rgbToHex({ r: simulated.r * 255, g: simulated.g * 255, b: simulated.b * 255 });
}
