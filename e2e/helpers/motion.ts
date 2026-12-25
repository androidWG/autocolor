import type { Locator, Page } from '@playwright/test';

export const MOTION_TIMINGS = {
	fill: { property: 'fill', duration: '0.3s' },
	splitLabel: { animationName: 'motion-fade-in', duration: '0.15s' },
	originalOpacity: { property: 'opacity', duration: '0.3s' },
	tweakPreview: { animationName: 'motion-tweak-preview-in', duration: '0.3s' },
	contrastArrow: { animationName: 'motion-rise-in', duration: '0.4s' },
	contrastMidTime: 210,
	contrastEnter: {
		viewName: 'motion-fade-in',
		viewDuration: '0.4s',
		previews: [
			{
				preview: 'title',
				name: 'motion-slide-in-top, motion-fade-in',
				duration: '0.48s, 0.32s',
				delay: '0s, 0s'
			},
			{
				preview: 'body',
				name: 'motion-slide-in-top, motion-fade-in',
				duration: '0.48s, 0.32s',
				delay: '0.06s, 0.06s'
			},
			{
				preview: 'ui',
				name: 'motion-slide-in-top, motion-fade-in',
				duration: '0.48s, 0.32s',
				delay: '0.1s, 0.1s'
			}
		],
		tagCount: 10,
		tagNames: ['motion-fade-in, motion-tag-rise, motion-tag-scale, motion-tag-rotate'],
		tagDuration: '0.32s, 0.8s, 0.64s, 0.72s',
		statCount: 8,
		statName: 'motion-focus-swipe',
		statDelay: '0.05s',
		codeCount: 2,
		codeName: 'motion-contrast-code-fade'
	}
} as const;

export async function nextFrame(page: Page): Promise<void> {
	await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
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
