import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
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
import {
	MOTION_DELAY,
	MOTION_DURATION,
	MOTION_EASE,
	MOTION_SEQUENCE_CAP_MS,
	pickerFrameExitMs
} from '#lib/ui/motion';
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

	it('morphs the hover Controls X into the 46px picker close X and retargets on reopen', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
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
		expect(getComputedStyle(remove).opacity).toBe('0');
		expect(getComputedStyle(remove).visibility).toBe('hidden');
		expect(
			splitComputedList(getComputedStyle(remove).transitionDuration).every(
				(part) => Number.parseFloat(part) === 0
			)
		).toBe(true);
		expect(controls.dataset.controlsPickerState).toBe('out');
		expect(controls.inert).toBe(true);
		expect(controls.dataset.pickerXHidden).toBe('true');
		const pillHeight = transitionFor(controls, 'height')!;
		expect(pillHeight.ms).toBeCloseTo(MOTION_DURATION.pickerControls, 1);
		expect(pillHeight.timing).toBe(MOTION_EASE.pickerControlsCollapse);
		const pillOpacity = transitionFor(controls, 'opacity')!;
		expect(pillOpacity.ms).toBeCloseTo(MOTION_DURATION.pickerControls, 1);
		expect(pillOpacity.timing).toBe(MOTION_EASE.pickerControlsFill);
		expect(elementTransitionSpanMs(controls)).toBeCloseTo(MOTION_DURATION.pickerControls, 1);
		for (const [role, delay] of [
			['edit', MOTION_DELAY.pickerControlExit1],
			['lock', MOTION_DELAY.pickerControlExit2],
			['shades', MOTION_DELAY.pickerControlExit3]
		] as const) {
			const button = controls.querySelector<HTMLElement>(`[data-controls-role="${role}"]`)!;
			expect(getComputedStyle(button).transitionProperty).not.toContain('translate');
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
		expect(transitionFor(wrap, 'translate')!.ms).toBeCloseTo(MOTION_DURATION.pickerCloseMorph, 1);
		expect(transitionFor(wrap, 'translate')!.timing).toBe(MOTION_EASE.in);
		expect(getComputedStyle(wrap).transitionProperty).not.toContain('scale');
		const closeSurface = transitionFor(closeButton, 'background-color')!;
		expect(closeSurface.ms).toBeCloseTo(MOTION_DURATION.pickerCloseSurface, 1);
		expect(closeSurface.timing).toBe(MOTION_EASE.fade);

		const wrapAnimations = wrap.getAnimations();
		expect(wrapAnimations.length).toBeGreaterThanOrEqual(1);
		for (const animation of wrapAnimations) {
			animation.pause();
			animation.currentTime = 150;
		}
		const midRect = closeButton.getBoundingClientRect();
		const midCenterY = midRect.top + midRect.height / 2;
		expect(midRect.width).toBeCloseTo(46, 1);
		for (const animation of wrapAnimations) animation.play();

		await expect.poll(() => frameSettled(card), { timeout: 5000 }).toBe(true);
		await expect
			.poll(() => card.querySelector('.material-swatch-controls'), { timeout: 5000 })
			.toBeNull();
		expect(card.querySelector('button[aria-label="Close colour picker"]')).toBe(closeButton);
		const destinationRect = closeButton.getBoundingClientRect();
		expect(destinationRect.width).toBeCloseTo(46, 1);
		const sourceCenterY = sourceRect.top + sourceRect.height / 2;
		const destinationCenterY = destinationRect.top + destinationRect.height / 2;
		expect(midCenterY).toBeGreaterThan(sourceCenterY + 20);
		expect(midCenterY).toBeLessThan(destinationCenterY - 20);
		expect(midRect.left + midRect.width / 2).toBeCloseTo(
			destinationRect.left + destinationRect.width / 2,
			1
		);

		await userEvent.keyboard('{Escape}');
		expect(card.dataset.pickerClosing).toBe('true');
		expect(frame.dataset.pickerState).toBe('leaving');
		await expect.poll(() => wrap.dataset.pickerXMorph).toBe('closing');
		const resumedControls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		const resumedRemove = resumedControls.querySelector<HTMLButtonElement>(
			'[data-controls-role="remove"]'
		)!;
		expect(resumedControls.dataset.pickerXHidden).toBe('true');
		expect(resumedRemove.inert).toBe(true);
		expect(getComputedStyle(resumedRemove).visibility).toBe('hidden');
		expect(getComputedStyle(resumedRemove).opacity).toBe('0');
		expect(wrap.inert).toBe(true);
		expect(transitionFor(wrap, 'translate')!.ms).toBeCloseTo(MOTION_DURATION.pickerCloseMorph, 1);
		expect(transitionFor(wrap, 'translate')!.timing).toBe(MOTION_EASE.out);
		expect(getComputedStyle(wrap).transitionProperty).not.toContain('scale');
		const closingAnimations = wrap.getAnimations();
		expect(closingAnimations.length).toBeGreaterThanOrEqual(1);
		for (const animation of closingAnimations) {
			animation.pause();
			animation.currentTime = 150;
		}
		const closingRect = closeButton.getBoundingClientRect();
		const closingCenterY = closingRect.top + closingRect.height / 2;
		expect(closingRect.width).toBeCloseTo(46, 1);
		expect(closingCenterY).toBeGreaterThan(sourceCenterY + 20);
		expect(closingCenterY).toBeLessThan(destinationCenterY - 20);
		expect(closingRect.left + closingRect.width / 2).toBeCloseTo(
			destinationRect.left + destinationRect.width / 2,
			1
		);
		for (const animation of closingAnimations) animation.play();
		await nextAnimationFrame();
		expect(resumedControls.dataset.controlsPickerState).toBe('in');
		expect(resumedControls.inert).toBe(false);
		for (const property of ['opacity', 'height', 'padding', 'gap'] as const) {
			const pillTransition = transitionFor(resumedControls, property)!;
			expect(pillTransition.ms).toBeCloseTo(MOTION_DURATION.pickerControlsReturn, 1);
			expect(pillTransition.timing).toBe(MOTION_EASE.out);
			expect(pillTransition.delayMs).toBeCloseTo(MOTION_DELAY.pickerControlsReturn, 1);
		}
		expect(getComputedStyle(resumedControls).overflowY).toBe('clip');
		expect(resumedControls.scrollTop).toBe(0);
		const resumedEdit = resumedControls.querySelector<HTMLElement>('[data-controls-role="edit"]')!;
		expect(getComputedStyle(resumedEdit).transitionProperty).not.toContain('translate');
		const resumedEditOpacity = transitionFor(resumedEdit, 'opacity')!;
		expect(resumedEditOpacity.ms).toBeCloseTo(MOTION_DURATION.pickerControlReturn, 1);
		expect(resumedEditOpacity.timing).toBe(MOTION_EASE.out);
		expect(resumedEditOpacity.delayMs).toBeCloseTo(
			MOTION_DELAY.pickerControlsReturn + MOTION_DELAY.pickerControlExit3,
			1
		);
		const resumedEditScale = transitionFor(resumedEdit, 'scale')!;
		expect(resumedEditScale.ms).toBeCloseTo(MOTION_DURATION.pickerControlReturn, 1);
		expect(resumedEditScale.timing).toBe(MOTION_EASE.out);
		expect(resumedEditScale.delayMs).toBeCloseTo(resumedEditOpacity.delayMs, 1);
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

	it('returns controls from the collapsed pill smoothly without overlap, scroll or a ghost pill', async () => {
		const screen = await render(SwatchCardHarness, { hex: '2274a5' });
		const card = cardOf(screen.container);
		await page.elementLocator(card).hover();
		const removeSource = card.querySelector<HTMLButtonElement>('button[aria-label="Remove"]')!;
		await expect.poll(() => getComputedStyle(removeSource).opacity).toBe('1');
		const sourceRect = removeSource.getBoundingClientRect();
		const sourceCenter = {
			x: sourceRect.left + sourceRect.width / 2,
			y: sourceRect.top + sourceRect.height / 2
		};
		card.querySelector<HTMLButtonElement>('button[aria-label="Edit"]')!.click();
		await expect.poll(() => frameOf(card)?.dataset.pickerState).toBe('open');
		await expect.poll(() => frameSettled(card), { timeout: 5000 }).toBe(true);

		const timers: Array<() => void> = [];
		const originalTimeout = window.setTimeout.bind(window);
		const timeoutSpy = vi.spyOn(window, 'setTimeout').mockImplementation(((
			handler: TimerHandler,
			delay?: number,
			...args: unknown[]
		) => {
			if (delay === pickerFrameExitMs(false) && typeof handler === 'function') {
				const invoke = handler as (...callbackArgs: unknown[]) => unknown;
				timers.push(() => {
					invoke(...args);
				});
				return 1;
			}
			return originalTimeout(handler, delay, ...args);
		}) as typeof window.setTimeout);
		try {
			const frame = frameOf(card)!;
			frame.dispatchEvent(
				new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
			);
			await tick();
			expect(card.dataset.pickerClosing).toBe('true');
			const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
			const remove = controls.querySelector<HTMLButtonElement>('[data-controls-role="remove"]')!;
			expect(controls.dataset.controlsPickerState).toBe('in-arming');
			expect(controls.dataset.pickerXHidden).toBe('true');
			expect(getComputedStyle(controls).height).toBe('58px');
			expect(getComputedStyle(controls).paddingTop).toBe('0px');
			expect(getComputedStyle(controls).gap).toBe('0px');
			expect(getComputedStyle(controls).opacity).toBe('0');
			expect(getComputedStyle(controls).overflowY).toBe('clip');
			expect(controls.scrollTop).toBe(0);
			for (const role of ['shades', 'lock', 'edit']) {
				const button = controls.querySelector<HTMLElement>(`[data-controls-role="${role}"]`)!;
				expect(getComputedStyle(button).opacity).toBe('0');
				expect(getComputedStyle(button).scale).toBe('0.86');
			}
			await expect
				.poll(() => document.activeElement)
				.toBe(controls.querySelector('[data-controls-role="edit"]'));
			expect(controls.scrollTop).toBe(0);

			await nextAnimationFrame();
			expect(controls.dataset.controlsPickerState).toBe('in');

			const seekCard = async (at: number) => {
				for (const animation of card.getAnimations({ subtree: true })) {
					animation.pause();
					animation.currentTime = at;
				}
				await nextAnimationFrame();
			};

			await seekCard(250);
			const pickerCard = frame.querySelector<HTMLElement>('.material-picker-card')!;
			expect(Number(getComputedStyle(pickerCard).opacity)).toBeLessThan(0.25);
			const midHeight = Number.parseFloat(getComputedStyle(controls).height);
			expect(midHeight).toBeGreaterThan(90);
			expect(midHeight).toBeLessThan(212);
			const midOpacity = Number(getComputedStyle(controls).opacity);
			expect(midOpacity).toBeGreaterThan(0.1);
			expect(midOpacity).toBeLessThan(0.8);
			expect(controls.scrollTop).toBe(0);
			const pillRect = controls.getBoundingClientRect();
			const order = ['remove', 'shades', 'lock', 'edit'] as const;
			const rects = order.map((role) =>
				controls
					.querySelector<HTMLElement>(`[data-controls-role="${role}"]`)!
					.getBoundingClientRect()
			);
			for (let index = 0; index < rects.length; index += 1) {
				expect(rects[index].top).toBeGreaterThanOrEqual(pillRect.top - 0.5);
				if (index > 0) {
					expect(rects[index].top).toBeGreaterThanOrEqual(rects[index - 1].bottom - 0.5);
					const centreGap =
						rects[index].top +
						rects[index].height / 2 -
						(rects[index - 1].top + rects[index - 1].height / 2);
					expect(centreGap).toBeGreaterThanOrEqual(43.5);
				}
			}
			expect(getComputedStyle(remove).visibility).toBe('hidden');

			await seekCard(430);
			expect(getComputedStyle(controls).height).toBe('212px');
			expect(getComputedStyle(controls).opacity).toBe('1');
			for (const role of ['shades', 'lock', 'edit']) {
				const button = controls.querySelector<HTMLElement>(`[data-controls-role="${role}"]`)!;
				expect(getComputedStyle(button).opacity).toBe('1');
				expect(getComputedStyle(button).scale).toBe('1');
				expect(getComputedStyle(button).translate).toBe('none');
			}
			const wrap = frame.querySelector<HTMLElement>('.material-picker-close-wrap')!;
			const closeButton = wrap.querySelector<HTMLButtonElement>(
				'button[aria-label="Close colour picker"]'
			)!;
			const closeRect = closeButton.getBoundingClientRect();
			expect(closeRect.left + closeRect.width / 2).toBeCloseTo(sourceCenter.x, 1);
			expect(closeRect.top + closeRect.height / 2).toBeCloseTo(sourceCenter.y, 1);
			expect(getComputedStyle(remove).visibility).toBe('hidden');

			for (const timer of timers) timer();
			await tick();
			expect(frameOf(card)).toBeNull();
			expect(card.querySelector('.material-swatch-controls')).toBe(controls);
			expect(controls.dataset.pickerXHidden).toBeUndefined();
			expect(getComputedStyle(remove).visibility).toBe('visible');
			const finalRect = remove.getBoundingClientRect();
			expect(finalRect.left + finalRect.width / 2).toBeCloseTo(sourceCenter.x, 1);
			expect(finalRect.top + finalRect.height / 2).toBeCloseTo(sourceCenter.y, 1);
			expect(finalRect.width).toBeCloseTo(44, 1);
		} finally {
			timeoutSpy.mockRestore();
		}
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
		expect(card.querySelector('.material-swatch-controls')).not.toBeNull();
		await expect.poll(() => document.activeElement?.getAttribute('aria-label')).toBe('Edit');
		expect(
			card.querySelector('button[aria-label="Add colour between these two colours"]')
		).toBeNull();

		const leavingFrameTranslate = transitionFor(frame, 'translate')!;
		expect(leavingFrameTranslate.ms).toBeCloseTo(MOTION_DURATION.pickerFrame, 1);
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
