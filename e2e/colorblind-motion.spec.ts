import { expect, test, type Page } from '@playwright/test';

const STORAGE_KEY = 'autocolor.state.v2';

const DETERMINISTIC_STATE = {
	version: 2,
	colours: ['2274a5', 'e7eb90', '632b30'],
	locked: [true, false, false],
	method: 'AUTO',
	theme: 'light',
	activeView: 'split',
	colorblindType: 'protanopia',
	colorFormat: 'hex',
	tweakActive: false,
	contrastPair: [0, 1] as [number, number],
	tweakDraft: { hue: 0, saturation: 0, brightness: 0, temperature: 0 }
};

async function seedAndReload(page: Page, overrides: Record<string, unknown> = {}) {
	await page.addInitScript(
		({ key, state, locale }) => {
			localStorage.setItem(key, JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', locale);
		},
		{ key: STORAGE_KEY, state: { ...DETERMINISTIC_STATE, ...overrides }, locale: 'en' }
	);
	await page.goto('/');
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(3);
	await page.evaluate(() => document.fonts.ready);
	await expect.poll(() => splitAnimationCount(page)).toBe(0);
}

async function nextFrame(page: Page) {
	await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
}

async function splitAnimationCount(page: Page): Promise<number> {
	return page.evaluate(() =>
		Array.from(
			document.querySelectorAll<HTMLElement | SVGElement>(
				'.motion-split-fill, .motion-split-label, [data-split-part="original"]'
			)
		).reduce((count, element) => count + element.getAnimations().length, 0)
	);
}

async function pauseAnimationsAt(page: Page, selector: string, time: number) {
	await page.evaluate(
		({ selector, at }) => {
			const animations = new Set<Animation>();
			for (const element of document.querySelectorAll(selector)) {
				for (const animation of element.getAnimations({ subtree: true })) animations.add(animation);
			}
			for (const animation of animations) {
				animation.pause();
				animation.currentTime = at;
			}
		},
		{ selector, at: time }
	);
}

async function resumeAnimations(page: Page, selector: string) {
	await page.evaluate((selector) => {
		const animations = new Set<Animation>();
		for (const element of document.querySelectorAll(selector)) {
			for (const animation of element.getAnimations({ subtree: true })) animations.add(animation);
		}
		for (const animation of animations) animation.play();
	}, selector);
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

const SPLIT_SELECTOR = '.motion-split-fill, .motion-split-label';
const HOVER_SELECTOR =
	'.material-swatch-controls, .material-swatch-actions, .material-swatch-actions-grip, [data-split-part="original"]';

test('filter changes animate split fills and labels, retarget mid-flight, and never animate backdrop blur', async ({
	page
}) => {
	await seedAndReload(page);
	const card = page.locator('#palette [role="listitem"]').first();
	const paths = card.locator('.motion-split-fill');
	await expect(paths).toHaveCount(2);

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
		property: 'fill',
		duration: '0.3s',
		filter: 'none',
		labelName: 'motion-fade-in',
		labelDuration: '0.15s',
		labelOpacity: '1'
	});
	expect(initial.property).not.toContain('backdrop-filter');

	// Filter change: pause the fill and label motion mid-flight.
	await page.getByRole('button', { name: 'Color blindness type Protanopia' }).click();
	const menu = page.getByRole('menu');
	await expect(menu).toBeVisible();
	await menu.getByRole('menuitemradio', { name: 'Deuteranopia' }).click();
	await nextFrame(page);
	await pauseAnimationsAt(page, SPLIT_SELECTOR, 60);
	const mid = await card.evaluate((element) => {
		const [top, bottom] = Array.from(
			element.querySelectorAll<SVGPathElement>('.motion-split-fill')
		);
		const simulatedLabel = element.querySelector<HTMLElement>(
			'[data-split-part="simulated"] .material-color-code'
		)!;
		return {
			topFill: getComputedStyle(top).fill,
			bottomFill: getComputedStyle(bottom).fill,
			labelText: simulatedLabel.textContent?.trim(),
			labelOpacity: Number(getComputedStyle(simulatedLabel).opacity)
		};
	});
	expect(mid.topFill).toBe('rgb(34, 116, 165)');
	expect(mid.bottomFill).not.toBe('rgb(93, 111, 168)');
	expect(mid.bottomFill).not.toBe('rgb(75, 95, 164)');
	expect(mid.bottomFill).toMatch(/^rgb\(/);
	expect(mid.labelText).toBe('4B5FA4');
	expect(mid.labelOpacity).toBeGreaterThan(0);
	expect(mid.labelOpacity).toBeLessThan(1);
	expect((await animatedProperties(page)).some((name) => /backdrop/i.test(name))).toBe(false);
	await resumeAnimations(page, SPLIT_SELECTOR);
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

	// Rapid switch while a transition is paused retargets and settles with no stale state.
	await selectFilter(page, 'Deuteranopia', 'Tritanopia');
	await nextFrame(page);
	await pauseAnimationsAt(page, SPLIT_SELECTOR, 100);
	const interrupted = await paths.nth(1).evaluate((element) => getComputedStyle(element).fill);
	expect(interrupted).not.toBe('rgb(75, 95, 164)');
	expect(interrupted).not.toBe('rgb(4, 130, 131)');
	await selectFilter(page, 'Tritanopia', 'Protanopia');
	await nextFrame(page);
	await pauseAnimationsAt(page, SPLIT_SELECTOR, 100);
	const retargeted = await paths.nth(1).evaluate((element) => getComputedStyle(element).fill);
	expect(retargeted).not.toBe('rgb(93, 111, 168)');
	await resumeAnimations(page, SPLIT_SELECTOR);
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
	await expect.poll(() => splitAnimationCount(page)).toBe(0);

	// Palette and lock state stay display-only through the animation.
	const stored = await page.evaluate((key) => {
		const raw = localStorage.getItem(key);
		return raw ? (JSON.parse(raw) as { colours: string[]; locked: boolean[] }) : null;
	}, STORAGE_KEY);
	expect(stored?.colours).toEqual(DETERMINISTIC_STATE.colours);
	expect(stored?.locked).toEqual(DETERMINISTIC_STATE.locked);
	await expect(page.locator('[title]')).toHaveCount(0);
});

test('split hover controls animate reversibly while the original label hides immediately and fades back in', async ({
	page
}) => {
	await seedAndReload(page);
	const cards = page.locator('#palette [role="listitem"]');
	const lockedCard = cards.nth(0);
	const lockedControls = lockedCard.locator('.material-swatch-controls');
	const lockedOriginal = lockedCard.locator('[data-split-part="original"]');

	await lockedCard.hover();
	await expect(lockedControls).toHaveAttribute('data-controls-state', 'open');
	await nextFrame(page);
	await pauseAnimationsAt(page, HOVER_SELECTOR, 120);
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
			originalOpacity: getComputedStyle(original).opacity
		};
	});
	expect(opening.width).toBeGreaterThan(44);
	expect(opening.width).toBeLessThan(58);
	expect(opening.height).toBeGreaterThan(44);
	expect(opening.height).toBeLessThan(212);
	expect(opening.top).toBeLessThan(0.5 * 946 - 112);
	expect(opening.top).toBeGreaterThan(0.25 * 946 - 108);
	expect(opening.backdrop).toContain('blur(16px)');
	expect(opening.transitionProperty).not.toContain('backdrop-filter');
	expect(
		opening.transitionDuration
			.split(',')
			.map((part) => Number.parseFloat(part))
			.every((value) => value <= 0.4)
	).toBe(true);
	expect(opening.originalVisibility).toBe('hidden');
	expect(opening.originalOpacity).toBe('0');
	expect((await animatedProperties(page)).some((name) => /backdrop/i.test(name))).toBe(false);
	await resumeAnimations(page, HOVER_SELECTOR);
	await expect.poll(async () => Math.round((await lockedControls.boundingBox())!.height)).toBe(212);
	await expect.poll(async () => Math.round((await lockedControls.boundingBox())!.width)).toBe(58);
	await expect(lockedOriginal).toHaveCSS('visibility', 'hidden');

	await page.mouse.move(5, 5);
	await expect(lockedControls).toHaveAttribute('data-controls-state', 'locked-rest');
	await nextFrame(page);
	await pauseAnimationsAt(page, HOVER_SELECTOR, 150);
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
	expect(closing.width).toBeGreaterThan(44);
	expect(closing.width).toBeLessThan(58);
	expect(closing.height).toBeGreaterThan(44);
	expect(closing.height).toBeLessThan(212);
	expect(closing.originalVisibility).toBe('visible');
	expect(closing.originalOpacity).toBeGreaterThan(0);
	expect(closing.originalOpacity).toBeLessThan(1);
	await resumeAnimations(page, HOVER_SELECTOR);
	await expect.poll(async () => Math.round((await lockedControls.boundingBox())!.height)).toBe(44);
	await expect.poll(async () => Math.round((await lockedControls.boundingBox())!.width)).toBe(44);
	await expect
		.poll(() => lockedOriginal.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('1');
	await expect.poll(() => splitAnimationCount(page)).toBe(0);

	// Unlocked card: hidden Controls fade in and out; the label reveal interrupts cleanly.
	const unlockedCard = cards.nth(1);
	const unlockedControls = unlockedCard.locator('.material-swatch-controls');
	const unlockedOriginal = unlockedCard.locator('[data-split-part="original"]');
	await expect(unlockedControls).toHaveAttribute('data-controls-state', 'hidden');
	await unlockedCard.hover();
	await expect(unlockedControls).toHaveAttribute('data-controls-state', 'open');
	await nextFrame(page);
	await pauseAnimationsAt(page, HOVER_SELECTOR, 120);
	const fadingIn = await unlockedControls.evaluate((element) => ({
		opacity: Number(getComputedStyle(element).opacity),
		backdrop: getComputedStyle(element).backdropFilter
	}));
	expect(fadingIn.opacity).toBeGreaterThan(0);
	expect(fadingIn.opacity).toBeLessThan(1);
	expect(fadingIn.backdrop).toContain('blur(16px)');
	await expect(unlockedOriginal).toHaveCSS('visibility', 'hidden');
	await resumeAnimations(page, HOVER_SELECTOR);
	await expect
		.poll(() => unlockedControls.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('1');

	await page.mouse.move(5, 5);
	await expect(unlockedControls).toHaveAttribute('data-controls-state', 'hidden');
	await nextFrame(page);
	await pauseAnimationsAt(page, HOVER_SELECTOR, 120);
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
	expect(fadingOut.originalOpacity).toBeGreaterThan(0);
	expect(fadingOut.originalOpacity).toBeLessThan(1);
	await resumeAnimations(page, HOVER_SELECTOR);
	await expect
		.poll(() => unlockedControls.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('0');
	await expect
		.poll(() => unlockedOriginal.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('1');
	await expect.poll(() => splitAnimationCount(page)).toBe(0);
	await expect(page.locator('[title]')).toHaveCount(0);
});

test('reduced motion snaps split fills, labels and hover controls without animations', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedAndReload(page);
	const card = page.locator('#palette [role="listitem"]').first();
	const controls = card.locator('.material-swatch-controls');
	const original = card.locator('[data-split-part="original"]');
	const bottomPath = card.locator('.motion-split-fill').nth(1);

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
	await expect(original).toHaveCSS('visibility', 'hidden');
	expect(await original.evaluate((element) => getComputedStyle(element).opacity)).toBe('0');
	expect(
		await controls.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	await expect.poll(async () => Math.round((await controls.boundingBox())!.height)).toBe(212);
	await page.mouse.move(5, 5);
	await expect(controls).toHaveAttribute('data-controls-state', 'locked-rest');
	await expect(original).toHaveCSS('visibility', 'visible');
	expect(await original.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	await expect.poll(async () => Math.round((await controls.boundingBox())!.height)).toBe(44);
	await expect.poll(() => splitAnimationCount(page)).toBe(0);
});

test('manual reduce-motion attribute snaps split fills, labels and hover controls without animations', async ({
	page
}) => {
	await seedAndReload(page);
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
	await expect(original).toHaveCSS('visibility', 'hidden');
	await page.mouse.move(5, 5);
	await expect(controls).toHaveAttribute('data-controls-state', 'locked-rest');
	await expect(original).toHaveCSS('visibility', 'visible');
	expect(await original.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	expect(await original.evaluate((element) => element.getAnimations().length)).toBe(0);
	await expect.poll(() => splitAnimationCount(page)).toBe(0);
});
