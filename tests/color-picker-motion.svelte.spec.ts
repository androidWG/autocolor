import { describe, expect, it, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ColorPickerHarness from './helpers/ColorPickerHarness.svelte';
import {
	elementTransitionSpanMs,
	nextAnimationFrame,
	splitComputedList,
	transitionFor
} from './helpers/motion';
import {
	MOTION_DELAY,
	MOTION_DURATION,
	MOTION_EASE,
	MOTION_SEQUENCE_CAP_MS,
	PICKER_SLIDER_DELAYS,
	sequenceSpanMs
} from '#lib/ui/motion';
import '../src/routes/layout.css';

function cardOf(container: HTMLElement): HTMLElement {
	return container.querySelector<HTMLElement>('.material-picker-card')!;
}

function slidersOf(card: HTMLElement): HTMLElement {
	return card.querySelector<HTMLElement>('.material-picker-sliders')!;
}

function wrappersOf(card: HTMLElement): HTMLElement[] {
	return Array.from(card.querySelectorAll<HTMLElement>('.material-picker-slider'));
}

function translateYOf(element: HTMLElement): number {
	const parts = getComputedStyle(element).translate.trim().split(/\s+/);
	return Number.parseFloat(parts[1] ?? parts[0] ?? '0');
}

async function chooseFormat(name: string) {
	await page.getByRole('button', { name: /Colour format/ }).click();
	await page.getByRole('menuitemradio', { name }).click();
}

function expectZeroDurations(element: Element) {
	expect(
		splitComputedList(getComputedStyle(element).transitionDuration).every(
			(part) => Number.parseFloat(part) === 0
		)
	).toBe(true);
}

describe('ColorPicker format-change motion', () => {
	it('renders the initial format statically with mapped slider heights and no format-motion arming', async () => {
		for (const [format, height, cardHeight] of [
			['hex', 31, 213],
			['hsb', 101, 283],
			['hsl', 101, 283],
			['rgb', 101, 283],
			['lab', 101, 283],
			['cmyk', 136, 318]
		] as const) {
			const screen = await render(ColorPickerHarness, { value: '2274a5', format });
			const card = cardOf(screen.container);
			const sliders = slidersOf(card);
			expect(card.dataset.format).toBe(format);
			expect(sliders.dataset.pickerSlidersState).toBe('idle');
			expect(Math.round(sliders.getBoundingClientRect().height)).toBe(height);
			expect(Math.round(card.getBoundingClientRect().height)).toBe(cardHeight);
			const heightTransition = transitionFor(sliders, 'height')!;
			expect(heightTransition.ms).toBeCloseTo(MOTION_DURATION.pickerFormat, 1);
			expect(heightTransition.timing).toBe(MOTION_EASE.formatMorph);
			for (const wrapper of wrappersOf(card)) {
				expectZeroDurations(wrapper);
			}
			await screen.unmount();
		}
	});

	it('animates height and staggered slider rows on format change, keeping hex editable and label instant', async () => {
		const onchange = vi.fn();
		const screen = await render(ColorPickerHarness, { value: '2274a5', onchange });
		const card = cardOf(screen.container);
		const sliders = slidersOf(card);
		expect(card.dataset.format).toBe('hex');
		expect(sliders.dataset.pickerSlidersState).toBe('idle');
		expect(Math.round(sliders.getBoundingClientRect().height)).toBe(31);

		await chooseFormat('HSB');
		expect(card.dataset.format).toBe('hsb');
		await expect.element(page.getByRole('button', { name: 'Colour format HSB' })).toBeVisible();
		expect(Math.round(sliders.getBoundingClientRect().height)).toBeLessThan(101);

		const heightTransition = transitionFor(sliders, 'height')!;
		expect(heightTransition.ms).toBeCloseTo(MOTION_DURATION.pickerFormat, 1);
		expect(heightTransition.timing).toBe(MOTION_EASE.formatMorph);
		expect(MOTION_DURATION.pickerFormat).toBeLessThan(MOTION_SEQUENCE_CAP_MS);

		await nextAnimationFrame();
		const heightAnimations = sliders
			.getAnimations()
			.filter(
				(animation): animation is CSSTransition =>
					'animationName' in animation === false &&
					(animation as CSSTransition).transitionProperty === 'height'
			);
		expect(heightAnimations.length).toBeGreaterThan(0);
		const heightAnimation = heightAnimations[0];
		heightAnimation.pause();
		heightAnimation.currentTime = 110;
		const midHeight = parseFloat(getComputedStyle(sliders).height);
		expect(midHeight).toBeGreaterThan(31);
		expect(midHeight).toBeLessThan(101);
		heightAnimation.play();

		await expect.poll(() => sliders.dataset.pickerSlidersState).toBe('open');
		const wrappers = wrappersOf(card);
		expect(wrappers).toHaveLength(3);
		expect(wrappers.map((wrapper) => wrapper.dataset.pickerSliderIndex)).toEqual(['1', '2', '3']);
		for (const [index, wrapper] of wrappers.entries()) {
			const translate = transitionFor(wrapper, 'translate')!;
			const scale = transitionFor(wrapper, 'scale')!;
			const opacity = transitionFor(wrapper, 'opacity')!;
			expect(translate.ms).toBeCloseTo(MOTION_DURATION.pickerSliderSlide, 1);
			expect(translate.timing).toBe(MOTION_EASE.rise);
			expect(scale.ms).toBeCloseTo(MOTION_DURATION.pickerSliderScale, 1);
			expect(scale.timing).toBe(MOTION_EASE.pop);
			expect(opacity.ms).toBeCloseTo(MOTION_DURATION.pickerSliderFade, 1);
			expect(opacity.timing).toBe(MOTION_EASE.reveal);
			expect(translate.delayMs).toBeCloseTo(PICKER_SLIDER_DELAYS[index], 1);
			expect(scale.delayMs).toBeCloseTo(PICKER_SLIDER_DELAYS[index], 1);
			expect(opacity.delayMs).toBeCloseTo(PICKER_SLIDER_DELAYS[index], 1);
		}
		const scheduled = wrappers.flatMap((wrapper) => {
			const translate = transitionFor(wrapper, 'translate')!;
			const scale = transitionFor(wrapper, 'scale')!;
			const opacity = transitionFor(wrapper, 'opacity')!;
			return [
				{ duration: translate.ms, delay: translate.delayMs },
				{ duration: scale.ms, delay: scale.delayMs },
				{ duration: opacity.ms, delay: opacity.delayMs }
			];
		});
		expect(sequenceSpanMs(scheduled)).toBeCloseTo(350, 1);
		expect(sequenceSpanMs(scheduled)).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);

		await expect.poll(() => getComputedStyle(sliders).height).toBe('101px');
		await expect.poll(() => getComputedStyle(wrappers[0]).opacity).toBe('1');
		expect(Math.round(card.getBoundingClientRect().height)).toBe(283);

		const hex = screen.getByLabelText('Hex value');
		expect(hex.element().tagName).toBe('INPUT');
		await expect.element(hex).toHaveValue('2274A5');
		await hex.fill('aabbcc');
		await userEvent.keyboard('{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('aabbcc');
		await expect.element(hex).toHaveValue('AABBCC');
	});

	it('arms hidden slider rows for one frame, then opens into distinct staggered mid-flight values', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const card = cardOf(screen.container);
		const sliders = slidersOf(card);
		expect(sliders.dataset.pickerSlidersState).toBe('idle');

		await screen.rerender({ value: '2274a5', format: 'cmyk' });
		expect(card.dataset.format).toBe('cmyk');
		expect(sliders.dataset.pickerSlidersState).toBe('arming');
		const armedRows = wrappersOf(card);
		expect(armedRows).toHaveLength(4);
		for (const row of armedRows) {
			const style = getComputedStyle(row);
			expect(style.opacity).toBe('0');
			expect(style.scale).toBe('0.6');
			expect(translateYOf(row)).toBeCloseTo(20, 2);
			expect(transitionFor(row, 'translate')).toBeNull();
		}

		await nextAnimationFrame();
		expect(sliders.dataset.pickerSlidersState).toBe('open');
		const rows = wrappersOf(card);
		for (const row of rows) void getComputedStyle(row).opacity;
		const rowAnimations = rows.map((row) => {
			const animations = row.getAnimations();
			for (const animation of animations) animation.pause();
			return animations;
		});
		expect(rowAnimations.map((animations) => animations.length)).toEqual([3, 3, 3, 3]);
		for (const animations of rowAnimations) {
			for (const animation of animations) animation.currentTime = 140;
		}
		const values = rows.map((row) => ({
			opacity: Number(getComputedStyle(row).opacity),
			translateY: translateYOf(row)
		}));
		expect(new Set(values.map((value) => value.opacity)).size).toBe(4);
		expect(new Set(values.map((value) => value.translateY.toFixed(3))).size).toBe(4);
		expect(values.every((value) => value.opacity >= 0 && value.opacity <= 1)).toBe(true);
		for (const animations of rowAnimations) {
			for (const animation of animations) animation.play();
		}
		await screen.unmount();
	});

	it('gives the fourth CMYK slider a 395ms maximum row span and retargets rapid format changes', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const card = cardOf(screen.container);
		const sliders = slidersOf(card);

		await chooseFormat('HSB');
		await nextAnimationFrame();
		await chooseFormat('CMYK');
		expect(card.dataset.format).toBe('cmyk');
		expect(Math.round(sliders.getBoundingClientRect().height)).toBeLessThan(136);
		await expect.poll(() => sliders.dataset.pickerSlidersState).toBe('open');
		const wrappers = wrappersOf(card);
		expect(wrappers).toHaveLength(4);
		expect(wrappers.map((wrapper) => wrapper.dataset.pickerSliderIndex)).toEqual([
			'1',
			'2',
			'3',
			'4'
		]);
		expect(transitionFor(wrappers[3], 'translate')!.delayMs).toBeCloseTo(
			MOTION_DELAY.pickerSlider4,
			1
		);
		expect(PICKER_SLIDER_DELAYS[3]).toBe(MOTION_DELAY.pickerSlider4);
		const rowSpans = wrappers.map((wrapper) =>
			Math.max(
				...(
					[
						transitionFor(wrapper, 'translate')!,
						transitionFor(wrapper, 'scale')!,
						transitionFor(wrapper, 'opacity')!
					] as const
				).map((transition) => transition.ms + transition.delayMs)
			)
		);
		expect(Math.max(...rowSpans)).toBe(395);
		expect(Math.max(...rowSpans)).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
		expect(elementTransitionSpanMs(sliders)).toBeCloseTo(MOTION_DURATION.pickerFormat, 1);

		await expect.poll(() => getComputedStyle(sliders).height).toBe('136px');
		expect(Math.round(card.getBoundingClientRect().height)).toBe(318);

		await chooseFormat('Hex');
		expect(card.dataset.format).toBe('hex');
		await expect.poll(() => getComputedStyle(sliders).height).toBe('31px');
		expect(Math.round(card.getBoundingClientRect().height)).toBe(213);
		expect(wrappersOf(card)).toHaveLength(1);
	});

	it('stays clamped and scrollable inside a constrained height while height retargets', async () => {
		const screen = await render(ColorPickerHarness, {
			value: '2274a5',
			format: 'hex',
			height: '220px'
		});
		const card = cardOf(screen.container);
		const sliders = slidersOf(card);
		await chooseFormat('CMYK');
		expect(card.dataset.format).toBe('cmyk');
		expect(transitionFor(sliders, 'height')!.ms).toBeCloseTo(MOTION_DURATION.pickerFormat, 1);
		expect(getComputedStyle(card).getPropertyValue('--picker-sliders-height').trim()).toBe('136px');
		await expect.poll(() => getComputedStyle(wrappersOf(card)[0]).opacity).toBe('1');
		expect(card.getBoundingClientRect().height).toBeLessThanOrEqual(220);
		expect(card.querySelector('.material-picker-pad')!.getBoundingClientRect().height).toBe(130);
		expect(sliders.scrollHeight).toBeGreaterThan(sliders.clientHeight);
		expect(sliders.clientHeight).toBeLessThan(136);
		expect(getComputedStyle(sliders).overflowY).toBe('auto');
		expect(getComputedStyle(sliders).flexShrink).toBe('1');
		for (const wrapper of wrappersOf(card)) {
			expect(getComputedStyle(wrapper).flexShrink).toBe('0');
		}
	});

	for (const mechanism of ['os', 'manual'] as const) {
		it(`jumps format height and slider visibility immediately under ${mechanism === 'os' ? 'OS' : 'manual'} reduced motion`, async () => {
			const session = mechanism === 'os' ? cdp() : null;
			if (session) {
				await session.send('Emulation.setEmulatedMedia', {
					features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
				});
			} else {
				document.documentElement.dataset.reduceMotion = 'true';
			}
			try {
				const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'hex' });
				const card = cardOf(screen.container);
				const sliders = slidersOf(card);
				await chooseFormat('HSB');
				expect(card.dataset.format).toBe('hsb');
				expect(sliders.dataset.pickerSlidersState).toBe('idle');
				expectZeroDurations(sliders);
				expect(Math.round(sliders.getBoundingClientRect().height)).toBe(101);
				expect(Math.round(card.getBoundingClientRect().height)).toBe(283);
				for (const wrapper of wrappersOf(card)) {
					expectZeroDurations(wrapper);
					expect(getComputedStyle(wrapper).opacity).toBe('1');
				}
				expect(sliders.getAnimations()).toHaveLength(0);
				expect(wrappersOf(card).flatMap((wrapper) => wrapper.getAnimations())).toHaveLength(0);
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
