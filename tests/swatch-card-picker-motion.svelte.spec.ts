import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ColorblindHarness from './helpers/ColorblindHarness.svelte';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import {
	elementTransitionSpanMs,
	nextAnimationFrame,
	splitComputedList,
	transitionFor
} from './helpers/motion';
import { cardOf, openSplitPicker } from './helpers/split';
import { controlsOf } from './helpers/swatch';
import { MOTION_DELAY, MOTION_DURATION, MOTION_EASE, MOTION_SEQUENCE_CAP_MS } from '#lib/ui/motion';
import '../src/routes/layout.css';

function frameOf(card: HTMLElement): HTMLElement | null {
	return card.querySelector<HTMLElement>('[data-picker-frame]');
}

function frameSettled(card: HTMLElement): boolean {
	const frame = frameOf(card);
	if (!frame || frame.dataset.pickerState !== 'open' || frame.inert) return false;
	return frame
		.getAnimations({ subtree: true })
		.every((animation) => animation.playState === 'finished' || animation.playState === 'idle');
}

async function openPicker(card: HTMLElement): Promise<HTMLElement> {
	await page.elementLocator(card).hover();
	card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
	await expect.poll(() => frameOf(card)?.dataset.pickerState).toBe('open');
	await expect.poll(() => frameSettled(card), { timeout: 5000 }).toBe(true);
	return frameOf(card)!;
}

function normalized(value: string): string {
	return value.replace(/\s+/g, '');
}

function expectZeroTransitionDelays(element: Element) {
	const delay = getComputedStyle(element).transitionDelay;
	expect(
		splitComputedList(delay).every((part) => Number.parseFloat(part) === 0),
		`${delay} on ${element.className}`
	).toBe(true);
}

describe('SwatchCard picker motion phase', () => {
	it('opens through entering→open with token-driven frame, handle and control timing ≤450ms', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await tick();
		const frame = frameOf(card)!;
		expect(frame.dataset.pickerState).toBe('entering');
		const handle = frame.querySelector<HTMLElement>('.material-picker-handle')!;
		expect(getComputedStyle(handle).opacity).toBe('0');
		expect(getComputedStyle(handle).scale).toBe('0.6');
		const hiddenHandleBox = handle.getBoundingClientRect();
		const hiddenPadBox = frame
			.querySelector<HTMLElement>('.material-picker-pad')!
			.getBoundingClientRect();
		const hiddenTargetY =
			hiddenPadBox.top + hiddenPadBox.height * (Number.parseFloat(handle.style.top) / 100);
		expect(hiddenHandleBox.top + hiddenHandleBox.height / 2 - hiddenTargetY).toBeCloseTo(4, 1);
		await expect.poll(() => frame.dataset.pickerState).toBe('open');
		await expect.poll(() => frameSettled(card), { timeout: 5000 }).toBe(true);

		expect(card.dataset.pickerOpen).toBe('true');
		expect(card.dataset.pickerClosing).toBeUndefined();
		expect(frame.inert).toBe(false);
		expect(frame.getAttribute('aria-hidden')).toBeNull();
		expect(getComputedStyle(frame).opacity).toBe('1');

		const frameTranslate = transitionFor(frame, 'translate')!;
		expect(frameTranslate.ms).toBeCloseTo(MOTION_DURATION.pickerFrame, 1);
		expect(frameTranslate.timing).toBe(MOTION_EASE.content);
		expect(transitionFor(frame, 'opacity')).toBeNull();
		await expect.poll(() => document.activeElement).toBe(frame);
		const pickerCard = frame.querySelector<HTMLElement>('.material-picker-card')!;
		const cardOpacity = transitionFor(pickerCard, 'opacity')!;
		expect(cardOpacity.ms).toBeCloseTo(MOTION_DURATION.pickerFrameFade, 1);
		expect(cardOpacity.timing).toBe(MOTION_EASE.fade);
		expect(cardOpacity.delayMs).toBeCloseTo(MOTION_DELAY.pickerCardIn, 1);

		const handleTranslate = transitionFor(handle, 'translate')!;
		const handleScale = transitionFor(handle, 'scale')!;
		const handleOpacity = transitionFor(handle, 'opacity')!;
		expect(handleTranslate.ms).toBeCloseTo(MOTION_DURATION.pickerHandleSlide, 1);
		expect(handleTranslate.timing).toBe(MOTION_EASE.rise);
		expect(handleScale.ms).toBeCloseTo(MOTION_DURATION.pickerHandleScale, 1);
		expect(handleScale.timing).toBe(MOTION_EASE.pop);
		expect(handleOpacity.ms).toBeCloseTo(MOTION_DURATION.pickerHandleFade, 1);
		expect(handleOpacity.timing).toBe(MOTION_EASE.reveal);

		for (const wrapper of frame.querySelectorAll<HTMLElement>('[data-picker-enter]')) {
			const opacity = transitionFor(wrapper, 'opacity')!;
			const translate = transitionFor(wrapper, 'translate')!;
			const scale = transitionFor(wrapper, 'scale')!;
			expect(opacity.ms).toBeCloseTo(MOTION_DURATION.pickerControlFade, 1);
			expect(opacity.timing).toBe(MOTION_EASE.reveal);
			expect(opacity.delayMs).toBeCloseTo(30, 1);
			expect(translate.ms).toBeCloseTo(MOTION_DURATION.pickerControlSlide, 1);
			expect(translate.timing).toBe(MOTION_EASE.pickerControlRise);
			expect(translate.delayMs).toBeCloseTo(30, 1);
			expect(scale.ms).toBeCloseTo(MOTION_DURATION.pickerControlScale, 1);
			expect(scale.timing).toBe(MOTION_EASE.pop);
			expect(scale.delayMs).toBeCloseTo(30, 1);
			expect(elementTransitionSpanMs(wrapper)).toBeCloseTo(450, 1);
		}

		const maxSpan = Math.max(
			...[frame, handle, ...frame.querySelectorAll<HTMLElement>('[data-picker-enter]')].map(
				(element) => elementTransitionSpanMs(element)
			)
		);
		expect(maxSpan).toBe(450);
		expect(maxSpan).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
		expect(normalized(getComputedStyle(frame).transitionTimingFunction)).toContain(
			normalized(MOTION_EASE.content)
		);

		const pad = frame.querySelector<HTMLElement>('.material-picker-pad')!;
		const padBox = pad.getBoundingClientRect();
		const handleBox = handle.getBoundingClientRect();
		const centerX = padBox.left + padBox.width * (Number.parseFloat(handle.style.left) / 100);
		const centerY = padBox.top + padBox.height * (Number.parseFloat(handle.style.top) / 100);
		expect(Math.abs(handleBox.left + handleBox.width / 2 - centerX)).toBeLessThanOrEqual(0.5);
		expect(Math.abs(handleBox.top + handleBox.height / 2 - centerY)).toBeLessThanOrEqual(0.5);
	});

	it('fades the collapsing Controls pill out before the picker card fades in so open has no ghost overlap', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		await expect
			.poll(
				() =>
					getComputedStyle(card.querySelector<HTMLElement>('button[aria-label="Edit"]')!).opacity
			)
			.toBe('1');

		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await expect.poll(() => frameOf(card)?.dataset.pickerState).toBe('open');
		await nextAnimationFrame();
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		const pickerCard = frameOf(card)!.querySelector<HTMLElement>('.material-picker-card')!;
		const samples = new Map<number, { cardOpacity: number; pillOpacity: number }>();
		for (const at of [0, 30, 60, 90, 120, 130, 150, 180, 220, 260, 300, 340, 380]) {
			for (const animation of card.getAnimations({ subtree: true })) {
				animation.pause();
				animation.currentTime = at;
			}
			const cardOpacity = Number(getComputedStyle(pickerCard).opacity);
			const pillOpacity = Number(getComputedStyle(controls).opacity);
			samples.set(at, { cardOpacity, pillOpacity });
			if (cardOpacity >= 0.05) expect(pillOpacity).toBeLessThanOrEqual(0.02);
		}
		expect(samples.get(120)!.pillOpacity).toBeLessThanOrEqual(0.02);
		expect(samples.get(120)!.cardOpacity).toBe(0);
		expect(samples.get(130)!.cardOpacity).toBe(0);
		expect(samples.get(220)!.pillOpacity).toBeLessThanOrEqual(0.02);
		expect(samples.get(220)!.cardOpacity).toBeGreaterThan(0.05);
	});

	it('morphs the hover Controls X into the 46px picker close X with continuous scale and centre, then retargets on reopen', async () => {
		const screen = await render(SwatchCardHarness, { hex: 'e7eb90' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const remove = card.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!;
		await expect.poll(() => getComputedStyle(remove).opacity).toBe('1');
		const sourceRect = remove.getBoundingClientRect();
		expect(sourceRect.width).toBeCloseTo(44, 1);
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;

		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await tick();
		const frame = frameOf(card)!;
		expect(frame.dataset.pickerState).toBe('entering');
		const wrap = frame.querySelector<HTMLElement>('.material-picker-close-wrap')!;
		const closeButton = wrap.querySelector<HTMLButtonElement>(
			'button[aria-label="Close colour picker"]'
		)!;
		expect(closeButton).not.toBeNull();
		expect(card.querySelectorAll('button[aria-label="Close colour picker"]')).toHaveLength(1);
		expect(remove.inert).toBe(true);
		expect(getComputedStyle(remove).visibility).toBe('hidden');
		expect(getComputedStyle(remove).pointerEvents).toBe('none');
		expect(
			splitComputedList(getComputedStyle(remove).transitionDuration).every(
				(part) => Number.parseFloat(part) === 0
			)
		).toBe(true);
		expect(controls.inert).toBe(true);
		const pillHeight = transitionFor(controls, 'height')!;
		expect(pillHeight.ms).toBeCloseTo(MOTION_DURATION.pickerControls, 1);
		expect(pillHeight.timing).toBe(MOTION_EASE.pickerControlsCollapse);
		const pillOpacity = transitionFor(controls, 'opacity')!;
		expect(pillOpacity.ms).toBeCloseTo(MOTION_DURATION.pickerControlsOut, 1);
		expect(pillOpacity.timing).toBe(MOTION_EASE.fade);
		expect(elementTransitionSpanMs(controls)).toBeCloseTo(MOTION_DURATION.pickerControls, 1);
		for (const [role, delay] of [
			['edit', MOTION_DELAY.pickerControlExit1],
			['lock', MOTION_DELAY.pickerControlExit2],
			['shades', MOTION_DELAY.pickerControlExit3]
		] as const) {
			const button = controls.querySelector<HTMLElement>(`[data-controls-role="${role}"]`)!;
			expect(transitionFor(button, 'translate')).toBeNull();
			const scale = transitionFor(button, 'scale')!;
			expect(scale.ms).toBeCloseTo(MOTION_DURATION.controls, 1);
			expect(scale.timing).toBe(MOTION_EASE.in);
			expect(scale.delayMs).toBeCloseTo(delay, 1);
			const opacity = transitionFor(button, 'opacity')!;
			expect(opacity.ms).toBeCloseTo(MOTION_DURATION.controls, 1);
			expect(opacity.timing).toBe(MOTION_EASE.in);
			expect(opacity.delayMs).toBeCloseTo(delay, 1);
			expect(elementTransitionSpanMs(button)).toBeLessThanOrEqual(360);
		}

		await expect.poll(() => frame.dataset.pickerState).toBe('open');
		expect(wrap.dataset.pickerXMorph).toBe('opening');
		for (const property of ['translate', 'scale'] as const) {
			expect(transitionFor(wrap, property)!.ms).toBeCloseTo(MOTION_DURATION.pickerCloseMorph, 1);
			expect(transitionFor(wrap, property)!.timing).toBe(MOTION_EASE.in);
		}
		for (const property of ['background-color', 'box-shadow', 'backdrop-filter'] as const) {
			const closeSurface = transitionFor(closeButton, property)!;
			expect(closeSurface.ms).toBeCloseTo(MOTION_DURATION.pickerCloseSurface, 1);
			expect(closeSurface.timing).toBe(MOTION_EASE.fade);
		}

		const sourceCenterX = sourceRect.left + sourceRect.width / 2;
		const sourceCenterY = sourceRect.top + sourceRect.height / 2;
		const wrapAnimations = wrap.getAnimations();
		expect(wrapAnimations.length).toBeGreaterThanOrEqual(2);
		const seekWrap = (at: number) => {
			for (const animation of wrapAnimations) {
				animation.pause();
				animation.currentTime = at;
			}
		};
		seekWrap(0);
		const startRect = closeButton.getBoundingClientRect();
		expect(startRect.width).toBeCloseTo(sourceRect.width, 1);
		expect(startRect.left + startRect.width / 2).toBeCloseTo(sourceCenterX, 1);
		expect(startRect.top + startRect.height / 2).toBeCloseTo(sourceCenterY, 1);
		seekWrap(150);
		const midRect = closeButton.getBoundingClientRect();
		const midCenterX = midRect.left + midRect.width / 2;
		const midCenterY = midRect.top + midRect.height / 2;
		const midScale = Number(getComputedStyle(wrap).scale);
		expect(midRect.width).toBeGreaterThan(44);
		expect(midRect.width).toBeLessThan(46);
		expect(midScale).toBeGreaterThan(44 / 46);
		expect(midScale).toBeLessThan(1);
		for (const animation of wrapAnimations) animation.play();

		await expect.poll(() => frameSettled(card), { timeout: 5000 }).toBe(true);
		await expect
			.poll(() => card.querySelector('.material-swatch-controls'), { timeout: 5000 })
			.toBeNull();
		expect(card.querySelector('button[aria-label="Close colour picker"]')).toBe(closeButton);
		expect(getComputedStyle(closeButton).backdropFilter).not.toBe('none');
		expect(getComputedStyle(closeButton).backgroundColor).toBe('rgba(255, 255, 255, 0.35)');
		const destinationRect = closeButton.getBoundingClientRect();
		expect(destinationRect.width).toBeCloseTo(46, 1);
		const destinationCenterX = destinationRect.left + destinationRect.width / 2;
		const destinationCenterY = destinationRect.top + destinationRect.height / 2;
		expect(midCenterY).toBeGreaterThan(sourceCenterY + 20);
		expect(midCenterY).toBeLessThan(destinationCenterY - 20);
		expect(midCenterX).toBeCloseTo(destinationCenterX, 1);

		await userEvent.keyboard('{Escape}');
		expect(card.dataset.pickerClosing).toBe('true');
		expect(frame.dataset.pickerState).toBe('leaving');
		await expect.poll(() => wrap.dataset.pickerXMorph).toBe('closing');
		const resumedControls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		const resumedRemove = resumedControls.querySelector<HTMLButtonElement>(
			'[data-controls-role="remove"]'
		)!;
		expect(resumedRemove.inert).toBe(true);
		expect(getComputedStyle(resumedRemove).visibility).toBe('hidden');
		expect(getComputedStyle(resumedRemove).pointerEvents).toBe('none');
		expect(wrap.inert).toBe(true);
		for (const property of ['translate', 'scale'] as const) {
			expect(transitionFor(wrap, property)!.ms).toBeCloseTo(MOTION_DURATION.pickerCloseMorph, 1);
			expect(transitionFor(wrap, property)!.timing).toBe(MOTION_EASE.out);
		}
		const closingAnimations = wrap.getAnimations();
		expect(closingAnimations.length).toBeGreaterThanOrEqual(2);
		for (const animation of closingAnimations) {
			animation.pause();
			animation.currentTime = 150;
		}
		const closingRect = closeButton.getBoundingClientRect();
		const closingCenterX = closingRect.left + closingRect.width / 2;
		const closingCenterY = closingRect.top + closingRect.height / 2;
		const closingScale = Number(getComputedStyle(wrap).scale);
		expect(closingRect.width).toBeGreaterThan(44);
		expect(closingRect.width).toBeLessThan(46);
		expect(closingScale).toBeGreaterThan(44 / 46);
		expect(closingScale).toBeLessThan(1);
		expect(closingCenterY).toBeGreaterThan(sourceCenterY + 20);
		expect(closingCenterY).toBeLessThan(destinationCenterY - 20);
		expect(closingCenterX).toBeCloseTo(destinationCenterX, 1);
		for (const animation of closingAnimations) animation.play();
		await nextAnimationFrame();
		expect(resumedControls.inert).toBe(false);
		for (const [property, timing] of [
			['opacity', MOTION_EASE.out],
			['height', MOTION_EASE.pickerControlsFill],
			['padding', MOTION_EASE.pickerControlsFill],
			['gap', MOTION_EASE.pickerControlsFill]
		] as const) {
			const pillTransition = transitionFor(resumedControls, property)!;
			expect(pillTransition.ms).toBeCloseTo(MOTION_DURATION.pickerControlsReturn, 1);
			expect(pillTransition.timing).toBe(timing);
			expect(pillTransition.delayMs).toBeCloseTo(MOTION_DELAY.pickerControlsReturn, 1);
		}
		expect(resumedControls.scrollTop).toBe(0);
		for (const [role, delay] of [
			['shades', MOTION_DELAY.pickerControlExit1],
			['lock', MOTION_DELAY.pickerControlExit2],
			['edit', MOTION_DELAY.pickerControlExit3]
		] as const) {
			const button = resumedControls.querySelector<HTMLElement>(`[data-controls-role="${role}"]`)!;
			expect(transitionFor(button, 'translate')).toBeNull();
			for (const property of ['opacity', 'scale'] as const) {
				const transition = transitionFor(button, property)!;
				expect(transition.ms).toBeCloseTo(MOTION_DURATION.pickerControlReturn, 1);
				expect(transition.timing).toBe(MOTION_EASE.out);
				expect(transition.delayMs).toBeCloseTo(MOTION_DELAY.pickerControlReturn + delay, 1);
			}
		}
		expect(getComputedStyle(resumedRemove).visibility).toBe('hidden');
		expect(resumedRemove.inert).toBe(true);
		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await tick();
		expect(card.dataset.pickerOpen).toBe('true');
		expect(card.dataset.pickerClosing).toBeUndefined();
		expect(frame.dataset.pickerState).toBe('open');
		expect(frameOf(card)).toBe(frame);
		expect(card.querySelector('button[aria-label="Close colour picker"]')).toBe(closeButton);
		expect(wrap.dataset.pickerXMorph).toBe('opening');
		await expect.poll(() => frameSettled(card), { timeout: 5000 }).toBe(true);
		expect(frameOf(card)).toBe(frame);
		expect(card.querySelector('button[aria-label="Close colour picker"]')).toBe(closeButton);
		expect(closeButton.getBoundingClientRect().top).toBeCloseTo(destinationRect.top, 1);
		await expect
			.poll(() => card.querySelector('.material-swatch-controls'), { timeout: 5000 })
			.toBeNull();
	});

	it('returns the pill after the picker card fades, reveals only fitted buttons, keeps no ghost or tooltip, and hands the X to Remove with continuous centre and size', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const removeSource = card.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!;
		await expect.poll(() => getComputedStyle(removeSource).opacity).toBe('1');
		const sourceRect = removeSource.getBoundingClientRect();
		expect(sourceRect.width).toBeCloseTo(44, 1);
		const sourceCenter = {
			x: sourceRect.left + sourceRect.width / 2,
			y: sourceRect.top + sourceRect.height / 2
		};
		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await expect.poll(() => frameOf(card)?.dataset.pickerState).toBe('open');
		await expect.poll(() => frameSettled(card), { timeout: 5000 }).toBe(true);
		const frame = frameOf(card)!;
		const pickerCard = frame.querySelector<HTMLElement>('.material-picker-card')!;
		const wrap = frame.querySelector<HTMLElement>('.material-picker-close-wrap')!;
		const closeButton = wrap.querySelector<HTMLButtonElement>(
			'button[aria-label="Close colour picker"]'
		)!;
		const destinationRect = closeButton.getBoundingClientRect();
		expect(destinationRect.width).toBeCloseTo(46, 1);
		const destinationCenterY = destinationRect.top + destinationRect.height / 2;

		await page.elementLocator(closeButton).click();
		await tick();
		await nextAnimationFrame();
		await tick();
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		const remove = controls.querySelector<HTMLButtonElement>('[data-controls-role="remove"]')!;
		expect(wrap.dataset.pickerXMorph).toBe('closing');
		expect(transitionFor(controls, 'height')?.delayMs).toBe(MOTION_DELAY.pickerControlsReturn);
		expect(document.activeElement?.getAttribute('aria-label')).toBe('Edit');
		expect(document.querySelector('[role="tooltip"]')).toBeNull();

		const roles = ['shades', 'lock', 'edit'] as const;
		const seekWrap = (at: number) => {
			for (const animation of card.getAnimations({ subtree: true })) {
				animation.pause();
				animation.currentTime = at;
			}
			const pillStyle = getComputedStyle(controls);
			const pillRect = controls.getBoundingClientRect();
			const closeRect = closeButton.getBoundingClientRect();
			const buttons = roles.map((role) => {
				const button = controls.querySelector<HTMLElement>(`[data-controls-role="${role}"]`)!;
				return {
					role,
					rect: button.getBoundingClientRect(),
					opacity: Number(getComputedStyle(button).opacity),
					scale: Number(getComputedStyle(button).scale),
					translate: getComputedStyle(button).translate
				};
			});
			return {
				cardOpacity: Number(getComputedStyle(pickerCard).opacity),
				pillOpacity: Number(pillStyle.opacity),
				pillHeight: Number.parseFloat(pillStyle.height),
				pillRect,
				scrollTop: controls.scrollTop,
				removeVisibility: getComputedStyle(remove).visibility,
				buttons,
				wrapScale: Number(getComputedStyle(wrap).scale),
				closeRect,
				closeCx: closeRect.left + closeRect.width / 2,
				closeCy: closeRect.top + closeRect.height / 2,
				tooltip: document.querySelector('[role="tooltip"]')
			};
		};
		const times = [
			0, 40, 80, 120, 150, 160, 180, 200, 220, 240, 260, 280, 290, 300, 310, 320, 330, 340, 350,
			360, 380, 400, 420, 430
		];
		let sawMidWrap = false;
		let sawVisibleButton = false;
		for (const at of times) {
			const sample = seekWrap(at);
			expect(sample.tooltip).toBeNull();
			expect(sample.scrollTop).toBe(0);
			expect(sample.removeVisibility).toBe('hidden');
			if (sample.pillOpacity >= 0.05) {
				expect(sample.cardOpacity).toBeLessThanOrEqual(0.02);
			}
			if (at === 160) expect(sample.cardOpacity).toBeLessThanOrEqual(0.02);
			if (at === 200) {
				expect(sample.cardOpacity).toBeLessThanOrEqual(0.02);
				expect(sample.pillOpacity).toBeGreaterThanOrEqual(0.05);
			}
			for (let index = 0; index < sample.buttons.length; index += 1) {
				const button = sample.buttons[index];
				if (button.opacity > 0.02) {
					sawVisibleButton = true;
					expect(button.rect.top).toBeGreaterThanOrEqual(sample.pillRect.top - 0.5);
					expect(button.rect.bottom).toBeLessThanOrEqual(sample.pillRect.bottom + 0.5);
					expect(button.rect.left).toBeGreaterThanOrEqual(sample.pillRect.left - 0.5);
					expect(button.rect.right).toBeLessThanOrEqual(sample.pillRect.right + 0.5);
				}
				if (index > 0) {
					const previous = sample.buttons[index - 1];
					const previousCentre = previous.rect.top + previous.rect.height / 2;
					const centre = button.rect.top + button.rect.height / 2;
					expect(button.rect.top).toBeGreaterThanOrEqual(previous.rect.bottom - 0.5);
					expect(centre - previousCentre).toBeGreaterThanOrEqual(43.5);
				}
			}
			if (at === 0) {
				expect(sample.closeRect.width).toBeCloseTo(46, 1);
				expect(sample.closeCy).toBeCloseTo(destinationCenterY, 1);
			}
			if (at === 150) {
				expect(sample.closeRect.width).toBeGreaterThan(44);
				expect(sample.closeRect.width).toBeLessThan(46);
				expect(sample.wrapScale).toBeGreaterThan(44 / 46);
				expect(sample.wrapScale).toBeLessThan(1);
				expect(sample.closeCx).toBeCloseTo(sourceCenter.x, 1);
				expect(sample.closeCy).toBeGreaterThan(sourceCenter.y + 20);
				expect(sample.closeCy).toBeLessThan(destinationCenterY - 20);
				sawMidWrap = true;
			}
			if (at >= 300) {
				expect(sample.closeRect.width).toBeCloseTo(44, 1);
				expect(sample.closeCx).toBeCloseTo(sourceCenter.x, 1);
				expect(sample.closeCy).toBeCloseTo(sourceCenter.y, 1);
			}
			if (at === 350) {
				expect(sample.buttons[0].opacity).toBeGreaterThan(sample.buttons[1].opacity);
				expect(sample.buttons[1].opacity).toBeGreaterThan(sample.buttons[2].opacity);
				expect(sample.buttons[2].opacity).toBeGreaterThan(0);
			}
			if (at === 430) {
				expect(sample.pillHeight).toBeCloseTo(212, 0);
				expect(sample.pillOpacity).toBeCloseTo(1, 2);
				for (const button of sample.buttons) {
					expect(button.opacity).toBe(1);
					expect(button.scale).toBe(1);
					expect(button.translate).toBe('none');
				}
			}
		}
		expect(sawMidWrap).toBe(true);
		expect(sawVisibleButton).toBe(true);
		for (const animation of card.getAnimations({ subtree: true })) animation.play();
		await expect.poll(() => frameOf(card), { timeout: 5000 }).toBeNull();
		expect(card.querySelector('.material-swatch-controls')).toBe(controls);
		expect(getComputedStyle(remove).visibility).toBe('visible');
		expect(getComputedStyle(remove).opacity).toBe('1');
		const finalRect = remove.getBoundingClientRect();
		expect(finalRect.width).toBeCloseTo(44, 1);
		expect(finalRect.left + finalRect.width / 2).toBeCloseTo(sourceCenter.x, 1);
		expect(finalRect.top + finalRect.height / 2).toBeCloseTo(sourceCenter.y, 1);
		expect(document.querySelector('[role="tooltip"]')).toBeNull();
		expect(document.activeElement?.getAttribute('aria-label')).toBe('Edit');
	});

	it('restores focus-visible Edit after keyboard Escape, keeps the tooltip off returning controls, and shows it once settled', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const lock = card.querySelector<HTMLButtonElement>('button[aria-label="Lock"]')!;
		// Park the pointer over a returning control (Lock), not Edit, before closing by keyboard.
		await page.elementLocator(lock).hover();
		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await expect.poll(() => frameOf(card)?.dataset.pickerState).toBe('open');
		await expect.poll(() => frameSettled(card), { timeout: 5000 }).toBe(true);
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Edit');
		const edit = card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!;
		expect(edit.matches(':focus-visible')).toBe(true);
		await nextAnimationFrame();
		expect(frameOf(card)).not.toBeNull();
		expect(document.querySelector('[role="tooltip"]')).toBeNull();
		await expect.poll(() => frameOf(card), { timeout: 5000 }).toBeNull();
		await expect
			.poll(() => document.querySelector('[role="tooltip"]')?.textContent?.trim())
			.toBe('Edit');
		// The unmounted frame exposes Lock under the stationary pointer; Chromium emits hover
		// events there without pointer movement, which must not steal the restored Edit
		// tooltip until the pointer actually moves (>6px).
		await nextAnimationFrame();
		await nextAnimationFrame();
		const lockNow = card.querySelector<HTMLButtonElement>('button[aria-label="Lock"]')!;
		const lockBox = lockNow.getBoundingClientRect();
		const stationary = {
			x: lockBox.left + lockBox.width / 2,
			y: lockBox.top + lockBox.height / 2
		};
		for (const type of ['pointerover', 'pointerenter']) {
			lockNow.dispatchEvent(
				new PointerEvent(type, {
					bubbles: type === 'pointerover',
					pointerType: 'mouse',
					clientX: stationary.x,
					clientY: stationary.y
				})
			);
		}
		await tick();
		expect(document.querySelector('[role="tooltip"]')?.textContent?.trim()).toBe('Edit');
		await page.elementLocator(lockNow).hover({ position: { x: 8, y: 22 } });
		await expect
			.poll(() => document.querySelector('[role="tooltip"]')?.textContent?.trim())
			.toBe('Lock');
		const remove = card.querySelector<HTMLElement>('[data-controls-role="remove"]')!;
		expect(getComputedStyle(remove).visibility).toBe('visible');
		expect(getComputedStyle(remove).opacity).toBe('1');
	});

	it('closes logically immediately, keeps the leaving frame inert/aria-hidden, then restores the add bubble', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		const frame = await openPicker(card);
		expect(
			card.querySelector('button[aria-label="Add colour between these two colours"]')
		).toBeNull();

		await screen.getByRole('button', { name: 'Close colour picker' }).click();
		expect(card.dataset.pickerOpen).toBeUndefined();
		expect(card.dataset.pickerClosing).toBe('true');
		expect(frameOf(card)).toBe(frame);
		expect(frame.dataset.pickerState).toBe('leaving');
		expect(frame.inert).toBe(true);
		expect(frame.getAttribute('aria-hidden')).toBe('true');
		expect(getComputedStyle(frame).pointerEvents).toBe('none');
		expect(card.querySelectorAll('[role="dialog"]:not([aria-hidden="true"])')).toHaveLength(0);
		expect(card.querySelector('.material-swatch-controls')).not.toBeNull();
		await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Edit');
		expect(
			card.querySelector('button[aria-label="Add colour between these two colours"]')
		).toBeNull();

		const leavingFrameTranslate = transitionFor(frame, 'translate')!;
		expect(leavingFrameTranslate.ms).toBeCloseTo(MOTION_DURATION.pickerFrame, 1);
		const leavingCardFilter = transitionFor(
			frame.querySelector<HTMLElement>('.material-picker-card')!,
			'opacity'
		)!;
		expect(leavingCardFilter.ms).toBeCloseTo(MOTION_DURATION.pickerCardOut, 1);
		expect(leavingCardFilter.timing).toBe(MOTION_EASE.fade);
		expect(leavingCardFilter.delayMs).toBe(0);
		for (const wrapper of frame.querySelectorAll<HTMLElement>('[data-picker-enter]')) {
			expect(transitionFor(wrapper, 'translate')!.ms).toBeCloseTo(
				MOTION_DURATION.pickerControlSlide,
				1
			);
			expectZeroTransitionDelays(wrapper);
			expect(elementTransitionSpanMs(wrapper)).toBeLessThanOrEqual(450);
		}
		const handle = frame.querySelector<HTMLElement>('.material-picker-handle')!;
		expect(elementTransitionSpanMs(handle)).toBeLessThanOrEqual(450);

		await expect.poll(() => frameOf(card)).toBeNull();
		expect(card.dataset.pickerClosing).toBeUndefined();
		const addMid = card.querySelector<HTMLElement>(
			'button[aria-label="Add colour between these two colours"]'
		);
		expect(addMid).not.toBeNull();
		await expect
			.poll(() => addMid!.closest<HTMLElement>('.material-add-bubble')!.dataset.addState)
			.toBe('open');
	});

	it('retargets mid-exit on reopen without remounting a duplicate frame', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		const frame = await openPicker(card);
		await userEvent.keyboard('{Escape}');
		expect(card.dataset.pickerClosing).toBe('true');
		expect(frame.dataset.pickerState).toBe('leaving');
		await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Edit');

		await nextAnimationFrame();
		const edit = card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!;
		edit.click();
		await tick();
		expect(card.dataset.pickerOpen).toBe('true');
		expect(card.dataset.pickerClosing).toBeUndefined();
		expect(card.querySelectorAll('[data-picker-frame]')).toHaveLength(1);
		expect(frameOf(card)).toBe(frame);
		expect(frame.dataset.pickerState).toBe('open');
		expect(frame.inert).toBe(false);
		expect(frame.getAttribute('aria-hidden')).toBeNull();
		await expect.poll(() => document.activeElement).toBe(frame);
		await expect.poll(() => frameSettled(card), { timeout: 5000 }).toBe(true);
		expect(frameOf(card)).toBe(frame);
		expect(card.dataset.pickerClosing).toBeUndefined();
	});

	it('resets the picker phase immediately on abrupt structural changes', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await openPicker(card);
		await screen.rerender({ hex: '2274a5', disabled: true });
		await tick();
		expect(frameOf(card)).toBeNull();
		expect(card.dataset.pickerClosing).toBeUndefined();
		expect(card.dataset.pickerOpen).toBeUndefined();
		expect(
			card.querySelector('button[aria-label="Add colour between these two colours"]')
		).toBeNull();
	});

	it('keeps the split picker frame absolutely positioned while closing', async () => {
		const screen = await render(ColorblindHarness, { hex: '2274a5', mode: 'protanopia' });
		const card = cardOf(screen.container);
		const frame = await openSplitPicker(card);
		await screen.getByRole('button', { name: 'Close colour picker' }).click();
		expect(card.dataset.pickerClosing).toBe('true');
		expect(card.dataset.pickerOpen).toBeUndefined();
		expect(frameOf(card)).toBe(frame);
		expect(frame.dataset.pickerState).toBe('leaving');
		expect(getComputedStyle(frame).position).toBe('absolute');
		expect(getComputedStyle(frame).paddingTop).toBe('40px');
		const cardBox = card.getBoundingClientRect();
		const frameBox = frame.getBoundingClientRect();
		expect(frameBox.top).toBeLessThanOrEqual(cardBox.top + 0.5);
		expect(frameBox.bottom).toBeLessThanOrEqual(cardBox.top + cardBox.height / 2);
		await expect.poll(() => frameOf(card)).toBeNull();
	});

	for (const mechanism of ['os', 'manual'] as const) {
		it(`opens in open state and unmounts immediately under ${mechanism === 'os' ? 'OS' : 'manual'} reduced motion`, async () => {
			const session = mechanism === 'os' ? cdp() : null;
			if (session) {
				await session.send('Emulation.setEmulatedMedia', {
					features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
				});
			} else {
				document.documentElement.dataset.reduceMotion = 'true';
			}
			try {
				const screen = await render(SwatchCardHarness, { hex: '2274a5' });
				const card = cardOf(screen.container);
				await page.elementLocator(card).hover();
				card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
				await tick();
				const frame = frameOf(card)!;
				expect(frame.dataset.pickerState).toBe('open');
				expect(frame.inert).toBe(false);
				for (const element of [
					frame,
					frame.querySelector('.material-picker-handle')!,
					...frame.querySelectorAll('[data-picker-enter]')
				]) {
					expect(
						splitComputedList(getComputedStyle(element).transitionDuration).every(
							(part) => Number.parseFloat(part) === 0
						)
					).toBe(true);
				}
				expect(screen.container.querySelectorAll('[title]')).toHaveLength(0);

				await expect.poll(() => document.activeElement).toBe(frame);
				await userEvent.keyboard('{Escape}');
				await tick();
				expect(frameOf(card)).toBeNull();
				expect(card.dataset.pickerClosing).toBeUndefined();
				expect(controlsOf(card)).not.toBeNull();
				await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Edit');
				expect(
					card.querySelector('button[aria-label="Add colour between these two colours"]')
				).not.toBeNull();
				await screen.unmount();
			} finally {
				if (session) {
					await session.send('Emulation.setEmulatedMedia', { features: [] });
				} else {
					delete document.documentElement.dataset.reduceMotion;
				}
			}
		});
	}
});
