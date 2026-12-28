export function splitComputedList(value: string): string[] {
	const parts: string[] = [];
	let depth = 0;
	let current = '';
	for (const char of value) {
		if (char === '(') depth += 1;
		if (char === ')') depth -= 1;
		if (char === ',' && depth === 0) {
			parts.push(current.trim());
			current = '';
		} else {
			current += char;
		}
	}
	parts.push(current.trim());
	return parts;
}

export interface ComputedTransition {
	seconds: number;
	delaySeconds: number;
	ms: number;
	delayMs: number;
	timing: string;
	properties: string[];
}

export function transitionFor(element: Element, property: string): ComputedTransition | null {
	const style = getComputedStyle(element);
	const properties = splitComputedList(style.transitionProperty);
	const durations = splitComputedList(style.transitionDuration);
	const delays = splitComputedList(style.transitionDelay);
	const timings = splitComputedList(style.transitionTimingFunction);
	const index = properties.indexOf(property);
	if (index === -1) return null;
	const seconds = Number.parseFloat(durations[index] ?? '0s');
	const delaySeconds = Number.parseFloat(delays[index] ?? '0s');
	return {
		seconds,
		delaySeconds,
		ms: seconds * 1000,
		delayMs: delaySeconds * 1000,
		timing: timings[index] ?? '',
		properties
	};
}

export function elementTransitionSpanMs(element: Element): number {
	const style = getComputedStyle(element);
	const durations = splitComputedList(style.transitionDuration).map(
		(part) => Number.parseFloat(part) * 1000
	);
	const delays = splitComputedList(style.transitionDelay).map(
		(part) => Number.parseFloat(part) * 1000
	);
	return Math.max(0, ...durations.map((duration, index) => duration + (delays[index] ?? 0)));
}

export function nextAnimationFrame(): Promise<void> {
	return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}
