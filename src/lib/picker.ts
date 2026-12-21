import { hsvToHex, type Hsv } from './color';
import { clamp } from './stats';

export const PICKER_VARIANTS = ['hex', 'sliders'] as const;
export type PickerVariant = (typeof PICKER_VARIANTS)[number];
export const PAD_KEY_STEP = 1;
export const PAD_SHIFT_STEP = 10;
type Sv = Pick<Hsv, 's' | 'v'>;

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
