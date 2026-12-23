import { clamp } from '../generate/stats';

export function parseNumericInput(
	raw: string,
	{ min, max }: { min: number; max: number }
): number | null {
	const text = raw.trim();
	if (!(min < 0 ? /^-?\d+$/ : /^\d+$/).test(text)) return null;
	return clamp(Number(text), min, max) || 0;
}

export function formatNumericInput(value: number, signed: boolean): string {
	return String(Math.round(signed ? value : Math.max(0, value)));
}
