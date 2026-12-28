import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import { seed } from './helpers/state';
import {
	settleAnimations,
	transitionsOf,
	transitionEndMs,
	transitionFor,
	zeroTransitionDurations
} from './helpers/motion';

const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];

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

test('Add Color enter exposes the bounded 210ms choreography, shape and immediate add', async ({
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
	const disc = bubble.locator('.material-add-bubble-disc');
	const vector = bubble.locator('.material-add-bubble-vector').first();
	const plus = bubble.locator('.material-add-bubble-plus');
	const [buttonTransitions, discTransitions, vectorTransitions, plusTransitions] =
		await Promise.all([
			transitionsOf(button),
			transitionsOf(disc),
			transitionsOf(vector),
			transitionsOf(plus)
		]);
	const plusRotate = transitionFor(plusTransitions, 'rotate');
	expect(transitionFor(discTransitions, 'scale').durationMs).toBeCloseTo(180, 0);
	expect(transitionFor(discTransitions, 'scale').timing).toContain(
		'cubic-bezier(0, 0, 0.206, 0.995)'
	);
	expect(transitionFor(buttonTransitions, 'scale').durationMs).toBeCloseTo(180, 0);
	expect(transitionFor(vectorTransitions, 'scale').durationMs).toBeCloseTo(140, 0);
	expect(transitionFor(vectorTransitions, 'scale').timing).toContain(
		'cubic-bezier(0, 0, 0.189, 0.991)'
	);
	expect(plusRotate.durationMs).toBeCloseTo(180, 0);
	expect(plusRotate.delayMs).toBeCloseTo(30, 0);
	expect(transitionFor(plusTransitions, 'scale').durationMs).toBeCloseTo(180, 0);
	const enterEnd = Math.max(
		transitionEndMs(buttonTransitions),
		transitionEndMs(discTransitions),
		transitionEndMs(vectorTransitions),
		transitionEndMs(plusTransitions)
	);
	expect(enterEnd).toBe(210);
	expect(enterEnd).toBeLessThanOrEqual(250);
	expect(Math.max(...plusTransitions.map((entry) => entry.delayMs))).toBeLessThanOrEqual(30);

	await settleAnimations(card);
	const shape = await bubble.evaluate((element) => {
		const box = (node: Element | null) => {
			if (!node) return null;
			const rect = node.getBoundingClientRect();
			return { width: rect.width, height: rect.height };
		};
		return {
			group: box(element),
			disc: box(element.querySelector('.material-add-bubble-disc')),
			button: box(element.querySelector('.material-add-bubble-button')),
			plus: box(element.querySelector('.material-add-bubble-plus')),
			vectors: Array.from(element.querySelectorAll('.material-add-bubble-vector')).map((node) =>
				box(node)
			)
		};
	});
	expect(shape.disc?.width).toBeCloseTo(68, 1);
	expect(shape.disc?.height).toBeCloseTo(68, 1);
	expect(shape.button?.width).toBeCloseTo(68, 1);
	expect(shape.button?.height).toBeCloseTo(68, 1);
	expect(shape.plus?.width).toBeCloseTo(56, 1);
	expect(shape.plus?.height).toBeCloseTo(56, 1);
	expect(shape.vectors).toHaveLength(2);
	for (const vector of shape.vectors) {
		expect(vector?.width).toBeCloseTo(55, 1);
		expect(vector?.height).toBeCloseTo(36, 1);
	}
	expect(shape.group?.width).toBeCloseTo(68, 1);
	expect(shape.group?.height).toBeCloseTo(112.16, 1);
	await expect.poll(() => disc.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	await expect
		.poll(() => plus.evaluate((element) => getComputedStyle(element).rotate))
		.toBe('0deg');
	expect(await page.locator('[title]').count()).toBe(0);

	await button.click();
	await expect(cards).toHaveCount(6);
});

test('Add Color exit is bounded at 180ms and rapid leave/re-enter retargets', async ({ page }) => {
	await seedAdd(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const bubble = bubbleOf(card);
	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	await settleAnimations(card);

	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	const button = bubble.locator('.material-add-bubble-button');
	const disc = bubble.locator('.material-add-bubble-disc');
	const vector = bubble.locator('.material-add-bubble-vector').first();
	const plus = bubble.locator('.material-add-bubble-plus');
	const [buttonTransitions, discTransitions, vectorTransitions, plusTransitions] =
		await Promise.all([
			transitionsOf(button),
			transitionsOf(disc),
			transitionsOf(vector),
			transitionsOf(plus)
		]);
	expect(transitionFor(discTransitions, 'scale').timing).toContain(
		'cubic-bezier(0, 0, 0.409, 0.994)'
	);
	expect(transitionFor(vectorTransitions, 'scale').timing).toContain(
		'cubic-bezier(0.002, 0, 0, 1.005)'
	);
	expect(transitionFor(plusTransitions, 'opacity').durationMs).toBeCloseTo(150, 0);
	expect(plusTransitions.some((entry) => entry.property === 'rotate')).toBe(false);
	const exitEnd = Math.max(
		transitionEndMs(buttonTransitions),
		transitionEndMs(discTransitions),
		transitionEndMs(vectorTransitions),
		transitionEndMs(plusTransitions)
	);
	expect(exitEnd).toBe(180);
	expect(exitEnd).toBeLessThanOrEqual(250);
	await settleAnimations(card);
	await expect.poll(() => disc.evaluate((element) => getComputedStyle(element).opacity)).toBe('0');
	await expect.poll(() => disc.evaluate((element) => getComputedStyle(element).scale)).toBe('1.2');

	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	await page.mouse.move(2, 2);
	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	await settleAnimations(card);
	await expect.poll(() => disc.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	await expect.poll(() => disc.evaluate((element) => getComputedStyle(element).scale)).toBe('1');
});

test('Add Color snaps at 0ms under OS reduced motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedAdd(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const bubble = bubbleOf(card);
	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	const parts = [
		bubble.locator('.material-add-bubble-button'),
		bubble.locator('.material-add-bubble-disc'),
		bubble.locator('.material-add-bubble-vector').first(),
		bubble.locator('.material-add-bubble-plus')
	];
	for (const part of parts) {
		expect(zeroTransitionDurations(await transitionsOf(part))).toBe(true);
		expect(await part.evaluate((element) => element.getAnimations().length)).toBe(0);
	}
	await expect
		.poll(() =>
			bubble
				.locator('.material-add-bubble-disc')
				.evaluate((element) => getComputedStyle(element).opacity)
		)
		.toBe('1');
	await expect
		.poll(() =>
			bubble
				.locator('.material-add-bubble-plus')
				.evaluate((element) => getComputedStyle(element).opacity)
		)
		.toBe('1');

	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	await expect
		.poll(() =>
			bubble
				.locator('.material-add-bubble-disc')
				.evaluate((element) => getComputedStyle(element).opacity)
		)
		.toBe('0');
	await hoverCard(card);
	await bubble.locator('.material-add-bubble-button').click();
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
		bubble.locator('.material-add-bubble-disc'),
		bubble.locator('.material-add-bubble-vector').first(),
		bubble.locator('.material-add-bubble-plus')
	]) {
		expect(zeroTransitionDurations(await transitionsOf(part))).toBe(true);
	}
	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
