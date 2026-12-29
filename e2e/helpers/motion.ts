import { expect, type Locator, type Page } from '@playwright/test';

export const MOTION_TIMINGS = {
	fill: { property: 'fill', duration: '0.3s' },
	splitLabel: { animationName: 'motion-fade-in', duration: '0.15s' },
	originalOpacity: { property: 'opacity', duration: '0.3s' },
	tweakPreview: { animationName: 'motion-tweak-preview-in', duration: '0.3s' },
	contrastArrow: { animationName: 'motion-rise-in', duration: '0.3s' },
	contrastMidTime: 140,
	contrastEnter: {
		viewName: 'motion-fade-in',
		viewDuration: '0.3s',
		previews: [
			{
				preview: 'title',
				name: 'motion-slide-in-top, motion-fade-in',
				duration: '0.36s, 0.24s',
				delay: '0s, 0s'
			},
			{
				preview: 'body',
				name: 'motion-slide-in-top, motion-fade-in',
				duration: '0.36s, 0.24s',
				delay: '0.04s, 0.04s'
			},
			{
				preview: 'ui',
				name: 'motion-slide-in-top, motion-fade-in',
				duration: '0.36s, 0.24s',
				delay: '0.07s, 0.07s'
			}
		],
		tagCount: 10,
		tagNames: ['motion-fade-in, motion-tag-rise, motion-tag-scale, motion-tag-rotate'],
		tagDuration: '0.14s, 0.3s, 0.26s, 0.3s',
		statCount: 8,
		statName: 'motion-focus-swipe',
		statDelay: '0.03s',
		codeCount: 2,
		codeName: 'motion-contrast-code-fade'
	}
} as const;

export async function nextFrame(page: Page): Promise<void> {
	await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
}

/** Wait until no rolling number in scope is moving and at least one rests on DOM text. */
export async function settleRolling(scope: Locator): Promise<void> {
	await expect(scope.locator('[data-rolling-state="moving"]')).toHaveCount(0);
	await expect(scope.locator('[data-rolling-state="resting"]').first()).toBeAttached();
}

/** Current rolling state of a rolling-number root, or null when absent. */
export async function rollingStateOf(locator: Locator): Promise<string | null> {
	return locator.getAttribute('data-rolling-state');
}

/** Wait for fonts and two animation frames so rolling numbers finish first-render setup. */
export async function rollingReady(page: Page): Promise<void> {
	await page.evaluate(() => document.fonts.ready);
	await nextFrame(page);
	await nextFrame(page);
}

export async function pauseAnimationsAt(scope: Locator, at: number): Promise<void> {
	await scope.evaluateAll((elements, time) => {
		const seen = new Set<Animation>();
		for (const element of elements) {
			for (const animation of element.getAnimations({ subtree: true })) seen.add(animation);
		}
		for (const animation of seen) {
			animation.pause();
			animation.currentTime = time;
		}
	}, at);
}

export async function resumeAnimations(scope: Locator): Promise<void> {
	await scope.evaluateAll((elements) => {
		const seen = new Set<Animation>();
		for (const element of elements) {
			for (const animation of element.getAnimations({ subtree: true })) seen.add(animation);
		}
		for (const animation of seen) animation.play();
	});
}

export async function countAnimations(scope: Locator): Promise<number> {
	return scope.evaluateAll((elements) =>
		elements.reduce((count, element) => count + element.getAnimations().length, 0)
	);
}

export async function settleAnimations(scope: Locator): Promise<void> {
	await scope.evaluateAll(async (elements) => {
		const seen = new Set<Animation>();
		for (const element of elements) {
			for (const animation of element.getAnimations({ subtree: true })) seen.add(animation);
		}
		await Promise.all(Array.from(seen).map((animation) => animation.finished.catch(() => {})));
	});
}

/**
 * Hover a swatch card and wait for its Actions stack to finish rising into place.
 * Starting a pointer drag while the 400ms entrance animation is still moving the
 * grip lets the press point slide off it before the drag gesture starts.
 */
export async function hoverWithSettledActions(card: Locator): Promise<void> {
	await card.hover();
	const actions = card.locator('.material-swatch-actions');
	await expect(actions).toHaveAttribute('data-actions-state', 'open');
	await settleAnimations(actions);
}

export interface E2ETransition {
	property: string;
	durationMs: number;
	delayMs: number;
	timing: string;
}

export interface RawTransitions {
	properties: string;
	durations: string;
	delays: string;
	timings: string;
}

function splitCssList(value: string): string[] {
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

export function parseTransitions(raw: RawTransitions): E2ETransition[] {
	const properties = splitCssList(raw.properties);
	const durations = splitCssList(raw.durations);
	const delays = splitCssList(raw.delays);
	const timings = splitCssList(raw.timings);
	return properties.map((property, index) => ({
		property,
		durationMs: Number.parseFloat(durations[index] ?? '0s') * 1000,
		delayMs: Number.parseFloat(delays[index] ?? '0s') * 1000,
		timing: timings[index] ?? ''
	}));
}

export async function transitionsOf(locator: Locator): Promise<E2ETransition[]> {
	return parseTransitions(await locator.evaluate(transitionStylesOf));
}

/** Serialised computed transition lists for a node, safe to call inside page scripts. */
export function transitionStylesOf(element: Element): RawTransitions {
	const style = getComputedStyle(element);
	return {
		properties: style.transitionProperty,
		durations: style.transitionDuration,
		delays: style.transitionDelay,
		timings: style.transitionTimingFunction
	};
}

export function transitionFor(transitions: E2ETransition[], property: string): E2ETransition {
	const transition = transitions.find((entry) => entry.property === property);
	if (!transition) throw new Error(`Missing transition for ${property}`);
	return transition;
}

export function transitionEndMs(transitions: E2ETransition[]): number {
	return Math.max(0, ...transitions.map((entry) => entry.durationMs + entry.delayMs));
}

export function zeroTransitionDurations(transitions: E2ETransition[]): boolean {
	return transitions.every((entry) => entry.durationMs === 0);
}
