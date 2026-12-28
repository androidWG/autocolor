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
import { addColorPath } from '../src/lib/ui/add-color';

const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
const COLLAPSED_PATH = addColorPath({ progress: 0 });
const EXPANDED_PATH = addColorPath({ progress: 1 });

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
	await expect.poll(() => path.getAttribute('d')).toBe(EXPANDED_PATH);
	const geometry = await bubble.evaluate((element) => {
		const box = (node: Element | null) => {
			if (!node) return null;
			const rect = node.getBoundingClientRect();
			return { width: rect.width, height: rect.height };
		};
		return {
			group: box(element),
			shape: box(element.querySelector('.material-add-bubble-shape')),
			shapePaths: element.querySelectorAll('.material-add-bubble-shape path').length,
			disc: element.querySelector('.material-add-bubble-disc') !== null,
			vectors: element.querySelectorAll('.material-add-bubble-vector').length,
			button: box(element.querySelector('.material-add-bubble-button')),
			plus: box(element.querySelector('.material-add-bubble-plus'))
		};
	});
	expect(geometry.shape?.width).toBeCloseTo(68, 1);
	expect(geometry.shape?.height).toBeCloseTo(112.16, 1);
	expect(geometry.shapePaths).toBe(1);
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
	const button = bubble.locator('.material-add-bubble-button');
	const shape = bubble.locator('.material-add-bubble-shape');
	const path = bubble.locator('.material-add-bubble-path');
	const plus = bubble.locator('.material-add-bubble-plus');
	await expect.poll(() => path.getAttribute('d')).toBe(EXPANDED_PATH);

	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	const [buttonTransitions, shapeTransitions, plusTransitions] = await Promise.all([
		transitionsOf(button),
		transitionsOf(shape),
		transitionsOf(plus)
	]);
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
	await settleAnimations(card);
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).opacity)).toBe('0');
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).scale)).toBe('1.2');
	await expect.poll(() => path.getAttribute('d')).toBe(COLLAPSED_PATH);

	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	await hoverCard(card);
	await expect(bubble).toHaveAttribute('data-add-state', 'open');
	await settleAnimations(card);
	await expect.poll(() => path.getAttribute('d')).toBe(EXPANDED_PATH);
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
	await expect.poll(() => path.getAttribute('d')).toBe(EXPANDED_PATH);
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	await expect.poll(() => plus.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');

	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	await expect.poll(() => shape.evaluate((element) => getComputedStyle(element).opacity)).toBe('0');
	await expect.poll(() => path.getAttribute('d')).toBe(COLLAPSED_PATH);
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
	await expect.poll(() => path.getAttribute('d')).toBe(EXPANDED_PATH);
	await page.mouse.move(2, 2);
	await expect(bubble).toHaveAttribute('data-add-state', 'closed');
	await expect.poll(() => path.getAttribute('d')).toBe(COLLAPSED_PATH);
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
