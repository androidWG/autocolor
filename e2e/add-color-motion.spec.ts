import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import { LOCALE_KEY, STORAGE_KEY, seed, stateWith } from './helpers/state';
import {
	parseTransitions,
	settleAnimations,
	transitionsOf,
	transitionEndMs,
	transitionFor,
	zeroTransitionDurations,
	type RawTransitions
} from './helpers/motion';
import { addColorClipPath } from '../src/lib/ui/add-color';

const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
const COLLAPSED_PATH = addColorClipPath({ progress: 0 });
const EXPANDED_PATH = addColorClipPath({ progress: 1 });

async function seedAdd(page: Page) {
	await seed(page, { colours: BASE_COLOURS });
	await page.goto('/');
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
	await page.evaluate(() => document.fonts.ready);
}

function bubbleOf(card: Locator): Locator {
	return card.locator('.material-add-bubble');
}

async function hoverCard(card: Locator) {
	await card.hover({ position: { x: 20, y: 220 } });
}

async function geometryOf(path: Locator): Promise<string> {
	const clip = await path.evaluate((element) => (element as HTMLElement).style.clipPath);
	expect(clip.startsWith('path("')).toBe(true);
	expect(clip.endsWith('")')).toBe(true);
	return clip.slice(6, -2);
}

test('Add Color enter exposes the bounded 210ms choreography, single silhouette and immediate add', async ({
	page
}) => {
	await seedAdd(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const bubble = bubbleOf(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');

	const button = bubble.locator('.material-add-bubble-button');
	const shape = bubble.locator('.material-add-bubble-shape');
	const path = bubble.locator('.material-add-bubble-path');
	const plus = bubble.locator('.material-add-bubble-plus');
	const [buttonTransitions, shapeTransitions, plusTransitions] = await Promise.all([
		transitionsOf(button),
		transitionsOf(shape),
		transitionsOf(plus)
	]);
	const shapeScale = transitionFor(shapeTransitions, 'scale');
	const shapeOpacity = transitionFor(shapeTransitions, 'opacity');
	const plusRotate = transitionFor(plusTransitions, 'rotate');
	expect(shapeScale.durationMs).toBeCloseTo(180, 0);
	expect(shapeScale.timing).toContain('cubic-bezier(0, 0, 0.206, 0.995)');
	expect(shapeOpacity.durationMs).toBeCloseTo(150, 0);
	expect(transitionFor(buttonTransitions, 'scale').durationMs).toBeCloseTo(180, 0);
	expect(plusRotate.durationMs).toBeCloseTo(180, 0);
	expect(plusRotate.delayMs).toBeCloseTo(30, 0);
	expect(transitionFor(plusTransitions, 'scale').durationMs).toBeCloseTo(180, 0);
	const enterEnd = Math.max(
		transitionEndMs(buttonTransitions),
		transitionEndMs(shapeTransitions),
		transitionEndMs(plusTransitions),
		140
	);
	expect(enterEnd).toBe(210);
	expect(enterEnd).toBeLessThanOrEqual(250);
	expect(Math.max(...plusTransitions.map((entry) => entry.delayMs))).toBeLessThanOrEqual(30);

	await settleAnimations(card);
	await expect.poll(() => geometryOf(path)).toBe(EXPANDED_PATH);
	const geometry = await bubble.evaluate((element) => {
		const box = (node: Element | null) => {
			if (!node) return null;
			const rect = node.getBoundingClientRect();
			return { width: rect.width, height: rect.height };
		};
		const shapeElement = element.querySelector('.material-add-bubble-shape')!;
		const pathElement = element.querySelector('.material-add-bubble-path')!;
		return {
			group: box(element),
			shape: box(shapeElement),
			shapePaths: element.querySelectorAll('.material-add-bubble-path').length,
			shapeSvgs: element.querySelectorAll(
				'.material-add-bubble-shape svg, .material-add-bubble-shape path'
			).length,
			shapeTag: shapeElement.tagName,
			pathTag: pathElement.tagName,
			disc: element.querySelector('.material-add-bubble-disc') !== null,
			vectors: element.querySelectorAll('.material-add-bubble-vector').length,
			button: box(element.querySelector('.material-add-bubble-button')),
			plus: box(element.querySelector('.material-add-bubble-plus'))
		};
	});
	expect(geometry.shape?.width).toBeCloseTo(68, 1);
	expect(geometry.shape?.height).toBeCloseTo(112.16, 1);
	expect(geometry.shapePaths).toBe(1);
	expect(geometry.shapeSvgs).toBe(0);
	expect(geometry.shapeTag).toBe('DIV');
	expect(geometry.pathTag).toBe('DIV');
	expect(geometry.disc).toBe(false);
	expect(geometry.vectors).toBe(0);
	expect(geometry.button?.width).toBeCloseTo(68, 1);
	expect(geometry.button?.height).toBeCloseTo(68, 1);
	expect(geometry.plus?.width).toBeCloseTo(56, 1);
	expect(geometry.plus?.height).toBeCloseTo(56, 1);
	expect(geometry.group?.width).toBeCloseTo(68, 1);
	expect(geometry.group?.height).toBeCloseTo(112.16, 1);
	const centering = await card.evaluate((element) => {
		const cardRect = element.getBoundingClientRect();
		const bubbleRect = element.querySelector('.material-add-bubble')!.getBoundingClientRect();
		return { cardRight: cardRect.right, center: bubbleRect.left + bubbleRect.width / 2 };
	});
	expect(centering.center).toBeCloseTo(centering.cardRight + 4, 1);
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	await expect
		.poll(() => plus.evaluate((element) => getComputedStyle(element).rotate))
		.toBe('0deg');
	expect(await page.locator('[title]').count()).toBe(0);

	await button.click();
	await expect(cards).toHaveCount(6);
});

test('Add Color centers on the 8px palette gap from 2 to 16 colours', async ({ page }) => {
	test.setTimeout(120_000);
	await seed(page, { colours: ['e7eb90', '632b30'] });
	await page.goto('/');
	const cards = page.locator('#palette [role="listitem"]');
	await expect(cards).toHaveCount(2);
	await page.evaluate(() => document.fonts.ready);

	for (let count = 2; count <= 16; count += 1) {
		await expect(cards).toHaveCount(count);
		await page.mouse.move(2, 2);
		const card = cards.nth(0);
		await card.hover({ position: { x: 20, y: 220 } });
		const bubble = bubbleOf(card);
		await expect(bubble).toHaveAttribute('data-add-state', 'open');
		const geometry = await card.evaluate((element) => {
			const cardRect = element.getBoundingClientRect();
			const nextRect = element.nextElementSibling!.getBoundingClientRect();
			const bubbleRect = element.querySelector('.material-add-bubble')!.getBoundingClientRect();
			return {
				cardRight: cardRect.right,
				nextLeft: nextRect.left,
				bubbleCenter: bubbleRect.left + bubbleRect.width / 2
			};
		});
		expect(geometry.nextLeft - geometry.cardRight).toBeCloseTo(8, 1);
		const gapCenter = (geometry.cardRight + geometry.nextLeft) / 2;
		expect(gapCenter).toBeCloseTo(geometry.cardRight + 4, 1);
		expect(geometry.bubbleCenter).toBeCloseTo(gapCenter, 1);

		if (count < 16) {
			await bubble.getByRole('button', { name: 'Add colour between these two colours' }).click();
			await expect(cards).toHaveCount(count + 1);
		}
	}
});

test('Add Color exit is bounded at 180ms and rapid leave/re-enter retargets', async ({ page }) => {
	await seedAdd(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const bubble = bubbleOf(card);
	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	await settleAnimations(card);
	const shape = bubble.locator('.material-add-bubble-shape');
	const path = bubble.locator('.material-add-bubble-path');
	await expect.poll(() => geometryOf(path)).toBe(EXPANDED_PATH);

	await page.evaluate(() => {
		const element = document.querySelectorAll('#palette [role="listitem"]')[0];
		const bubbleElement = element.querySelector<HTMLElement>('.material-add-bubble')!;
		const shape = element.querySelector<HTMLElement>('.material-add-bubble-shape')!;
		const button = element.querySelector<HTMLElement>('.material-add-bubble-button')!;
		const plus = element.querySelector<HTMLElement>('.material-add-bubble-plus')!;
		const rawStyle = (node: HTMLElement) => {
			const style = getComputedStyle(node);
			return {
				properties: style.transitionProperty,
				durations: style.transitionDuration,
				delays: style.transitionDelay,
				timings: style.transitionTimingFunction
			};
		};
		type Raw = ReturnType<typeof rawStyle>;
		type ScaleKeyframe = { offset: number | null; scale: string | null };
		const samples: Array<{ exiting: boolean; scale: number }> = [];
		const record = window as unknown as {
			__exitSamples?: Array<{ exiting: boolean; scale: number }>;
			__exitTransitions?: { shape: Raw; button: Raw; plus: Raw };
			__exitKeyframes?: ScaleKeyframe[];
			__exitDone?: boolean;
		};
		record.__exitSamples = samples;
		record.__exitTransitions = undefined;
		record.__exitKeyframes = undefined;
		record.__exitDone = false;
		const start = performance.now();
		const tick = () => {
			const exiting = bubbleElement.dataset.addExiting === 'true';
			if (exiting && !record.__exitTransitions) {
				record.__exitTransitions = {
					shape: rawStyle(shape),
					button: rawStyle(button),
					plus: rawStyle(plus)
				};
			}
			if (exiting && !record.__exitKeyframes) {
				const scaleTransition = shape
					.getAnimations()
					.find(
						(animation): animation is CSSTransition =>
							'transitionProperty' in animation &&
							(animation as CSSTransition).transitionProperty === 'scale'
					);
				const effect = scaleTransition?.effect as KeyframeEffect | null | undefined;
				const keyframes = effect?.getKeyframes();
				if (keyframes) {
					record.__exitKeyframes = keyframes.map((keyframe) => ({
						offset: keyframe.offset ?? null,
						scale: keyframe['scale'] === undefined ? null : String(keyframe['scale'])
					}));
				}
			}
			samples.push({ exiting, scale: Number(getComputedStyle(shape).scale) });
			if (performance.now() - start < 520) requestAnimationFrame(tick);
			else record.__exitDone = true;
		};
		requestAnimationFrame(tick);
	});
	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	await expect
		.poll(() =>
			page.evaluate(() => Boolean((window as unknown as { __exitDone?: boolean }).__exitDone))
		)
		.toBe(true);
	const captured = await page.evaluate(() => {
		const record = window as unknown as {
			__exitSamples?: Array<{ exiting: boolean; scale: number }>;
			__exitTransitions?: { shape: RawTransitions; button: RawTransitions; plus: RawTransitions };
			__exitKeyframes?: Array<{ offset: number | null; scale: string | null }>;
		};
		return {
			samples: record.__exitSamples ?? [],
			transitions: record.__exitTransitions,
			keyframes: record.__exitKeyframes
		};
	});
	expect(captured.transitions).toBeDefined();
	const shapeTransitions = parseTransitions(captured.transitions!.shape);
	const buttonTransitions = parseTransitions(captured.transitions!.button);
	const plusTransitions = parseTransitions(captured.transitions!.plus);
	expect(transitionFor(shapeTransitions, 'scale').durationMs).toBeCloseTo(180, 0);
	expect(transitionFor(shapeTransitions, 'scale').timing).toContain(
		'cubic-bezier(0, 0, 0.409, 0.994)'
	);
	expect(transitionFor(buttonTransitions, 'scale').timing).toContain(
		'cubic-bezier(0, 0, 0.409, 0.994)'
	);
	expect(transitionFor(plusTransitions, 'opacity').durationMs).toBeCloseTo(150, 0);
	expect(plusTransitions.some((entry) => entry.property === 'rotate')).toBe(false);
	const exitEnd = Math.max(
		transitionEndMs(buttonTransitions),
		transitionEndMs(shapeTransitions),
		transitionEndMs(plusTransitions),
		140
	);
	expect(exitEnd).toBe(180);
	expect(exitEnd).toBeLessThanOrEqual(250);
	const exitingSamples = captured.samples.filter((sample) => sample.exiting);
	expect(exitingSamples.length).toBeGreaterThan(0);
	expect(Math.max(...exitingSamples.map((sample) => sample.scale))).toBeLessThanOrEqual(1.0001);
	expect(captured.keyframes).toBeDefined();
	const scaleKeyframes = (captured.keyframes ?? []).map((keyframe) =>
		Number.parseFloat(keyframe.scale ?? '')
	);
	const startScale = scaleKeyframes[0];
	const endScale = scaleKeyframes.at(-1);
	expect(startScale).toBeCloseTo(1, 2);
	expect(endScale).toBeCloseTo(0.8, 2);
	if (startScale === undefined || endScale === undefined)
		throw new Error('Missing scale keyframes');
	expect(endScale).toBeLessThan(startScale);
	await expect.poll(() => bubble.evaluate((element) => element.dataset.addExiting)).toBeUndefined();
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).opacity)).toBe('0');
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).scale)).toBe('1.2');
	await expect.poll(() => geometryOf(path)).toBe(COLLAPSED_PATH);

	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	await settleAnimations(card);
	await expect.poll(() => geometryOf(path)).toBe(EXPANDED_PATH);
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).scale)).toBe('1');
});

test('Add Color snaps at 0ms under OS reduced motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedAdd(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const bubble = bubbleOf(card);
	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	const button = bubble.locator('.material-add-bubble-button');
	const shape = bubble.locator('.material-add-bubble-shape');
	const path = bubble.locator('.material-add-bubble-path');
	const plus = bubble.locator('.material-add-bubble-plus');
	for (const part of [button, shape, plus]) {
		expect(zeroTransitionDurations(await transitionsOf(part))).toBe(true);
		expect(await part.evaluate((element) => element.getAnimations().length)).toBe(0);
	}
	await expect.poll(() => geometryOf(path)).toBe(EXPANDED_PATH);
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	await expect.poll(() => plus.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');

	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).opacity)).toBe('0');
	await expect.poll(() => geometryOf(path)).toBe(COLLAPSED_PATH);
	await hoverCard(card);
	await button.click();
	await expect(cards).toHaveCount(6);
});

test('Add Color snaps at 0ms under the manual reduce-motion attribute', async ({ page }) => {
	await seedAdd(page);
	await page.evaluate(() => {
		document.documentElement.dataset.reduceMotion = 'true';
	});
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const bubble = bubbleOf(card);
	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	for (const part of [
		bubble.locator('.material-add-bubble-button'),
		bubble.locator('.material-add-bubble-shape'),
		bubble.locator('.material-add-bubble-plus')
	]) {
		expect(zeroTransitionDurations(await transitionsOf(part))).toBe(true);
	}
	const path = bubble.locator('.material-add-bubble-path');
	await expect.poll(() => geometryOf(path)).toBe(EXPANDED_PATH);
	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	await expect.poll(() => geometryOf(path)).toBe(COLLAPSED_PATH);
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

interface SilhouetteAlignment {
	rows: number;
	gapCenter: number;
	bodyCenter: number;
	maxCenterDev: number;
	maxStemOffset: number;
}

async function measureSilhouette(page: Page, card: Locator): Promise<SilhouetteAlignment> {
	const bubble = bubbleOf(card);
	await card.hover({ position: { x: 20, y: 220 } });
	const settledClip = `path("${EXPANDED_PATH}")`;
	await expect
		.poll(() =>
			bubble.evaluate((element, expectedClip) => {
				const shape = element.querySelector<HTMLElement>('.material-add-bubble-shape')!;
				const path = element.querySelector<HTMLElement>('.material-add-bubble-path')!;
				return (
					element.dataset.addState === 'open' &&
					getComputedStyle(shape).scale === '1' &&
					shape.getAnimations().length === 0 &&
					path.style.clipPath === expectedClip
				);
			}, settledClip)
		)
		.toBe(true);
	const geometry = await card.evaluate((element) => {
		const group = element.querySelector('.material-add-bubble')!.getBoundingClientRect();
		const next = element.nextElementSibling!.getBoundingClientRect();
		const rect = element.getBoundingClientRect();
		return {
			bubbleTop: group.top,
			bubbleBottom: group.bottom,
			gapLeft: rect.right,
			gapRight: next.left,
			gapCenter: (rect.right + next.left) / 2
		};
	});
	const clip = {
		x: Math.floor(geometry.gapCenter - 40),
		y: Math.floor(geometry.bubbleTop - 2),
		width: 80,
		height: Math.ceil(geometry.bubbleBottom - geometry.bubbleTop + 4)
	};
	const png = await page.screenshot({ clip });
	const metrics = await page.evaluate(
		async ({ open, meta }) => {
			const img = new Image();
			img.src = 'data:image/png;base64,' + open;
			await img.decode();
			const canvas = document.createElement('canvas');
			canvas.width = img.width;
			canvas.height = img.height;
			const context = canvas.getContext('2d')!;
			context.drawImage(img, 0, 0);
			const pixels = context.getImageData(0, 0, img.width, img.height);
			const dpr = img.width / meta.clipWidth;
			const lum = (index: number) =>
				0.2126 * pixels.data[index] +
				0.7152 * pixels.data[index + 1] +
				0.0722 * pixels.data[index + 2];
			const coverage = (value: number) => Math.min(1, Math.max(0, (value - 16) / (255 - 16)));
			const topPx = (meta.bubbleTop - meta.clipY) * dpr;
			const bottomPx = (meta.bubbleBottom - meta.clipY) * dpr;
			const y0 = Math.max(0, Math.ceil(topPx));
			const y1 = Math.min(img.height, Math.floor(bottomPx));
			const rows: Array<{
				fromTop: number;
				fromBottom: number;
				width: number;
				center: number;
			}> = [];
			for (let y = y0; y < y1; y += 1) {
				const lums: number[] = [];
				for (let x = 0; x < img.width; x += 1) lums.push(lum((y * img.width + x) * 4));
				let first = 0;
				while (first < img.width && lums[first] < 32) first += 1;
				let last = img.width - 1;
				while (last >= 0 && lums[last] < 32) last -= 1;
				if (first >= img.width || last <= first) continue;
				const left = (first + 1 - coverage(lums[first])) / dpr + meta.clipX;
				const right = (last + coverage(lums[last])) / dpr + meta.clipX;
				rows.push({
					fromTop: (y + 0.5 - topPx) / dpr,
					fromBottom: (bottomPx - (y + 0.5)) / dpr,
					width: right - left,
					center: (left + right) / 2
				});
			}
			const silhouette = rows.filter((row) => row.width > 10);
			const maxCenterDev = Math.max(
				...silhouette.map((row) => Math.abs(row.center - meta.gapCenter))
			);
			const body = rows
				.filter((row) => row.width > 60)
				.map((row) => row.center)
				.sort((a, b) => a - b);
			const bodyCenter = body[Math.floor(body.length / 2)];
			const stems = rows.filter(
				(row) =>
					row.width > 10 &&
					((row.fromTop >= 4 && row.fromTop <= 20) || (row.fromBottom >= 4 && row.fromBottom <= 20))
			);
			const maxStemOffset = Math.max(...stems.map((row) => Math.abs(row.center - bodyCenter)));
			return {
				rows: rows.length,
				bodyCenter: +bodyCenter.toFixed(3),
				maxCenterDev: +maxCenterDev.toFixed(3),
				maxStemOffset: +maxStemOffset.toFixed(3)
			};
		},
		{
			open: png.toString('base64'),
			meta: {
				clipX: clip.x,
				clipY: clip.y,
				clipWidth: clip.width,
				gapCenter: geometry.gapCenter,
				bubbleTop: geometry.bubbleTop,
				bubbleBottom: geometry.bubbleBottom
			}
		}
	);
	return { ...metrics, gapCenter: geometry.gapCenter };
}

async function loadCount(page: Page, count: number) {
	const colours = Array.from({ length: count }, () => '101010');
	await page.goto('/');
	await page.evaluate(
		({ key, localeKey, state }) => {
			localStorage.setItem(key, JSON.stringify(state));
			localStorage.setItem(localeKey, 'en');
		},
		{ key: STORAGE_KEY, localeKey: LOCALE_KEY, state: stateWith({ colours }) }
	);
	await page.reload();
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(count);
	await page.evaluate(() => document.fonts.ready);
}

for (const config of [
	{ width: 1448, dpr: 1, counts: [4, 5, 6] },
	{ width: 1448, dpr: 2, counts: [4, 5, 6] },
	{ width: 1280, dpr: 2, counts: [5] }
]) {
	test.describe(`Add Color rendered pixel alignment at ${config.width}px @${config.dpr}x`, () => {
		test.use({
			viewport: { width: config.width, height: 1024 },
			deviceScaleFactor: config.dpr
		});
		test.describe.configure({ timeout: 120_000 });

		test('renders a symmetric silhouette centred on every fractional gap', async ({ page }) => {
			for (const count of config.counts) {
				await loadCount(page, count);
				const cards = page.locator('#palette [role="listitem"]');
				for (let gap = 0; gap < count - 1; gap += 1) {
					await page.mouse.move(2, 2);
					const alignment = await measureSilhouette(page, cards.nth(gap));
					const label = `${config.width}px @${config.dpr}x count ${count} gap ${gap + 1}`;
					expect(alignment.rows, label).toBeGreaterThanOrEqual(Math.round(112 * config.dpr) - 2);
					expect(Math.abs(alignment.bodyCenter - alignment.gapCenter), label).toBeLessThanOrEqual(
						0.2
					);
					expect(alignment.maxCenterDev, label).toBeLessThanOrEqual(0.35);
					expect(alignment.maxStemOffset, label).toBeLessThanOrEqual(0.25);
				}
			}
		});
	});
}
