import {
	cmykToHex,
	hexToCmyk,
	hexToHsl,
	hexToHsv,
	hexToLab,
	hexToRgb,
	hslToHex,
	hsvToHex,
	labToHex,
	rgbToHex,
	type Hsv,
	type PickerColorFormat
} from './color';
import { clamp } from './stats';

export const PAD_KEY_STEP = 1;
export const PAD_SHIFT_STEP = 10;
type Sv = Pick<Hsv, 's' | 'v'>;

export type PickerChannelId =
	'h' | 's' | 'v' | 'l' | 'r' | 'g' | 'b' | 'c' | 'm' | 'y' | 'k' | 'labL' | 'labA' | 'labB';

export type PickerChannelLabel =
	| 'slider_hue'
	| 'slider_saturation'
	| 'slider_brightness'
	| 'slider_lightness'
	| 'slider_red'
	| 'slider_green'
	| 'slider_blue'
	| 'slider_cyan'
	| 'slider_magenta'
	| 'slider_yellow'
	| 'slider_black'
	| 'slider_lab_l'
	| 'slider_lab_a'
	| 'slider_lab_b';

export interface PickerChannel {
	id: PickerChannelId;
	labelKey: PickerChannelLabel;
	min: number;
	max: number;
	step: number;
	signed: boolean;
}

export type PickerChannelValues = Partial<Record<PickerChannelId, number>>;

function channel(
	id: PickerChannelId,
	labelKey: PickerChannelLabel,
	min: number,
	max: number,
	signed = false
): PickerChannel {
	return { id, labelKey, min, max, step: 1, signed };
}

const HUE = channel('h', 'slider_hue', 0, 360);
const SATURATION = channel('s', 'slider_saturation', 0, 100);
const BRIGHTNESS = channel('v', 'slider_brightness', 0, 100);
const LIGHTNESS = channel('l', 'slider_lightness', 0, 100);

export function pickerChannels(format: PickerColorFormat): PickerChannel[] {
	switch (format) {
		case 'hex':
			return [];
		case 'hsb':
			return [HUE, SATURATION, BRIGHTNESS];
		case 'hsl':
			return [HUE, SATURATION, LIGHTNESS];
		case 'rgb':
			return [
				channel('r', 'slider_red', 0, 255),
				channel('g', 'slider_green', 0, 255),
				channel('b', 'slider_blue', 0, 255)
			];
		case 'cmyk':
			return [
				channel('c', 'slider_cyan', 0, 100),
				channel('m', 'slider_magenta', 0, 100),
				channel('y', 'slider_yellow', 0, 100),
				channel('k', 'slider_black', 0, 100)
			];
		case 'lab':
			return [
				channel('labL', 'slider_lab_l', 0, 100),
				channel('labA', 'slider_lab_a', -128, 127, true),
				channel('labB', 'slider_lab_b', -128, 127, true)
			];
	}
}

function clean(value: number): number {
	return value === 0 ? 0 : value;
}

export function hexToPickerChannels(hex: string, format: PickerColorFormat): PickerChannelValues {
	switch (format) {
		case 'hex':
			return {};
		case 'hsb': {
			const { h, s, v } = hexToHsv(hex);
			return { h: clean(Math.round(h)), s: clean(Math.round(s)), v: clean(Math.round(v)) };
		}
		case 'hsl': {
			const { h, s, l } = hexToHsl(hex);
			return { h: clean(Math.round(h)), s: clean(Math.round(s)), l: clean(Math.round(l)) };
		}
		case 'rgb': {
			const { r, g, b } = hexToRgb(hex);
			return { r: Math.round(r), g: Math.round(g), b: Math.round(b) };
		}
		case 'cmyk': {
			const { c, m, y, k } = hexToCmyk(hex);
			return { c, m, y, k };
		}
		case 'lab': {
			const [l, a, b] = hexToLab(hex);
			return { labL: clean(Math.round(l)), labA: clean(Math.round(a)), labB: clean(Math.round(b)) };
		}
	}
}

function clampChannel(spec: PickerChannel, values: PickerChannelValues): number {
	const raw = values[spec.id];
	const value = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
	return clean(clamp(Math.round(value), spec.min, spec.max));
}

export function pickerChannelsToHex(
	format: PickerColorFormat,
	values: PickerChannelValues
): string {
	const channels = pickerChannels(format);
	const read = (id: PickerChannelId): number => {
		const spec = channels.find((item) => item.id === id);
		if (!spec) return 0;
		return clampChannel(spec, values);
	};
	switch (format) {
		case 'hex':
			return '000000';
		case 'hsb':
			return hsvToHex({ h: read('h'), s: read('s'), v: read('v') });
		case 'hsl':
			return hslToHex({ h: read('h'), s: read('s'), l: read('l') });
		case 'rgb':
			return rgbToHex({ r: read('r'), g: read('g'), b: read('b') });
		case 'cmyk':
			return cmykToHex({ c: read('c'), m: read('m'), y: read('y'), k: read('k') });
		case 'lab':
			return labToHex([read('labL'), read('labA'), read('labB')]);
	}
}

const HUE_STOPS = 13;

/**
 * Colour stops for a picker channel slider: vary only the edited channel
 * across its range while holding the other channels at the current colour.
 * Hue samples the full wheel at the current saturation/brightness.
 */
export function channelTrackStops(
	hex: string,
	format: PickerColorFormat,
	channelId: PickerChannelId
): string[] {
	const channels = pickerChannels(format);
	const spec = channels.find((item) => item.id === channelId);
	if (!spec) return [];
	const base = hexToPickerChannels(hex, format);
	if (spec.id === 'h') {
		return Array.from(
			{ length: HUE_STOPS },
			(_, index) =>
				`#${pickerChannelsToHex(format, { ...base, h: (360 * index) / (HUE_STOPS - 1) })}`
		);
	}
	return [spec.min, spec.max].map(
		(value) => `#${pickerChannelsToHex(format, { ...base, [spec.id]: value })}`
	);
}

function bounded(s: number, v: number): Sv {
	return { s: clamp(s, 0, 100), v: clamp(v, 0, 100) };
}

export function padSvFromPoint(
	{ x, y }: { x: number; y: number },
	{ left, top, width, height }: { left: number; top: number; width: number; height: number }
): Sv {
	return bounded((100 * (x - left)) / width, 100 - (100 * (y - top)) / height);
}

export function padSvFromKey({ s, v }: Sv, key: string, shift: boolean): Sv | null {
	const step = shift ? PAD_SHIFT_STEP : PAD_KEY_STEP;
	switch (key) {
		case 'ArrowLeft':
			return bounded(s - step, v);
		case 'ArrowRight':
			return bounded(s + step, v);
		case 'ArrowUp':
			return bounded(s, v + step);
		case 'ArrowDown':
			return bounded(s, v - step);
		default:
			return null;
	}
}

export function padHandlePosition({ s, v }: Sv) {
	return { left: `${s}%`, top: `${100 - v}%` };
}

export function pickerHueHex({ h }: Hsv) {
	return `#${hsvToHex({ h, s: 100, v: 100 })}`;
}
