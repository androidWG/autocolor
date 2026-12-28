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
import {
	MOTION_DURATION,
	MOTION_EASE,
	MOTION_SEQUENCE_CAP_MS,
	PICKER_SLIDER_DELAYS
} from '../src/lib/ui/motion';

const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
const SLIDER_DELAYS = PICKER_SLIDER_DELAYS;

interface SliderSample {
	state: string | null;
	channels: string;
}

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
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	await settleAnimations(card);
	return frame;
}

async function startSlidersRecorder(picker: Locator) {
	await picker.evaluate((element) => {
		const sliders = element.querySelector<HTMLElement>('.material-picker-sliders')!;
		const record: { samples: SliderSample[] } = { samples: [] };
		(window as unknown as { __sliderRecord?: typeof record }).__sliderRecord = record;
		let lastKey = '';
		const sample = () => {
			const rows = Array.from(sliders.querySelectorAll<HTMLElement>('.material-picker-slider'));
			const channels = rows
				.map((row) => `${row.dataset.pickerChannel ?? '?'}:${row.dataset.pickerSliderPhase ?? '?'}`)
				.join(',');
			const state = sliders.dataset.pickerSlidersState ?? null;
			const key = `${state}|${channels}`;
			if (key === lastKey) return;
			lastKey = key;
			record.samples.push({ state, channels });
		};
		sample();
		const observer = new MutationObserver(sample);
		observer.observe(sliders, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: [
				'data-picker-sliders-state',
				'data-picker-channel',
				'data-picker-slider-phase'
			]
		});
	});
}

async function readSliderRecorder(picker: Locator): Promise<SliderSample[]> {
	return picker.evaluate(
		() =>
			(window as unknown as { __sliderRecord?: { samples: SliderSample[] } }).__sliderRecord
				?.samples ?? []
	);
}

test('Color Picker opens from Edit and pointer close on the X restores hover controls without a tooltip pop', async ({
	page
}) => {
	await seedPicker(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	await card.hover({ position: { x: 20, y: 220 } });
	const remove = card.locator('[data-controls-role="remove"]');
	await expect(remove).toHaveCSS('opacity', '1');
	const sourceBox = (await remove.boundingBox())!;
	expect(sourceBox.width).toBeCloseTo(44, 0);
	const sourceCx = sourceBox.x + sourceBox.width / 2;
	const sourceCy = sourceBox.y + sourceBox.height / 2;

	await card.getByRole('button', { name: 'Edit' }).click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expect(card).toHaveAttribute('data-picker-open', 'true');
	await expect(frame).toBeFocused();
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	await settleAnimations(card);
	const closeButton = frame.getByRole('button', { name: 'Close colour picker' });
	await expect(closeButton).toHaveCount(1);
	await expect(card.locator('button[aria-label="Close colour picker"]')).toHaveCount(1);
	const closeBox = (await closeButton.boundingBox())!;
	expect(closeBox.width).toBeCloseTo(46, 0);
	expect(closeBox.height).toBeCloseTo(46, 0);
	expect(Math.abs(closeBox.x + closeBox.width / 2 - sourceCx)).toBeLessThanOrEqual(0.6);
	const pickerCardBox = (await frame.locator('.material-picker-card').boundingBox())!;
	expect(closeBox.y).toBeGreaterThanOrEqual(pickerCardBox.y + pickerCardBox.height - 0.5);

	// Pointer close on the X: logical close is immediate, the leaving frame stays
	// inert, no tooltip opens, and the returned pill settles with focus on Edit.
	await closeButton.click();
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expectAttributeAbsent(card, 'data-picker-open');
	await expect(frame).toHaveAttribute('data-picker-state', 'leaving');
	await expect(frame).toHaveAttribute('aria-hidden', 'true');
	expect(await frame.evaluate((element) => (element as HTMLElement).inert)).toBe(true);
	const controls = card.locator('.material-swatch-controls');
	await expect(controls).toHaveCount(1);
	await expect(card.getByRole('button', { name: 'Edit' })).toBeFocused();
	await expect(page.getByRole('tooltip')).toHaveCount(0);

	await expect(frame).toHaveCount(0);
	await expectAttributeAbsent(card, 'data-picker-closing');
	await expect(page.getByRole('button', { name: 'Close colour picker' })).toHaveCount(0);
	await expect(controls.locator('[data-controls-role="remove"]')).toHaveCSS(
		'visibility',
		'visible'
	);
	await expect(controls.locator('[data-controls-role="remove"]')).toHaveCSS('opacity', '1');
	await expect(controls).toHaveCSS('height', '212px');
	await expect(controls).toHaveCSS('opacity', '1');
	await expect(card.getByRole('button', { name: 'Edit' })).toBeFocused();
	await expect(page.getByRole('tooltip')).toHaveCount(0);
	const finalBox = (await controls.locator('[data-controls-role="remove"]').boundingBox())!;
	expect(finalBox.width).toBeCloseTo(44, 0);
	expect(Math.abs(finalBox.x + finalBox.width / 2 - sourceCx)).toBeLessThanOrEqual(0.6);
	expect(Math.abs(finalBox.y + finalBox.height / 2 - sourceCy)).toBeLessThanOrEqual(0.6);
	await expect(card.locator('.material-add-bubble')).toHaveCount(1);
});

test('Color Picker reopen mid-close retargets the same X frame, and X/outside close restore logical state', async ({
	page
}) => {
	await seedPicker(page);
	const card = page.locator('#palette [role="listitem"]').nth(0);
	const frame = await openPicker(card);
	await frame.evaluate((element) => {
		element.dataset.testFrame = 'original';
	});
	await frame
		.locator('.material-picker-close-wrap button[aria-label="Close colour picker"]')
		.evaluate((element) => {
			element.dataset.testClose = 'original';
		});
	await page.keyboard.press('Escape');
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expect(frame).toHaveAttribute('data-picker-state', 'leaving');

	// Reopen while the frame is still leaving; direct DOM activation avoids
	// Playwright waiting for the returning controls to finish sliding in.
	await card
		.getByRole('button', { name: 'Edit' })
		.evaluate((element) => (element as HTMLButtonElement).click());
	await expect(card).toHaveAttribute('data-picker-open', 'true');
	await expectAttributeAbsent(card, 'data-picker-closing');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expect(frame).toHaveAttribute('data-test-frame', 'original');
	await expect(frame.locator('[data-test-close="original"]')).toHaveCount(1);
	await expect(card.locator('[data-picker-frame]')).toHaveCount(1);
	expect(await frame.evaluate((element) => (element as HTMLElement).inert)).toBe(false);
	await expect(frame).not.toHaveAttribute('aria-hidden', /.*/);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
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
	await expect(frame.getByRole('button', { name: 'Close colour picker' })).toHaveCount(0);
	await expect(card.getByRole('button', { name: 'Close colour picker' })).toHaveCount(1);
	await card.getByRole('button', { name: 'Close colour picker' }).click();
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

test('format change keeps shared slider nodes, exits old rows first and stays within 420ms', async ({
	page
}) => {
	await seedPicker(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const frame = await openPicker(card);
	const picker = frame.locator('.material-picker-card');
	const sliders = picker.locator('.material-picker-sliders');
	const rows = picker.locator('.material-picker-slider');
	await expect(picker).toHaveAttribute('data-format', 'hex');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'idle');
	await expect(rows).toHaveCount(1);
	expect(zeroTransitionDurations(await transitionsOf(rows.first()))).toBe(true);
	expect(Math.round((await sliders.boundingBox())!.height)).toBe(31);
	await picker
		.locator('[data-picker-channel="h"]')
		.evaluate((element) => element.setAttribute('data-test-identity', 'hue-node'));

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

	// Hex→HSB shares Hue; Saturation and Value enter staggered with no outgoing rows.
	await page.getByRole('menuitemradio', { name: 'HSB' }).click();
	await expect(picker).toHaveAttribute('data-format', 'hsb');
	await expect(frame.getByRole('button', { name: 'Colour format HSB' })).toBeVisible();
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'open');
	await expect(picker.locator('[data-picker-channel="h"]')).toHaveAttribute(
		'data-test-identity',
		'hue-node'
	);
	const hsbChannels = await rows.evaluateAll((elements) =>
		elements.map((element) => (element as HTMLElement).dataset.pickerChannel)
	);
	expect(hsbChannels).toEqual(['h', 's', 'v']);
	const hueRow = picker.locator('[data-picker-channel="h"]');
	expect(zeroTransitionDurations(await transitionsOf(hueRow))).toBe(true);
	await expect(hueRow).toHaveAttribute('data-picker-slider-phase', 'stable');
	const hsbIncoming = picker.locator(
		'.material-picker-slider[data-picker-slider-phase="entering"]'
	);
	await expect(hsbIncoming).toHaveCount(2);
	expect(
		await hsbIncoming.evaluateAll((elements) =>
			elements.map((element) => (element as HTMLElement).dataset.pickerChannel)
		)
	).toEqual(['s', 'v']);
	const heightTransition = transitionFor(await transitionsOf(sliders), 'height');
	expect(heightTransition.durationMs).toBeCloseTo(MOTION_DURATION.pickerFormat, 0);
	expect(heightTransition.timing).toContain(MOTION_EASE.formatMorph);
	for (const [index, channel] of (['s', 'v'] as const).entries()) {
		const selected = picker.locator(`[data-picker-channel="${channel}"]`);
		const transitions = await transitionsOf(selected);
		const translate = transitionFor(transitions, 'translate');
		const scale = transitionFor(transitions, 'scale');
		const opacity = transitionFor(transitions, 'opacity');
		expect(translate.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderSlide, 0);
		expect(translate.timing).toContain(MOTION_EASE.rise);
		expect(scale.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderScale, 0);
		expect(scale.timing).toContain(MOTION_EASE.pop);
		expect(opacity.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderFade, 0);
		expect(opacity.timing).toContain(MOTION_EASE.reveal);
		expect(translate.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		expect(scale.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		expect(opacity.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
	}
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

	// HSB→HSL keeps Hue and Saturation nodes, removes Value after its exit delay,
	// then brings in Lightness after the outgoing row has finished.
	await picker
		.locator('[data-picker-channel="s"]')
		.evaluate((element) => element.setAttribute('data-test-identity', 'sat-node'));
	await startSlidersRecorder(picker);
	await frame.getByRole('button', { name: 'Colour format HSB' }).click();
	await page.getByRole('menuitemradio', { name: 'HSL' }).click();
	await expect(picker).toHaveAttribute('data-format', 'hsl');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'open');
	await expect(rows).toHaveCount(3);
	expect(
		await rows.evaluateAll((elements) =>
			elements.map((element) => (element as HTMLElement).dataset.pickerChannel)
		)
	).toEqual(['h', 's', 'l']);
	await expect(picker.locator('[data-picker-channel="h"]')).toHaveAttribute(
		'data-test-identity',
		'hue-node'
	);
	await expect(picker.locator('[data-picker-channel="s"]')).toHaveAttribute(
		'data-test-identity',
		'sat-node'
	);
	await expect(picker.locator('[data-picker-channel="v"]')).toHaveCount(0);
	const hsbToHsl = await readSliderRecorder(picker);
	const exitSampleIndex = hsbToHsl.findIndex(
		(sample) => sample.state === 'exiting' && sample.channels === 'h:stable,s:stable,v:exiting'
	);
	expect(exitSampleIndex, 'HSB rows exit first').toBeGreaterThanOrEqual(0);
	expect(
		hsbToHsl.some((sample) => sample.channels.includes('l:') && sample.channels.includes('v:'))
	).toBe(false);
	const firstLightness = hsbToHsl.findIndex((sample) => sample.channels.includes('l:'));
	expect(firstLightness).toBeGreaterThan(exitSampleIndex);
	expect(hsbToHsl[firstLightness].channels).toContain('l:entering');
	const lightness = picker.locator('[data-picker-channel="l"]');
	const lightnessTransitions = await transitionsOf(lightness);
	expect(transitionFor(lightnessTransitions, 'translate').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerSliderSlide,
		0
	);
	expect(transitionFor(lightnessTransitions, 'translate').delayMs).toBeCloseTo(SLIDER_DELAYS[0], 0);
	expect(
		MOTION_DURATION.pickerSliderExit + SLIDER_DELAYS[0] + MOTION_DURATION.pickerSliderSlide
	).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
	expect(transitionFor(await transitionsOf(sliders), 'height').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerFormat,
		0
	);

	// HSL→CMYK replaces all rows: HSL exits first, CMYK enters with 0/40/80/120ms
	// stagger (80 + 120 + 220 = 420ms total).
	await startSlidersRecorder(picker);
	await frame.getByRole('button', { name: 'Colour format HSL' }).click();
	await page.getByRole('menuitemradio', { name: 'CMYK' }).click();
	await expect(picker).toHaveAttribute('data-format', 'cmyk');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'open');
	await expect(rows).toHaveCount(4);
	expect(
		await rows.evaluateAll((elements) =>
			elements.map((element) => (element as HTMLElement).dataset.pickerChannel)
		)
	).toEqual(['c', 'm', 'y', 'k']);
	const hslToCmyk = await readSliderRecorder(picker);
	const allExitIndex = hslToCmyk.findIndex(
		(sample) => sample.state === 'exiting' && sample.channels === 'h:exiting,s:exiting,l:exiting'
	);
	expect(allExitIndex, 'HSL rows exit first').toBeGreaterThanOrEqual(0);
	expect(
		hslToCmyk.some((sample) => /[cmyk]:/.test(sample.channels) && /[hsl]:/.test(sample.channels))
	).toBe(false);
	const firstIncomingIndex = hslToCmyk.findIndex((sample) => /[cmyk]:/.test(sample.channels));
	expect(firstIncomingIndex).toBeGreaterThan(allExitIndex);
	expect(hslToCmyk[firstIncomingIndex].channels).toContain('c:entering');
	const cmykChannels = ['c', 'm', 'y', 'k'] as const;
	const rowEnds: number[] = [];
	for (const [index, channel] of cmykChannels.entries()) {
		const selected = picker.locator(`[data-picker-channel="${channel}"]`);
		await expect(selected).toHaveAttribute('data-picker-slider-phase', 'entering');
		const transitions = await transitionsOf(selected);
		const translate = transitionFor(transitions, 'translate');
		const scale = transitionFor(transitions, 'scale');
		const opacity = transitionFor(transitions, 'opacity');
		expect(translate.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderSlide, 0);
		expect(scale.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderScale, 0);
		expect(opacity.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderFade, 0);
		expect(translate.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		expect(scale.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		expect(opacity.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		rowEnds.push(transitionEndMs(transitions));
	}
	expect(SLIDER_DELAYS).toEqual([0, 40, 80, 120]);
	expect(Math.max(...rowEnds)).toBe(340);
	const formatSpan =
		MOTION_DURATION.pickerSliderExit +
		SLIDER_DELAYS[SLIDER_DELAYS.length - 1] +
		MOTION_DURATION.pickerSliderSlide;
	expect(formatSpan).toBe(420);
	expect(formatSpan).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
	expect(transitionFor(await transitionsOf(sliders), 'height').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerFormat,
		0
	);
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
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	const closeWrap = frame.locator('.material-picker-close-wrap');
	const closeButton = frame.getByRole('button', { name: 'Close colour picker' });
	await expect(closeWrap).toHaveAttribute('data-picker-x-morph', 'idle');
	await expect(closeButton).toHaveCount(1);
	expect((await closeButton.boundingBox())!.width).toBeCloseTo(46, 0);
	for (const element of [
		frame,
		frame.locator('.material-picker-handle'),
		frame.locator('[data-picker-enter]').first(),
		closeWrap,
		closeButton
	]) {
		expect(zeroTransitionDurations(await transitionsOf(element))).toBe(true);
	}
	const picker = frame.locator('.material-picker-card');
	await expect(picker).toHaveCSS('opacity', '1');
	const sliders = picker.locator('.material-picker-sliders');
	await frame.getByRole('button', { name: 'Colour format Hex' }).click();
	await page.getByRole('menuitemradio', { name: 'HSB' }).click();
	await expect(picker).toHaveAttribute('data-format', 'hsb');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'idle');
	expect(zeroTransitionDurations(await transitionsOf(sliders))).toBe(true);
	expect(Math.round((await sliders.boundingBox())!.height)).toBe(101);
	expect(Math.round((await picker.boundingBox())!.height)).toBe(283);
	const rows = picker.locator('.material-picker-slider');
	await expect(rows).toHaveCount(3);
	for (const row of await rows.all()) {
		expect(zeroTransitionDurations(await transitionsOf(row))).toBe(true);
		expect(await row.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	}
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

	await page.keyboard.press('Escape');
	await expect(frame).toHaveCount(0);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
	await expect(card.getByRole('button', { name: 'Edit' })).toBeFocused();
	await expect(card.locator('.material-add-bubble')).toHaveCount(1);
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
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
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	const closeWrap = frame.locator('.material-picker-close-wrap');
	const closeButton = frame.getByRole('button', { name: 'Close colour picker' });
	await expect(closeWrap).toHaveAttribute('data-picker-x-morph', 'idle');
	await expect(closeButton).toHaveCount(1);
	expect(zeroTransitionDurations(await transitionsOf(frame))).toBe(true);
	expect(zeroTransitionDurations(await transitionsOf(closeWrap))).toBe(true);
	expect(zeroTransitionDurations(await transitionsOf(closeButton))).toBe(true);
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
	await expect(card.getByRole('button', { name: 'Edit' })).toBeFocused();
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
