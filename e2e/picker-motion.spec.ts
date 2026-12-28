import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import { expectAttributeAbsent, readStored, seed } from './helpers/state';
import {
	settleAnimations,
	transitionsOf,
	transitionEndMs,
	transitionFor,
	zeroTransitionDurations
} from './helpers/motion';

const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
const SLIDER_DELAYS = [0, 45, 90, 135] as const;

async function seedPicker(page: Page, overrides: Record<string, unknown> = {}) {
	await seed(page, { colours: BASE_COLOURS, ...overrides });
	await page.goto('/');
	const colours = (overrides.colours as string[] | undefined) ?? BASE_COLOURS;
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(colours.length);
	await page.evaluate(() => document.fonts.ready);
}

async function openPicker(card: Locator): Promise<Locator> {
	await card.hover({ position: { x: 20, y: 220 } });
	await card.getByRole('button', { name: 'Edit' }).click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await settleAnimations(card);
	return frame;
}

test('Color Picker opens and closes with the bounded 450ms choreography, focus restore and inert leaving state', async ({
	page
}) => {
	await seedPicker(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	await card.hover({ position: { x: 20, y: 220 } });
	await card.getByRole('button', { name: 'Edit' }).click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expect(card).toHaveAttribute('data-picker-open', 'true');
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	await expect(card.locator('.material-add-bubble')).toHaveCount(0);

	const [frameTransitions, handleTransitions] = await Promise.all([
		transitionsOf(frame),
		transitionsOf(frame.locator('.material-picker-handle'))
	]);
	expect(transitionFor(frameTransitions, 'translate').durationMs).toBeCloseTo(450, 0);
	expect(transitionFor(frameTransitions, 'translate').timing).toContain(
		'cubic-bezier(0.05, 0.4, 0.5, 1)'
	);
	expect(transitionFor(frameTransitions, 'opacity').durationMs).toBeCloseTo(300, 0);
	expect(transitionFor(handleTransitions, 'translate').durationMs).toBeCloseTo(450, 0);
	expect(transitionFor(handleTransitions, 'scale').durationMs).toBeCloseTo(350, 0);
	expect(transitionFor(handleTransitions, 'opacity').durationMs).toBeCloseTo(180, 0);

	const controls = frame.locator('[data-picker-enter]');
	await expect(controls).toHaveCount(2);
	let maxOpenEnd = Math.max(transitionEndMs(frameTransitions), transitionEndMs(handleTransitions));
	for (let index = 0; index < 2; index += 1) {
		const transitions = await transitionsOf(controls.nth(index));
		expect(transitionFor(transitions, 'opacity').durationMs).toBeCloseTo(165, 0);
		expect(transitionFor(transitions, 'translate').durationMs).toBeCloseTo(420, 0);
		expect(transitionFor(transitions, 'translate').timing).toContain(
			'cubic-bezier(0.3, -1.2, 0.16, 1.01)'
		);
		expect(transitionFor(transitions, 'scale').durationMs).toBeCloseTo(330, 0);
		for (const entry of transitions) expect(entry.delayMs).toBeCloseTo(30, 0);
		maxOpenEnd = Math.max(maxOpenEnd, transitionEndMs(transitions));
	}
	expect(maxOpenEnd).toBe(450);
	expect(maxOpenEnd).toBeLessThanOrEqual(450);

	await settleAnimations(card);
	await expect(frame).toHaveCSS('opacity', '1');
	await expect(frame).toBeFocused();
	await expect(frame.locator('.material-picker-card')).toBeVisible();

	await page.keyboard.press('Escape');
	await expectAttributeAbsent(card, 'data-picker-open');
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expect(frame).toHaveAttribute('data-picker-state', 'leaving');
	expect(await frame.evaluate((element) => (element as HTMLElement).inert)).toBe(true);
	await expect(frame).toHaveAttribute('aria-hidden', 'true');
	expect(await frame.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe('none');
	await expect(page.getByRole('dialog', { name: 'Colour picker' })).toHaveCount(0);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
	const edit = card.getByRole('button', { name: 'Edit' });
	await expect(edit).toBeFocused();
	await expect(card.locator('.material-add-bubble')).toHaveCount(0);

	const leavingFrameTransitions = await transitionsOf(frame);
	expect(transitionFor(leavingFrameTransitions, 'translate').durationMs).toBeCloseTo(450, 0);
	let maxExitEnd = transitionEndMs(leavingFrameTransitions);
	for (let index = 0; index < 2; index += 1) {
		const transitions = await transitionsOf(controls.nth(index));
		expect(transitionFor(transitions, 'translate').durationMs).toBeCloseTo(420, 0);
		for (const entry of transitions) expect(entry.delayMs).toBe(0);
		maxExitEnd = Math.max(maxExitEnd, transitionEndMs(transitions));
	}
	expect(maxExitEnd).toBe(450);
	expect(maxExitEnd).toBeLessThanOrEqual(450);

	await expect(frame).toHaveCount(0);
	await expectAttributeAbsent(card, 'data-picker-closing');
	await expect(card.locator('.material-add-bubble')).toHaveCount(1);
});

test('Color Picker reopen mid-close retargets, and X/outside close restore logical state', async ({
	page
}) => {
	await seedPicker(page);
	const card = page.locator('#palette [role="listitem"]').nth(0);
	const frame = await openPicker(card);
	await frame.evaluate((element) => {
		element.dataset.testFrame = 'original';
	});
	await page.keyboard.press('Escape');
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expect(frame).toHaveAttribute('data-picker-state', 'leaving');

	await card.getByRole('button', { name: 'Edit' }).click();
	await expect(card).toHaveAttribute('data-picker-open', 'true');
	await expectAttributeAbsent(card, 'data-picker-closing');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expect(frame).toHaveAttribute('data-test-frame', 'original');
	await expect(card.locator('[data-picker-frame]')).toHaveCount(1);
	expect(await frame.evaluate((element) => (element as HTMLElement).inert)).toBe(false);
	await expect(frame).not.toHaveAttribute('aria-hidden', /.*/);
	await settleAnimations(card);
	await expect(frame).toHaveCount(1);
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expectAttributeAbsent(card, 'data-picker-closing');

	await frame.getByRole('button', { name: 'Close colour picker' }).click();
	await expect(frame).toHaveAttribute('data-picker-state', 'leaving');
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expect(card.getByRole('button', { name: 'Edit' })).toBeFocused();
	await expect(frame).toHaveCount(0);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);

	const reopenedFrame = await openPicker(card);
	await page.mouse.click(2, 2);
	await expectAttributeAbsent(card, 'data-picker-open');
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expect(reopenedFrame).toHaveAttribute('data-picker-state', 'leaving');
	await expect(reopenedFrame).toHaveCount(0);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
});

test('split picker frame stays absolutely positioned and in the top half while closing', async ({
	page
}) => {
	await seedPicker(page, { activeView: 'split', colorblindType: 'protanopia' });
	const card = page.locator('#palette [role="listitem"]').nth(0);
	await expect(card).toHaveAttribute('data-view', 'split');
	const frame = await openPicker(card);
	await page.locator('button[aria-label="Close colour picker"]').click();
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expectAttributeAbsent(card, 'data-picker-open');
	await expect(frame).toHaveAttribute('data-picker-state', 'leaving');
	expect(await frame.evaluate((element) => getComputedStyle(element).position)).toBe('absolute');
	expect(await frame.evaluate((element) => getComputedStyle(element).paddingTop)).toBe('40px');
	const cardBox = await card.boundingBox();
	if (!cardBox) throw new Error('missing split card box');
	const layout = await frame.evaluate((element) => {
		const style = getComputedStyle(element);
		return {
			position: style.position,
			top: style.top,
			left: style.left,
			right: style.right,
			height: Number.parseFloat(style.height),
			paddingTop: style.paddingTop
		};
	});
	expect(layout.position).toBe('absolute');
	expect(layout.top).toBe('0px');
	expect(layout.left).toBe('0px');
	expect(layout.right).toBe('0px');
	expect(layout.height).toBeLessThanOrEqual(cardBox.height / 2);
	expect(layout.paddingTop).toBe('40px');
	await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');
	await expect(frame).toHaveCount(0);
	await expect(card.locator('.material-swatch-actions')).toBeVisible();
});

test('format change height and slider stagger stay within 395ms while shared dropdown timing is unchanged', async ({
	page
}) => {
	await seedPicker(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const frame = await openPicker(card);
	const picker = frame.locator('.material-picker-card');
	const sliders = picker.locator('.material-picker-sliders');
	await expect(picker).toHaveAttribute('data-format', 'hex');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'idle');
	expect(
		zeroTransitionDurations(await transitionsOf(picker.locator('.material-picker-slider').first()))
	).toBe(true);
	expect(Math.round((await sliders.boundingBox())!.height)).toBe(31);

	await frame.getByRole('button', { name: 'Colour format Hex' }).click();
	const menu = page.getByRole('menu');
	await expect(menu).toBeVisible();
	const menuMotion = await menu.evaluate((element) => {
		const row = element.querySelector('.motion-option-row')!;
		const chevron = document.querySelector('.menu-chevron')!;
		return {
			listAnimation: getComputedStyle(element).animationName,
			rowAnimation: getComputedStyle(row).animationName,
			chevronProperty: getComputedStyle(chevron).transitionProperty,
			chevronDuration: getComputedStyle(chevron).transitionDuration
		};
	});
	expect(menuMotion.listAnimation).toContain('motion-option-list-in-height');
	expect(menuMotion.rowAnimation).toContain('motion-option-row-in-position');
	expect(menuMotion.chevronProperty).toContain('transform');
	expect(menuMotion.chevronDuration).toBe('0.25s');

	await page.getByRole('menuitemradio', { name: 'HSB' }).click();
	await expect(picker).toHaveAttribute('data-format', 'hsb');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'open');
	await expect(frame.getByRole('button', { name: 'Colour format HSB' })).toBeVisible();
	const heightTransition = transitionFor(await transitionsOf(sliders), 'height');
	expect(heightTransition.durationMs).toBeCloseTo(220, 0);
	expect(heightTransition.timing).toContain('cubic-bezier(0.42, 0, 0.58, 1)');
	const wrappers = picker.locator('.material-picker-slider');
	await expect(wrappers).toHaveCount(3);
	let maxRowEnd = 0;
	for (let index = 0; index < 3; index += 1) {
		const transitions = await transitionsOf(wrappers.nth(index));
		const translate = transitionFor(transitions, 'translate');
		const scale = transitionFor(transitions, 'scale');
		const opacity = transitionFor(transitions, 'opacity');
		expect(translate.durationMs).toBeCloseTo(260, 0);
		expect(scale.durationMs).toBeCloseTo(200, 0);
		expect(opacity.durationMs).toBeCloseTo(110, 0);
		expect(translate.timing).toContain('cubic-bezier(0.3, -1.2, 0.45, 1)');
		expect(scale.timing).toContain('cubic-bezier(0.15, 0.52, 0.5, 1)');
		expect(opacity.timing).toContain('cubic-bezier(0.09, 0.55, 0.5, 1)');
		expect(translate.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		expect(scale.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		expect(opacity.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		maxRowEnd = Math.max(
			maxRowEnd,
			transitionEndMs(transitions),
			transitionEndMs([translate]),
			transitionEndMs([scale]),
			transitionEndMs([opacity])
		);
	}
	expect(maxRowEnd).toBe(350);
	expect(maxRowEnd).toBeLessThanOrEqual(450);
	await expect
		.poll(() => sliders.evaluate((element) => getComputedStyle(element).height))
		.toBe('101px');
	expect(Math.round((await picker.boundingBox())!.height)).toBe(283);
	const hex = frame.getByLabel('Hex value');
	await expect(hex).toHaveValue('E7EB90');
	await hex.fill('aabbcc');
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).colours[0]).toBe('aabbcc');
	await expect(hex).toHaveValue('AABBCC');

	await frame.getByRole('button', { name: 'Colour format HSB' }).click();
	await page.getByRole('menuitemradio', { name: 'CMYK' }).click();
	await expect(picker).toHaveAttribute('data-format', 'cmyk');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'open');
	await expect(wrappers).toHaveCount(4);
	await expect(picker.getByRole('button', { name: /Colour format/ })).toHaveCount(1);
	const fourthTransitions = await transitionsOf(wrappers.nth(3));
	const fourthTranslate = transitionFor(fourthTransitions, 'translate');
	expect(fourthTranslate.delayMs).toBeCloseTo(SLIDER_DELAYS[3], 0);
	expect(transitionEndMs([fourthTranslate])).toBe(395);
	expect(transitionEndMs([transitionFor(fourthTransitions, 'scale')])).toBe(335);
	expect(transitionEndMs([transitionFor(fourthTransitions, 'opacity')])).toBe(245);
	expect(transitionFor(await transitionsOf(sliders), 'height').durationMs).toBeCloseTo(220, 0);
	await expect
		.poll(() => sliders.evaluate((element) => getComputedStyle(element).height))
		.toBe('136px');
	expect(Math.round((await picker.boundingBox())!.height)).toBe(318);
	await expect(picker.getByRole('button', { name: 'Colour format CMYK' })).toBeVisible();
});

test('Color Picker and format change snap at 0ms under OS reduced motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedPicker(page);
	expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
		true
	);
	const card = page.locator('#palette [role="listitem"]').nth(0);
	await card.hover({ position: { x: 20, y: 220 } });
	await card.getByRole('button', { name: 'Edit' }).click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	for (const element of [
		frame,
		frame.locator('.material-picker-handle'),
		frame.locator('[data-picker-enter]').first()
	]) {
		expect(zeroTransitionDurations(await transitionsOf(element))).toBe(true);
	}
	await expect(frame).toHaveCSS('opacity', '1');

	const picker = frame.locator('.material-picker-card');
	const sliders = picker.locator('.material-picker-sliders');
	await frame.getByRole('button', { name: 'Colour format Hex' }).click();
	await page.getByRole('menuitemradio', { name: 'HSB' }).click();
	await expect(picker).toHaveAttribute('data-format', 'hsb');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'idle');
	expect(zeroTransitionDurations(await transitionsOf(sliders))).toBe(true);
	expect(Math.round((await sliders.boundingBox())!.height)).toBe(101);
	expect(Math.round((await picker.boundingBox())!.height)).toBe(283);
	await expect
		.poll(() =>
			picker
				.locator('.material-picker-slider')
				.first()
				.evaluate((el) => getComputedStyle(el).opacity)
		)
		.toBe('1');
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

	await page.keyboard.press('Escape');
	await expect(frame).toHaveCount(0);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
	await expect(card.getByRole('button', { name: 'Edit' })).toBeFocused();
	await expect(card.locator('.material-add-bubble')).toHaveCount(1);
});

test('Color Picker and format change snap at 0ms under the manual reduce-motion attribute', async ({
	page
}) => {
	await seedPicker(page);
	await page.evaluate(() => {
		document.documentElement.dataset.reduceMotion = 'true';
	});
	const card = page.locator('#palette [role="listitem"]').nth(0);
	await card.hover({ position: { x: 20, y: 220 } });
	await card.getByRole('button', { name: 'Edit' }).click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	expect(zeroTransitionDurations(await transitionsOf(frame))).toBe(true);
	const picker = frame.locator('.material-picker-card');
	const sliders = picker.locator('.material-picker-sliders');
	await frame.getByRole('button', { name: 'Colour format Hex' }).click();
	await page.getByRole('menuitemradio', { name: 'RGB' }).click();
	await expect(picker).toHaveAttribute('data-format', 'rgb');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'idle');
	expect(zeroTransitionDurations(await transitionsOf(sliders))).toBe(true);
	expect(Math.round((await sliders.boundingBox())!.height)).toBe(101);
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
	await page.keyboard.press('Escape');
	await expect(frame).toHaveCount(0);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
});
