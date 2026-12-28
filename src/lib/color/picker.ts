import {
	cmykToHex,
	hexToHsl,
	hexToHsv,
	hexToPickerLab,
	hexToRgb,
	hslToHex,
	hsvToHex,
	pickerLabToHex,
	rgbToHex,
	type Cmyk,
	type Hsv,
	type PickerColorFormat
} from './color';
import { clamp } from '../generate/stats';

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
			return [HUE];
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

/**
 * Clamp a picker channel value to its slider range without rounding. Working
 * values keep full precision; rounding happens only at display/input bounds.
 */
export function clampPickerChannel(spec: PickerChannel, value: number): number {
	const finite = Number.isFinite(value) ? value : 0;
	return clean(clamp(finite, spec.min, spec.max));
}

/**
 * Approximate, uncalibrated device-CMYK separation (W3C CSS Color 5 §6.1).
 * This is not colour-managed CMYK: values have no ICC profile or print
 * accuracy and are used only for deterministic picker editing and copy.
 * Full precision is retained so editing one channel does not shift others.
 */
export function hexToPickerCmyk(hex: string): Cmyk {
	const { r, g, b } = hexToRgb(hex);
	const rn = clamp(r, 0, 255) / 255;
	const gn = clamp(g, 0, 255) / 255;
	const bn = clamp(b, 0, 255) / 255;
	const max = Math.max(rn, gn, bn);
	const k = 1 - max;
	if (k >= 1) return { c: 0, m: 0, y: 0, k: 100 };
	const pct = (channelValue: number) => clean(((1 - channelValue - k) / (1 - k)) * 100);
	return { c: pct(rn), m: pct(gn), y: pct(bn), k: clean(k * 100) };
}

/** Seed picker working channels from an emitted colour without rounding. */
export function hexToPickerChannels(hex: string, format: PickerColorFormat): PickerChannelValues {
	switch (format) {
		case 'hex': {
			const { h, s, v } = hexToHsv(hex);
			// Hex exposes only Hue as a visible channel; saturation and brightness
			// stay as hidden working channels so hue edits preserve the colour.
			return { h: clean(h), s: clean(s), v: clean(v) };
		}
		case 'hsb': {
			const { h, s, v } = hexToHsv(hex);
			return { h: clean(h), s: clean(s), v: clean(v) };
		}
		case 'hsl': {
			const { h, s, l } = hexToHsl(hex);
			return { h: clean(h), s: clean(s), l: clean(l) };
		}
		case 'rgb': {
			const { r, g, b } = hexToRgb(hex);
			return { r: clean(r), g: clean(g), b: clean(b) };
		}
		case 'cmyk': {
			const { c, m, y, k } = hexToPickerCmyk(hex);
			return { c, m, y, k };
		}
		case 'lab': {
			const [l, a, b] = hexToPickerLab(hex);
			return { labL: clean(l), labA: clean(a), labB: clean(b) };
		}
	}
}

/** Round working channels to the integer values shown in picker fields. */
export function displayPickerChannels(
	format: PickerColorFormat,
	values: PickerChannelValues
): PickerChannelValues {
	const display: PickerChannelValues = {};
	for (const spec of pickerChannels(format)) {
		const raw = values[spec.id];
		const value = typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
		display[spec.id] = clean(Math.round(clamp(value, spec.min, spec.max)));
	}
	return display;
}

function channelValue(spec: PickerChannel, values: PickerChannelValues): number {
	const raw = values[spec.id];
	return clampPickerChannel(spec, typeof raw === 'number' ? raw : 0);
}

/** Emit sRGB hex from full-precision working channels (gamut-mapped). */
export function pickerChannelsToHex(
	format: PickerColorFormat,
	values: PickerChannelValues
): string {
	const channels = pickerChannels(format);
	const read = (id: PickerChannelId): number => {
		const spec = channels.find((item) => item.id === id);
		if (!spec) return 0;
		return channelValue(spec, values);
	};
	switch (format) {
		case 'hex': {
			const numeric = (id: PickerChannelId): number => {
				const raw = values[id];
				return typeof raw === 'number' && Number.isFinite(raw) ? raw : 0;
			};
			return hsvToHex({ h: numeric('h'), s: numeric('s'), v: numeric('v') });
		}
		case 'hsb':
			return hsvToHex({ h: read('h'), s: read('s'), v: read('v') });
		case 'hsl':
			return hslToHex({ h: read('h'), s: read('s'), l: read('l') });
		case 'rgb':
			return rgbToHex({ r: read('r'), g: read('g'), b: read('b') });
		case 'cmyk':
			return cmykToHex({ c: read('c'), m: read('m'), y: read('y'), k: read('k') });
		case 'lab':
			return pickerLabToHex([read('labL'), read('labA'), read('labB')]);
	}
}

const HUE_STOPS = 13;
const CHANNEL_STOPS = 11;

/**
 * Colour stops for a picker channel slider. Hue always shows the full fixed
 * rainbow independent of current saturation/brightness/lightness. Other
 * channels vary only the edited working channel across its range while
 * holding the other working values fixed.
 */
export function channelTrackStopsFromChannels(
	format: PickerColorFormat,
	values: PickerChannelValues,
	channelId: PickerChannelId
): string[] {
	const spec = pickerChannels(format).find((item) => item.id === channelId);
	if (!spec) return [];
	const base = { ...values };
	if (spec.id === 'h') {
		const sample = (h: number): string => {
			if (format === 'hsb' || format === 'hex') {
				return `#${pickerChannelsToHex(format, { ...base, h, s: 100, v: 100 })}`;
			}
			if (format === 'hsl') {
				return `#${pickerChannelsToHex(format, { ...base, h, s: 100, l: 50 })}`;
			}
			return `#${pickerChannelsToHex(format, { ...base, h })}`;
		};
		return Array.from({ length: HUE_STOPS }, (_, index) => sample((360 * index) / (HUE_STOPS - 1)));
	}
	return Array.from({ length: CHANNEL_STOPS }, (_, index) => {
		const value = spec.min + ((spec.max - spec.min) * index) / (CHANNEL_STOPS - 1);
		return `#${pickerChannelsToHex(format, { ...base, [spec.id]: value })}`;
	});
}

/** Compatibility helper seeded from a hex before delegating to working stops. */
export function channelTrackStops(
	hex: string,
	format: PickerColorFormat,
	channelId: PickerChannelId
): string[] {
	return channelTrackStopsFromChannels(format, hexToPickerChannels(hex, format), channelId);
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
