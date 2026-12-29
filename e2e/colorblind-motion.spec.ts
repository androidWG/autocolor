import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import { readStored, seed } from './helpers/state';
import {
	MOTION_TIMINGS,
	countAnimations,
	nextFrame,
	pauseAnimationsAt,
	resumeAnimations,
	settleAnimations
} from './helpers/motion';

const BASE_COLOURS = ['2274a5', 'e7eb90', '632b30'];
const BASE_LOCKS = [true, false, false];
const SEQUENCE_CAP_MS = 450;

interface RollingTransition {
	state: string;
	at: number;
}

async function pinSimulatedCode(card: Locator): Promise<void> {
	await card.locator('[data-split-part="simulated"] .material-color-code').evaluate((element) => {
		const target = window as unknown as { __splitCode?: Element; __splitRoot?: Element };
		target.__splitCode = element;
		target.__splitRoot = element.querySelector('.rolling-number') ?? undefined;
	});
}

async function observeRolling(card: Locator): Promise<void> {
	await card.locator('[data-split-part="simulated"] .rolling-number').evaluate((element) => {
		const record: RollingTransition[] = [];
		(window as unknown as { __splitRolling?: RollingTransition[] }).__splitRolling = record;
		const observer = new MutationObserver(() => {
			const state = (element as HTMLElement).dataset.rollingState;
			if (state) record.push({ state, at: performance.now() });
		});
		observer.observe(element, {
			attributes: true,
			attributeFilter: ['data-rolling-state']
		});
	});
}

async function rollingTransitions(page: Page): Promise<RollingTransition[]> {
	return page.evaluate(
		() => (window as unknown as { __splitRolling?: RollingTransition[] }).__splitRolling ?? []
	);
}

async function splitAnimationCount(page: Page): Promise<number> {
	return countAnimations(
		page.locator('.motion-split-fill, .motion-split-label, [data-split-part]')
	);
}

async function seedSplit(page: Page, overrides: Record<string, unknown> = {}) {
	await seed(page, {
		colours: BASE_COLOURS,
		locked: BASE_LOCKS,
		activeView: 'split',
		...overrides
	});
	await page.goto('/');
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(
		((overrides.colours as string[] | undefined) ?? BASE_COLOURS).length
	);
	await page.evaluate(() => document.fonts.ready);
	await expect.poll(() => splitAnimationCount(page)).toBe(0);
}

async function animatedProperties(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const properties: string[] = [];
		for (const animation of document.getAnimations()) {
			const effect = animation.effect;
			if (!(effect instanceof KeyframeEffect)) continue;
			for (const frame of effect.getKeyframes()) properties.push(...Object.keys(frame));
		}
		return properties;
	});
}

async function selectFilter(page: Page, current: string, next: string) {
	await page.getByRole('button', { name: `Color blindness type ${current}` }).click();
	const menu = page.getByRole('menu');
	await expect(menu).toBeVisible();
	await menu.getByRole('menuitemradio', { name: next }).click();
	await expect(page.getByRole('button', { name: `Color blindness type ${next}` })).toBeVisible();
}

test('filter changes animate split fills and roll labels in place, retarget mid-flight, and never animate backdrop blur', async ({
	page
}) => {
	await seedSplit(page);
	const card = page.locator('#palette [role="listitem"]').first();
	const paths = card.locator('.motion-split-fill');
	await expect(paths).toHaveCount(2);
	await pinSimulatedCode(card);
	await observeRolling(card);

	const initial = await card.evaluate((element) => {
		const [top, bottom] = Array.from(
			element.querySelectorAll<SVGPathElement>('.motion-split-fill')
		);
		const simulatedLabel = element.querySelector<HTMLElement>(
			'[data-split-part="simulated"] .material-color-code'
		)!;
		const style = getComputedStyle(bottom);
		const labelStyle = getComputedStyle(simulatedLabel);
		return {
			topFill: getComputedStyle(top).fill,
			bottomFill: style.fill,
			property: style.transitionProperty,
			duration: style.transitionDuration,
			filter: style.filter,
			labelName: labelStyle.animationName,
			labelDuration: labelStyle.animationDuration,
			labelOpacity: labelStyle.opacity
		};
	});
	expect(initial).toEqual({
		topFill: 'rgb(34, 116, 165)',
		bottomFill: 'rgb(93, 111, 168)',
		property: MOTION_TIMINGS.fill.property,
		duration: MOTION_TIMINGS.fill.duration,
		filter: 'none',
		labelName: MOTION_TIMINGS.splitLabel.animationName,
		labelDuration: MOTION_TIMINGS.splitLabel.duration,
		labelOpacity: '1'
	});
	expect(initial.property).not.toContain('backdrop-filter');

	// Filter change: pause the fill transition mid-flight while the same code rolls in place.
	await page.getByRole('button', { name: 'Color blindness type Protanopia' }).click();
	const menu = page.getByRole('menu');
	await expect(menu).toBeVisible();
	await menu.getByRole('menuitemradio', { name: 'Deuteranopia' }).click();
	await nextFrame(page);
	await pauseAnimationsAt(card, 60);
	const mid = await card.evaluate((element) => {
		const [top, bottom] = Array.from(
			element.querySelectorAll<SVGPathElement>('.motion-split-fill')
		);
		const simulatedLabel = element.querySelector<HTMLElement>(
			'[data-split-part="simulated"] .material-color-code'
		)!;
		const target = window as unknown as { __splitCode?: Element; __splitRoot?: Element };
		return {
			topFill: getComputedStyle(top).fill,
			bottomFill: getComputedStyle(bottom).fill,
			labelText: simulatedLabel.textContent?.trim(),
			labelOpacity: Number(getComputedStyle(simulatedLabel).opacity),
			labelFadeActive: simulatedLabel
				.getAnimations()
				.some(
					(animation) =>
						'animationName' in animation &&
						(animation as CSSAnimation).animationName === MOTION_TIMINGS.splitLabel.animationName
				),
			codeSame: simulatedLabel === target.__splitCode,
			rootSame: simulatedLabel.querySelector('.rolling-number') === target.__splitRoot
		};
	});
	expect(mid.topFill).toBe('rgb(34, 116, 165)');
	expect(mid.bottomFill).not.toBe('rgb(93, 111, 168)');
	expect(mid.bottomFill).not.toBe('rgb(75, 95, 164)');
	expect(mid.bottomFill).toMatch(/^rgb\(/);
	expect(mid.labelText).toBe('4B5FA4');
	expect(mid.labelOpacity).toBe(1);
	expect(mid.labelFadeActive).toBe(false);
	expect(mid.codeSame).toBe(true);
	expect(mid.rootSame).toBe(true);
	expect((await animatedProperties(page)).some((name) => /backdrop/i.test(name))).toBe(false);
	await resumeAnimations(card);
	await expect
		.poll(() => paths.nth(1).evaluate((element) => getComputedStyle(element).fill))
		.toBe('rgb(75, 95, 164)');
	await expect(paths.nth(1)).toHaveAttribute('fill', '#4b5fa4');
	await expect(card.locator('[data-split-part="simulated"] .material-color-code')).toHaveText(
		'4B5FA4'
	);
	await expect
		.poll(() =>
			card
				.locator('[data-split-part="simulated"] .material-color-code')
				.evaluate((element) => getComputedStyle(element).opacity)
		)
		.toBe('1');
	await expect
		.poll(() => rollingTransitions(page))
		.toEqual([
			expect.objectContaining({ state: 'moving' }),
			expect.objectContaining({ state: 'resting' })
		]);
	const filterRoll = await rollingTransitions(page);
	expect(filterRoll[1].at - filterRoll[0].at).toBeLessThanOrEqual(SEQUENCE_CAP_MS);

	// Rapid switch while a transition is paused retargets and settles with no stale state.
	await selectFilter(page, 'Deuteranopia', 'Tritanopia');
	await nextFrame(page);
	await pauseAnimationsAt(card, 100);
	const interrupted = await paths.nth(1).evaluate((element) => getComputedStyle(element).fill);
	expect(interrupted).not.toBe('rgb(75, 95, 164)');
	expect(interrupted).not.toBe('rgb(4, 130, 131)');
	await selectFilter(page, 'Tritanopia', 'Protanopia');
	await nextFrame(page);
	await pauseAnimationsAt(card, 100);
	const retargeted = await paths.nth(1).evaluate((element) => getComputedStyle(element).fill);
	expect(retargeted).not.toBe('rgb(93, 111, 168)');
	await resumeAnimations(card);
	await expect
		.poll(() => paths.nth(1).evaluate((element) => getComputedStyle(element).fill))
		.toBe('rgb(93, 111, 168)');
	await expect(paths.nth(1)).toHaveAttribute('fill', '#5d6fa8');
	await expect(card.locator('[data-split-part="simulated"] .material-color-code')).toHaveText(
		'5D6FA8'
	);
	await expect
		.poll(() =>
			card
				.locator('[data-split-part="simulated"] .material-color-code')
				.evaluate((element) => getComputedStyle(element).opacity)
		)
		.toBe('1');
	const persistedIdentity = await card.evaluate((element) => {
		const simulatedLabel = element.querySelector<HTMLElement>(
			'[data-split-part="simulated"] .material-color-code'
		)!;
		const target = window as unknown as { __splitCode?: Element; __splitRoot?: Element };
		return {
			codeSame: simulatedLabel === target.__splitCode,
			rootSame: simulatedLabel.querySelector('.rolling-number') === target.__splitRoot
		};
	});
	expect(persistedIdentity).toEqual({ codeSame: true, rootSame: true });
	await expect
		.poll(() =>
			card
				.locator('[data-split-part="simulated"] .rolling-number')
				.getAttribute('data-rolling-state')
		)
		.toBe('resting');
	await expect.poll(() => splitAnimationCount(page)).toBe(0);

	// Palette and lock state stay display-only through the animation.
	const stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.locked).toEqual(BASE_LOCKS);
});

test('split hover controls animate reversibly while both codes stay visible and the top code restacks', async ({
	page
}) => {
	await seedSplit(page);
	const cards = page.locator('#palette [role="listitem"]');
	const lockedCard = cards.nth(0);
	const lockedControls = lockedCard.locator('.material-swatch-controls');
	const lockedOriginal = lockedCard.locator('[data-split-part="original"]');
	const lockedSimulated = lockedCard.locator('[data-split-part="simulated"]');

	await expect(lockedOriginal).toHaveCSS(
		'transition-property',
		MOTION_TIMINGS.originalOpacity.property
	);
	await expect(lockedOriginal).toHaveCSS(
		'transition-duration',
		MOTION_TIMINGS.originalOpacity.duration
	);
	await settleAnimations(lockedCard);
	const cardBox = (await lockedCard.boundingBox())!;
	const restBox = (await lockedControls.boundingBox())!;
	const restTop = restBox.y - cardBox.y;
	await lockedCard.hover();
	await expect(lockedControls).toHaveAttribute('data-controls-state', 'open');
	await pauseAnimationsAt(lockedCard, 120);
	const opening = await lockedCard.evaluate((element) => {
		const controls = element.querySelector<HTMLElement>('.material-swatch-controls')!;
		const original = element.querySelector<HTMLElement>('[data-split-part="original"]')!;
		const box = controls.getBoundingClientRect();
		const style = getComputedStyle(controls);
		return {
			width: box.width,
			height: box.height,
			top: box.top - element.getBoundingClientRect().top,
			backdrop: style.backdropFilter,
			transitionProperty: style.transitionProperty,
			transitionDuration: style.transitionDuration,
			originalVisibility: getComputedStyle(original).visibility,
			originalOpacity: getComputedStyle(original).opacity,
			originalPosition: getComputedStyle(original).position
		};
	});
	expect(opening.width).toBeGreaterThan(restBox.width);
	expect(opening.height).toBeGreaterThan(restBox.height);
	expect(opening.top).toBeLessThan(restTop);
	expect(opening.backdrop).toContain('blur(16px)');
	expect(opening.transitionProperty).not.toContain('backdrop-filter');
	expect(
		opening.transitionDuration
			.split(',')
			.map((part) => Number.parseFloat(part))
			.every((value) => value <= 0.4)
	).toBe(true);
	expect(opening.originalVisibility).toBe('visible');
	expect(opening.originalOpacity).toBe('1');
	expect(opening.originalPosition).toBe('relative');
	expect((await animatedProperties(page)).some((name) => /backdrop/i.test(name))).toBe(false);
	await resumeAnimations(lockedCard);
	await settleAnimations(lockedCard);
	const openBox = (await lockedControls.boundingBox())!;
	const openTop = openBox.y - cardBox.y;
	expect(opening.width).toBeLessThan(openBox.width);
	expect(opening.height).toBeLessThan(openBox.height);
	expect(opening.top).toBeGreaterThan(openTop);
	await expect(lockedOriginal).toHaveCSS('visibility', 'visible');
	await expect(lockedOriginal).toHaveCSS('position', 'relative');
	await expect(lockedSimulated).toHaveCSS('visibility', 'visible');
	await expect
		.poll(async () => {
			const controlsBox = (await lockedControls.boundingBox())!;
			const originalBox = (await lockedOriginal.boundingBox())!;
			return Math.round(originalBox.y - (controlsBox.y + controlsBox.height));
		})
		.toBe(24);

	await page.mouse.move(5, 5);
	await expect(lockedControls).toHaveAttribute('data-controls-state', 'locked-rest');
	await pauseAnimationsAt(lockedCard, 150);
	const closing = await lockedCard.evaluate((element) => {
		const controls = element.querySelector<HTMLElement>('.material-swatch-controls')!;
		const original = element.querySelector<HTMLElement>('[data-split-part="original"]')!;
		const box = controls.getBoundingClientRect();
		return {
			width: box.width,
			height: box.height,
			originalVisibility: getComputedStyle(original).visibility,
			originalOpacity: Number(getComputedStyle(original).opacity)
		};
	});
	expect(closing.width).toBeGreaterThan(restBox.width);
	expect(closing.width).toBeLessThan(openBox.width);
	expect(closing.height).toBeGreaterThan(restBox.height);
	expect(closing.height).toBeLessThan(openBox.height);
	expect(closing.originalVisibility).toBe('visible');
	expect(closing.originalOpacity).toBe(1);
	await resumeAnimations(lockedCard);
	await settleAnimations(lockedCard);
	const closedBox = (await lockedControls.boundingBox())!;
	expect(closedBox.height).toBeCloseTo(restBox.height, 0);
	expect(closedBox.width).toBeCloseTo(restBox.width, 0);
	await expect(lockedOriginal).toHaveCSS('position', 'static');
	await expect
		.poll(() => lockedOriginal.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('1');
	await expect.poll(() => splitAnimationCount(page)).toBe(0);

	// Unlocked card: hidden Controls fade in and out while both split codes remain visible.
	const unlockedCard = cards.nth(1);
	const unlockedControls = unlockedCard.locator('.material-swatch-controls');
	const unlockedOriginal = unlockedCard.locator('[data-split-part="original"]');
	const unlockedSimulated = unlockedCard.locator('[data-split-part="simulated"]');
	await expect(unlockedControls).toHaveAttribute('data-controls-state', 'hidden');
	await unlockedCard.hover();
	await expect(unlockedControls).toHaveAttribute('data-controls-state', 'open');
	await pauseAnimationsAt(unlockedCard, 120);
	const fadingIn = await unlockedControls.evaluate((element) => ({
		opacity: Number(getComputedStyle(element).opacity),
		backdrop: getComputedStyle(element).backdropFilter
	}));
	expect(fadingIn.opacity).toBeGreaterThan(0);
	expect(fadingIn.opacity).toBeLessThan(1);
	expect(fadingIn.backdrop).toContain('blur(16px)');
	await expect(unlockedOriginal).toHaveCSS('visibility', 'visible');
	await expect(unlockedOriginal).toHaveCSS('position', 'relative');
	await expect(unlockedSimulated).toHaveCSS('visibility', 'visible');
	expect(await unlockedOriginal.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	await resumeAnimations(unlockedCard);
	await expect
		.poll(() => unlockedControls.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('1');

	await page.mouse.move(5, 5);
	await expect(unlockedControls).toHaveAttribute('data-controls-state', 'hidden');
	await pauseAnimationsAt(unlockedCard, 120);
	const fadingOut = await unlockedCard.evaluate((element) => {
		const controls = element.querySelector<HTMLElement>('.material-swatch-controls')!;
		const original = element.querySelector<HTMLElement>('[data-split-part="original"]')!;
		return {
			controlsOpacity: Number(getComputedStyle(controls).opacity),
			originalVisibility: getComputedStyle(original).visibility,
			originalOpacity: Number(getComputedStyle(original).opacity)
		};
	});
	expect(fadingOut.controlsOpacity).toBeGreaterThan(0);
	expect(fadingOut.controlsOpacity).toBeLessThan(1);
	expect(fadingOut.originalVisibility).toBe('visible');
	expect(fadingOut.originalOpacity).toBe(1);
	await resumeAnimations(unlockedCard);
	await expect
		.poll(() => unlockedControls.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('0');
	await expect
		.poll(() => unlockedOriginal.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('1');
	await expect(unlockedOriginal).toHaveCSS('position', 'static');
	await expect(unlockedOriginal).toHaveCSS('visibility', 'visible');
	await expect.poll(() => splitAnimationCount(page)).toBe(0);
});

test('split picker hides the top color code while the bottom code stays visible and copyable', async ({
	page
}) => {
	await seedSplit(page);
	const card = page.locator('#palette [role="listitem"]').first();
	await card.hover({ position: { x: 20, y: 220 } });
	await card.getByRole('button', { name: 'Edit' }).click();
	await expect(card).toHaveAttribute('data-picker-open', 'true');
	const original = card.locator('[data-split-part="original"]');
	const simulated = card.locator('[data-split-part="simulated"]');
	await expect(original).toHaveCSS('visibility', 'hidden');
	await expect(original).toHaveCSS('opacity', '0');
	await expect(original).toHaveCSS('transition-duration', '0s');
	await expect(simulated).toHaveCSS('visibility', 'visible');
	await expect(simulated).toHaveCSS('opacity', '1');
	const middleClose = card.getByRole('button', { name: 'Close colour picker' });
	await middleClose.click();
	await expect(card).not.toHaveAttribute('data-picker-open', /.*/);
	await nextFrame(page);
	await pauseAnimationsAt(card, 150);
	const midReveal = await card.evaluate((element) => {
		const [top, bottom] = Array.from(element.querySelectorAll<HTMLElement>('[data-split-part]'));
		return {
			topVisibility: getComputedStyle(top).visibility,
			bottomVisibility: getComputedStyle(bottom).visibility,
			topOpacity: Number(getComputedStyle(top).opacity),
			bottomOpacity: Number(getComputedStyle(bottom).opacity)
		};
	});
	expect(midReveal.topVisibility).toBe('visible');
	expect(midReveal.bottomVisibility).toBe('visible');
	expect(midReveal.topOpacity).toBeGreaterThan(0);
	expect(midReveal.topOpacity).toBeLessThan(1);
	expect(midReveal.bottomOpacity).toBe(1);
	await resumeAnimations(card);
	await settleAnimations(card);
	for (const part of [original, simulated]) {
		await expect(part).toHaveCSS('visibility', 'visible');
		await expect(part).toHaveCSS('opacity', '1');
	}
	await expect.poll(() => splitAnimationCount(page)).toBe(0);
});

test('reduced motion snaps split fills, labels and hover controls without animations', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedSplit(page);
	const card = page.locator('#palette [role="listitem"]').first();
	const controls = card.locator('.material-swatch-controls');
	const original = card.locator('[data-split-part="original"]');
	const bottomPath = card.locator('.motion-split-fill').nth(1);
	await settleAnimations(card);
	const restBox = (await controls.boundingBox())!;

	expect(
		await bottomPath.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	await selectFilter(page, 'Protanopia', 'Deuteranopia');
	expect(
		await bottomPath.evaluate((element) => ({
			fill: getComputedStyle(element).fill,
			animations: element.getAnimations().length
		}))
	).toEqual({ fill: 'rgb(75, 95, 164)', animations: 0 });
	await expect(bottomPath).toHaveAttribute('fill', '#4b5fa4');
	const simulatedLabel = card.locator('[data-split-part="simulated"] .material-color-code');
	await expect(simulatedLabel).toHaveText('4B5FA4');
	expect(
		await simulatedLabel.evaluate((element) => {
			const style = getComputedStyle(element);
			return { name: style.animationName, opacity: style.opacity };
		})
	).toEqual({ name: 'none', opacity: '1' });

	await card.hover();
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect(original).toHaveCSS('visibility', 'visible');
	await expect(original).toHaveCSS('position', 'relative');
	expect(await original.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	expect(
		await controls.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	expect((await controls.boundingBox())!.height).toBeGreaterThan(restBox.height);
	await page.mouse.move(5, 5);
	await expect(controls).toHaveAttribute('data-controls-state', 'locked-rest');
	await expect(original).toHaveCSS('visibility', 'visible');
	await expect(original).toHaveCSS('position', 'static');
	expect(await original.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	expect((await controls.boundingBox())!.height).toBeCloseTo(restBox.height, 0);
	await expect.poll(() => splitAnimationCount(page)).toBe(0);
});

test('manual reduce-motion attribute snaps split fills, labels and hover controls without animations', async ({
	page
}) => {
	await seedSplit(page);
	await page.evaluate(() => {
		document.documentElement.dataset.reduceMotion = 'true';
	});
	const card = page.locator('#palette [role="listitem"]').first();
	const controls = card.locator('.material-swatch-controls');
	const original = card.locator('[data-split-part="original"]');
	const bottomPath = card.locator('.motion-split-fill').nth(1);

	await selectFilter(page, 'Protanopia', 'Achromatopsia');
	expect(
		await bottomPath.evaluate((element) => ({
			fill: getComputedStyle(element).fill,
			duration: getComputedStyle(element).transitionDuration,
			animations: element.getAnimations().length
		}))
	).toEqual({ fill: 'rgb(102, 102, 102)', duration: '0s', animations: 0 });
	await expect(bottomPath).toHaveAttribute('fill', '#666666');
	const simulatedLabel = card.locator('[data-split-part="simulated"] .material-color-code');
	await expect(simulatedLabel).toHaveText('666666');
	expect(
		await simulatedLabel.evaluate((element) => {
			const style = getComputedStyle(element);
			return { name: style.animationName, opacity: style.opacity };
		})
	).toEqual({ name: 'none', opacity: '1' });

	await card.hover();
	await expect(controls).toHaveAttribute('data-controls-state', 'open');
	await expect(original).toHaveCSS('visibility', 'visible');
	expect(await original.evaluate((element) => getComputedStyle(element).position)).toBe('relative');
	await page.mouse.move(5, 5);
	await expect(controls).toHaveAttribute('data-controls-state', 'locked-rest');
	await expect(original).toHaveCSS('visibility', 'visible');
	await expect(original).toHaveCSS('position', 'static');
	expect(await original.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	expect(await original.evaluate((element) => element.getAnimations().length)).toBe(0);
	await expect.poll(() => splitAnimationCount(page)).toBe(0);
});
