import { expect, test, type Page } from '@playwright/test';

const STORAGE_KEY = 'autocolor.state.v2';

const DETERMINISTIC_STATE = {
	version: 2,
	colours: ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'],
	locked: [false, false, false, false, false],
	method: 'AUTO',
	theme: 'light',
	activeView: 'default',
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
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
	await page.evaluate(() => document.fonts.ready);
}

async function readStored(page: Page) {
	const raw: unknown = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
	return typeof raw === 'string'
		? (JSON.parse(raw) as { colours?: string[]; locked?: boolean[]; activeView?: string })
		: {};
}

async function enterContrastPair(page: Page) {
	const cards = page.locator('#palette [role="listitem"]');
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast-drag-out');
	await page.keyboard.press('2');
	await expect(cards.nth(0)).toHaveAttribute('data-view', 'contrast');
	await expect(cards.nth(1)).toHaveAttribute('data-view', 'contrast');
}

async function pauseAnimationsAt(page: Page, time: number) {
	await page.evaluate((at) => {
		for (const animation of document.getAnimations()) {
			animation.pause();
			animation.currentTime = at;
		}
	}, time);
}

async function resumeAnimations(page: Page) {
	await page.evaluate(() => {
		for (const animation of document.getAnimations()) animation.play();
	});
}

async function nextFrame(page: Page) {
	await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
}

test('hover and Contrast Drag Out animate notch, Controls, Actions and cancel arrow, then reverse', async ({
	page
}) => {
	await seedAndReload(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const actions = card.locator('.material-swatch-actions');
	const controls = card.locator('.material-swatch-controls');
	const path = card.locator('svg[viewBox] path').first();
	const pathData = async () => (await path.getAttribute('d')) ?? '';

	// Comment 2048633911: hovering any swatch brings the notch down like the second swatch.
	const other = cards.nth(3);
	const otherPath = other.locator('svg[viewBox] path').first();
	await other.hover();
	await expect.poll(async () => (await otherPath.getAttribute('d')) ?? '').toContain('V 25');
	await page.mouse.move(2, 2);
	await expect.poll(async () => (await otherPath.getAttribute('d')) ?? '').not.toContain('V 25');

	await card.hover();
	await expect(actions).toHaveAttribute('data-actions-state', 'open');
	await pauseAnimationsAt(page, 120);
	const actionsMid = await actions.evaluate((element) => {
		const style = getComputedStyle(element);
		return { opacity: Number(style.opacity), transform: style.transform };
	});
	expect(actionsMid.opacity).toBeGreaterThan(0);
	expect(actionsMid.opacity).toBeLessThan(1);
	expect(actionsMid.transform).not.toBe('none');
	await resumeAnimations(page);
	await expect
		.poll(() => actions.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('1');
	await expect.poll(pathData).toContain('V 25');
	const hoverPath = await pathData();
	expect(await controls.getAttribute('data-controls-state')).toBe('open');

	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await expect(card).toHaveAttribute('data-view', 'contrast-drag-out');
	await pauseAnimationsAt(page, 120);
	const arrow = card.locator('.motion-contrast-arrow-in');
	await expect(arrow).toHaveCount(1);
	const arrowMid = await arrow.evaluate((element) => {
		const style = getComputedStyle(element);
		return {
			name: style.animationName,
			duration: style.animationDuration,
			opacity: Number(style.opacity)
		};
	});
	expect(arrowMid.name).toBe('motion-rise-in');
	expect(arrowMid.duration).toBe('0.4s');
	expect(arrowMid.opacity).toBeGreaterThan(0);
	expect(arrowMid.opacity).toBeLessThan(1);
	const controlsMidOpacity = await controls.evaluate((element) =>
		Number(getComputedStyle(element).opacity)
	);
	expect(controlsMidOpacity).toBeGreaterThan(0);
	expect(controlsMidOpacity).toBeLessThan(1);
	await resumeAnimations(page);
	await expect
		.poll(() => actions.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('0');
	await expect
		.poll(() => controls.evaluate((element) => getComputedStyle(element).opacity))
		.toBe('0');
	await expect(controls).toHaveAttribute('data-controls-state', 'hidden');
	await expect.poll(pathData).toContain('V 25');
	const dragPath = await pathData();
	expect(dragPath).not.toBe(hoverPath);
	await expect.poll(() => arrow.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	await expect(card.locator('.material-contrast-pill')).toBeVisible();

	await page.mouse.move(2, 2);
	await page.keyboard.press('Escape');
	await expect(card).toHaveAttribute('data-view', 'default');
	await expect(card.locator('.material-contrast-pill')).toHaveCount(0);
	await expect(card.locator('.motion-contrast-arrow-in')).toHaveCount(0);
	await expect.poll(pathData).not.toContain('V 25');
	await expect.poll(() => actions.getAttribute('data-actions-state')).toBe('closed');

	// Interrupting the selection mid-transition returns to the resting card cleanly.
	await card.hover();
	await expect.poll(pathData).toContain('V 25');
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await expect(card).toHaveAttribute('data-view', 'contrast-drag-out');
	await page.mouse.move(2, 2);
	await page.keyboard.press('Escape');
	await expect(card).toHaveAttribute('data-view', 'default');
	await expect(card.locator('.material-contrast-pill')).toHaveCount(0);
	await expect.poll(pathData).not.toContain('V 25');
	await card.hover();
	await expect(actions).toHaveAttribute('data-actions-state', 'open');
	await expect.poll(pathData).toContain('V 25');
});

test('dragging over a contrast target brings down the notch with a down arrow and reverses on leave', async ({
	page
}) => {
	await seedAndReload(page);
	const cards = page.locator('#palette [role="listitem"]');
	const source = cards.nth(1);
	const target = cards.nth(3);
	const before = await readStored(page);
	const targetPath = target.locator('svg[viewBox] path').first();
	const arrow = target.locator('.motion-contrast-arrow-in');
	const pathData = async (locator: typeof targetPath) => (await locator.getAttribute('d')) ?? '';

	await source.hover();
	const trigger = source.getByRole('button', { name: 'Check contrast' });
	await expect(trigger).toBeVisible();
	const actions = source.locator('.material-swatch-actions');
	await expect(actions).toHaveAttribute('data-actions-state', 'open');
	await actions.evaluate(async (element) => {
		await Promise.all(
			element
				.getAnimations({ subtree: true })
				.map((animation) => animation.finished.catch(() => {}))
		);
	});
	const sourceBox = await trigger.boundingBox();
	const targetBox = await target.boundingBox();
	if (!sourceBox || !targetBox) throw new Error('missing drag boxes');
	await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2);
	await page.mouse.down();
	await page.mouse.move(
		sourceBox.x + sourceBox.width / 2 + 10,
		sourceBox.y + sourceBox.height / 2 + 10,
		{ steps: 5 }
	);
	await expect(source).toHaveAttribute('data-view', 'contrast-drag-out');
	await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
		steps: 15
	});
	await expect(target).toHaveAttribute('data-view', 'contrast-drag-in');
	await expect.poll(() => pathData(targetPath)).toContain('V 25');
	await expect(arrow).toHaveCount(1);
	await expect
		.poll(() => arrow.evaluate((element) => getComputedStyle(element).animationName))
		.toBe('motion-rise-in');
	await expect
		.poll(() => arrow.evaluate((element) => Number(getComputedStyle(element).opacity)))
		.toBe(1);

	await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2, {
		steps: 10
	});
	await expect(target).toHaveAttribute('data-view', 'default');
	await expect(arrow).toHaveCount(0);
	await expect.poll(() => pathData(targetPath)).not.toContain('V 25');
	await expect(source).toHaveAttribute('data-view', 'contrast-drag-out');

	await page.mouse.move(targetBox.x + targetBox.width / 2, targetBox.y + targetBox.height / 2, {
		steps: 10
	});
	await expect(target).toHaveAttribute('data-view', 'contrast-drag-in');
	await expect(arrow).toHaveCount(1);
	await expect.poll(() => pathData(targetPath)).toContain('V 25');

	// Releasing on the source cancels without mutating colours or locks.
	await page.mouse.move(sourceBox.x + sourceBox.width / 2, sourceBox.y + sourceBox.height / 2, {
		steps: 10
	});
	await page.mouse.up();
	await expect(source).toHaveAttribute('data-view', 'default');
	await expect(target).toHaveAttribute('data-view', 'default');
	await expect(cards.nth(0)).toHaveAttribute('data-view', 'default');
	await expect(cards.nth(2)).toHaveAttribute('data-view', 'default');
	await expect(cards.nth(4)).toHaveAttribute('data-view', 'default');
	const after = await readStored(page);
	expect(after.colours).toEqual(before.colours);
	expect(after.locked).toEqual(before.locked);
	expect(after.activeView).toBe('default');
	await expect(page.locator('[title]')).toHaveCount(0);
});

test('Contrast Check entrance choreography runs, settles without layout jank, and can be interrupted and replayed', async ({
	page
}) => {
	await seedAndReload(page);
	const cards = page.locator('#palette [role="listitem"]');
	const boxes = () =>
		cards.evaluateAll((elements) =>
			elements.map((element) => {
				const box = element.getBoundingClientRect();
				return { x: box.x, y: box.y, width: box.width, height: box.height };
			})
		);
	const before = await boxes();

	await enterContrastPair(page);
	const motion = await page.evaluate(() => {
		const view = document.querySelector<HTMLElement>('.motion-contrast-view')!;
		const previews = Array.from(view.querySelectorAll<HTMLElement>('.motion-contrast-preview')).map(
			(element) => {
				const style = getComputedStyle(element);
				return {
					preview: element.dataset.preview,
					name: style.animationName,
					duration: style.animationDuration,
					delay: style.animationDelay
				};
			}
		);
		const tags = Array.from(document.querySelectorAll<HTMLElement>('.motion-contrast-tag'));
		const stats = Array.from(document.querySelectorAll<HTMLElement>('.motion-contrast-stat'));
		const codes = Array.from(document.querySelectorAll<HTMLElement>('.motion-contrast-color-code'));
		return {
			viewName: getComputedStyle(view).animationName,
			viewDuration: getComputedStyle(view).animationDuration,
			previews,
			tagCount: tags.length,
			tagNames: tags.map((tag) => getComputedStyle(tag).animationName),
			tagDuration: getComputedStyle(tags[0]).animationDuration,
			statCount: stats.length,
			statName: getComputedStyle(stats[0]).animationName,
			statDelay: getComputedStyle(stats[0]).animationDelay,
			codeCount: codes.length,
			codeName: getComputedStyle(codes[0]).animationName
		};
	});
	expect(motion.viewName).toBe('motion-fade-in');
	expect(motion.viewDuration).toBe('0.4s');
	expect(motion.previews).toEqual([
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
	]);
	expect(motion.tagCount).toBe(10);
	expect(new Set(motion.tagNames)).toEqual(
		new Set(['motion-fade-in, motion-tag-rise, motion-tag-scale, motion-tag-rotate'])
	);
	expect(motion.tagDuration).toBe('0.32s, 0.8s, 0.64s, 0.72s');
	expect(motion.statCount).toBe(8);
	expect(motion.statName).toBe('motion-focus-swipe');
	expect(motion.statDelay).toBe('0.05s');
	expect(motion.codeCount).toBe(2);
	expect(motion.codeName).toBe('motion-contrast-code-fade');

	await pauseAnimationsAt(page, 210);
	const mid = await page.evaluate(() => {
		const tag = document.querySelector<HTMLElement>('.motion-contrast-tag')!;
		const stat = document.querySelector<HTMLElement>('.motion-contrast-stat')!;
		const code = document.querySelector<HTMLElement>('.motion-contrast-color-code')!;
		return {
			tagOpacity: Number(getComputedStyle(tag).opacity),
			tagScale: getComputedStyle(tag).scale,
			statOpacity: Number(getComputedStyle(stat).opacity),
			statClip: getComputedStyle(stat).clipPath,
			codeBackground: getComputedStyle(code).backgroundColor
		};
	});
	expect(mid.tagOpacity).toBeGreaterThan(0);
	expect(mid.tagOpacity).toBeLessThan(1);
	expect(mid.tagScale).not.toBe('none');
	expect(mid.statOpacity).toBeGreaterThan(0);
	expect(mid.statOpacity).toBeLessThan(1);
	expect(mid.statClip).toContain('inset');
	expect(mid.codeBackground).not.toBe('rgba(0, 0, 0, 0)');

	await resumeAnimations(page);
	const codes = page.locator('.motion-contrast-color-code');
	await expect
		.poll(() => codes.first().evaluate((element) => getComputedStyle(element).backgroundColor))
		.toBe('rgba(0, 0, 0, 0)');
	await expect
		.poll(() => codes.first().evaluate((element) => getComputedStyle(element).boxShadow))
		.toBe('none');
	await expect
		.poll(() =>
			page
				.locator('.motion-contrast-tag')
				.first()
				.evaluate((element) => getComputedStyle(element).opacity)
		)
		.toBe('1');
	await expect
		.poll(() =>
			page
				.locator('.motion-contrast-stat')
				.first()
				.evaluate((element) => getComputedStyle(element).opacity)
		)
		.toBe('1');
	expect(await boxes()).toEqual(before);
	expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
		true
	);
	const alignment = await page.evaluate(() => {
		const tops = (selector: string) =>
			Array.from(document.querySelectorAll<HTMLElement>(selector)).map(
				(element) => element.getBoundingClientRect().top
			);
		return {
			stats: tops('.motion-contrast-stats'),
			codes: tops('.motion-contrast-color-code')
		};
	});
	expect(alignment.stats).toHaveLength(2);
	expect(alignment.codes).toHaveLength(2);
	expect(Math.abs(alignment.stats[0] - alignment.stats[1])).toBeLessThan(1);
	expect(Math.abs(alignment.codes[0] - alignment.codes[1])).toBeLessThan(1);
	await expect(page.getByRole('group', { name: 'Contrast check results' })).toHaveCount(2);
	await expect(page.locator('[title]')).toHaveCount(0);

	// Interrupt the entrance mid-flight via Back, then replay the pair.
	await page.getByRole('button', { name: 'Back' }).click();
	await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'default');
	await expect(page.locator('.motion-contrast-view')).toHaveCount(0);
	await expect(cards.nth(0)).toHaveAttribute('data-view', 'default');
	await enterContrastPair(page);
	await pauseAnimationsAt(page, 100);
	expect(
		await page
			.locator('.motion-contrast-view')
			.first()
			.evaluate((element) => {
				const style = getComputedStyle(element);
				return style.animationName;
			})
	).toBe('motion-fade-in');
	await resumeAnimations(page);
	await expect
		.poll(() =>
			page
				.locator('.motion-contrast-color-code')
				.first()
				.evaluate((element) => getComputedStyle(element).backgroundColor)
		)
		.toBe('rgba(0, 0, 0, 0)');
	await page.getByRole('button', { name: 'Back' }).click();
	await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'default');
	await expect(cards.nth(0)).toHaveAttribute('data-view', 'default');
});

test('reduced motion snaps notch, arrow and Contrast Check entrance without animations', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedAndReload(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const actions = card.locator('.material-swatch-actions');
	const pathData = async () =>
		(await card.locator('svg[viewBox] path').first().getAttribute('d')) ?? '';

	await card.hover();
	await expect(actions).toHaveAttribute('data-actions-state', 'open');
	expect(
		await actions.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	await nextFrame(page);
	expect(await pathData()).toContain('V 25');
	await page.mouse.move(2, 2);
	await nextFrame(page);
	expect(await pathData()).not.toContain('V 25');

	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await expect(card).toHaveAttribute('data-view', 'contrast-drag-out');
	expect(
		await card.locator('.motion-contrast-arrow-in').evaluate((element) => {
			const style = getComputedStyle(element);
			return { name: style.animationName, opacity: Number(style.opacity) };
		})
	).toEqual({ name: 'none', opacity: 1 });
	expect(
		await card.locator('.material-swatch-controls').evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	await nextFrame(page);
	expect(await pathData()).toContain('V 25');

	await page.keyboard.press('2');
	await expect(card).toHaveAttribute('data-view', 'contrast');
	const snapped = await page.evaluate(() => {
		const view = document.querySelector<HTMLElement>('.motion-contrast-view')!;
		const tag = document.querySelector<HTMLElement>('.motion-contrast-tag')!;
		const stat = document.querySelector<HTMLElement>('.motion-contrast-stat')!;
		const code = document.querySelector<HTMLElement>('.motion-contrast-color-code')!;
		return {
			view: getComputedStyle(view).animationName,
			tag: getComputedStyle(tag).animationName,
			stat: getComputedStyle(stat).animationName,
			code: getComputedStyle(code).animationName,
			codeBackground: getComputedStyle(code).backgroundColor,
			codeShadow: getComputedStyle(code).boxShadow,
			tagOpacity: getComputedStyle(tag).opacity,
			statOpacity: getComputedStyle(stat).opacity
		};
	});
	expect(snapped).toEqual({
		view: 'none',
		tag: 'none',
		stat: 'none',
		code: 'none',
		codeBackground: 'rgba(0, 0, 0, 0)',
		codeShadow: 'none',
		tagOpacity: '1',
		statOpacity: '1'
	});
	await expect(page.getByRole('group', { name: 'Contrast check results' })).toHaveCount(2);
	await page.getByRole('button', { name: 'Back' }).click();
	await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'default');
});

test('manual reduce-motion attribute disables CSS motion and snaps the notch spring', async ({
	page
}) => {
	await seedAndReload(page);
	await page.evaluate(() => {
		document.documentElement.dataset.reduceMotion = 'true';
	});
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	await card.hover();
	const actions = card.locator('.material-swatch-actions');
	await expect(actions).toHaveAttribute('data-actions-state', 'open');
	expect(
		await actions.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	await nextFrame(page);
	expect(await card.locator('svg[viewBox] path').first().getAttribute('d')).toContain('V 25');
	await page.mouse.move(2, 2);
	await page.keyboard.press('Shift+C');
	await page.keyboard.press('1');
	await expect(card).toHaveAttribute('data-view', 'contrast-drag-out');
	expect(
		await card
			.locator('.motion-contrast-arrow-in')
			.evaluate((element) => getComputedStyle(element).animationName)
	).toBe('none');
	await page.keyboard.press('2');
	await expect(card).toHaveAttribute('data-view', 'contrast');
	expect(
		await page
			.locator('.motion-contrast-view')
			.first()
			.evaluate((element) => {
				const style = getComputedStyle(element);
				return { name: style.animationName, opacity: style.opacity };
			})
	).toEqual({ name: 'none', opacity: '1' });
	expect(
		await page
			.locator('.motion-contrast-tag')
			.first()
			.evaluate((element) => {
				const style = getComputedStyle(element);
				return { name: style.animationName, opacity: style.opacity };
			})
	).toEqual({ name: 'none', opacity: '1' });
	expect(
		await page
			.locator('.motion-contrast-color-code')
			.first()
			.evaluate((element) => getComputedStyle(element).backgroundColor)
	).toBe('rgba(0, 0, 0, 0)');
});
