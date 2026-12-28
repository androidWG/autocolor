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
	PICKER_SLIDER_DELAYS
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

function rowOf(card: HTMLElement, channel: string): HTMLElement | null {
	return card.querySelector<HTMLElement>(`[data-picker-channel="${channel}"]`);
}

function channelIds(card: HTMLElement): string[] {
	return wrappersOf(card).map((row) => row.dataset.pickerChannel ?? '');
}

function enteringRowsOf(card: HTMLElement): HTMLElement[] {
	return wrappersOf(card).filter((row) => row.dataset.pickerSliderPhase === 'entering');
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

function expectStableRow(row: HTMLElement) {
	expect(row.dataset.pickerSliderPhase).toBe('stable');
	expect(getComputedStyle(row).opacity).toBe('1');
	expect(translateYOf(row)).toBeCloseTo(0, 2);
	expect(getComputedStyle(row).scale).toBe('1');
	expect(transitionFor(row, 'translate')).toBeNull();
	expect(row.getAnimations()).toHaveLength(0);
}

describe('ColorPicker format-change motion', () => {
	it('renders the initial format statically with mapped slider heights and stable rows', async () => {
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
				expectStableRow(wrapper);
			}
			await screen.unmount();
		}
	});

	it('retains the shared Hue node while new rows arm and stagger in on Hex→HSB', async () => {
		const onchange = vi.fn();
		const screen = await render(ColorPickerHarness, { value: '2274a5', onchange });
		const card = cardOf(screen.container);
		const sliders = slidersOf(card);
		expect(card.dataset.format).toBe('hex');
		expect(sliders.dataset.pickerSlidersState).toBe('idle');
		expect(Math.round(sliders.getBoundingClientRect().height)).toBe(31);
		const hue = rowOf(card, 'h')!;
		expectStableRow(hue);

		await chooseFormat('HSB');
		expect(card.dataset.format).toBe('hsb');
		await expect.element(page.getByRole('button', { name: 'Colour format HSB' })).toBeVisible();
		expect(Math.round(sliders.getBoundingClientRect().height)).toBeLessThan(101);
		expect(rowOf(card, 'h')).toBe(hue);
		expectStableRow(hue);
		expect(channelIds(card)).toEqual(['h', 's', 'v']);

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
		expect(rowOf(card, 'h')).toBe(hue);
		expectStableRow(hue);
		const entering = enteringRowsOf(card);
		expect(entering.map((row) => row.dataset.pickerChannel)).toEqual(['s', 'v']);
		for (const [index, wrapper] of entering.entries()) {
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
		expect(
			MOTION_DURATION.pickerSliderExit + PICKER_SLIDER_DELAYS[1] + MOTION_DURATION.pickerSliderSlide
		).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);

		await expect.poll(() => getComputedStyle(sliders).height).toBe('101px');
		await expect.poll(() => getComputedStyle(entering[0]).opacity).toBe('1');
		expect(Math.round(card.getBoundingClientRect().height)).toBe(283);

		const hex = screen.getByLabelText('Hex value');
		expect(hex.element().tagName).toBe('INPUT');
		await expect.element(hex).toHaveValue('2274A5');
		await hex.fill('aabbcc');
		await userEvent.keyboard('{Enter}');
		expect(onchange).toHaveBeenLastCalledWith('aabbcc');
		await expect.element(hex).toHaveValue('AABBCC');
	});

	it('arms only entering rows hidden for one frame, then opens into distinct mid-flight values', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const card = cardOf(screen.container);
		const sliders = slidersOf(card);
		const hue = rowOf(card, 'h')!;
		expect(sliders.dataset.pickerSlidersState).toBe('idle');

		await screen.rerender({ value: '2274a5', format: 'hsl' });
		expect(card.dataset.format).toBe('hsl');
		expect(sliders.dataset.pickerSlidersState).toBe('arming');
		expect(rowOf(card, 'h')).toBe(hue);
		expectStableRow(hue);
		const armedRows = enteringRowsOf(card);
		expect(armedRows.map((row) => row.dataset.pickerChannel)).toEqual(['s', 'l']);
		for (const row of armedRows) {
			const style = getComputedStyle(row);
			expect(style.opacity).toBe('0');
			expect(style.scale).toBe('0.6');
			expect(translateYOf(row)).toBeCloseTo(20, 2);
			expect(transitionFor(row, 'translate')).toBeNull();
		}

		await nextAnimationFrame();
		expect(sliders.dataset.pickerSlidersState).toBe('open');
		expect(rowOf(card, 'h')).toBe(hue);
		expectStableRow(hue);
		const rows = enteringRowsOf(card);
		for (const row of rows) void getComputedStyle(row).opacity;
		const rowAnimations = rows.map((row) => {
			const animations = row.getAnimations();
			for (const animation of animations) animation.pause();
			return animations;
		});
		expect(rowAnimations.map((animations) => animations.length)).toEqual([3, 3]);
		for (const animations of rowAnimations) {
			for (const animation of animations) animation.currentTime = 80;
		}
		const values = rows.map((row) => ({
			opacity: Number(getComputedStyle(row).opacity),
			translateY: translateYOf(row)
		}));
		expect(new Set(values.map((value) => value.opacity)).size).toBe(2);
		expect(new Set(values.map((value) => value.translateY.toFixed(3))).size).toBe(2);
		expect(values.every((value) => value.opacity > 0 && value.opacity < 1)).toBe(true);
		for (const animations of rowAnimations) {
			for (const animation of animations) animation.play();
		}
		await screen.unmount();
	});

	it('keeps Hue and Saturation stable while outgoing Value finishes before incoming Lightness starts', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5', format: 'hsb' });
		const card = cardOf(screen.container);
		const sliders = slidersOf(card);
		const hue = rowOf(card, 'h')!;
		const saturation = rowOf(card, 's')!;
		const value = rowOf(card, 'v')!;
		expectStableRow(hue);
		expectStableRow(saturation);
		expectStableRow(value);

		interface SliderSample {
			state: string;
			channels: string;
			hueNode: HTMLElement | null;
			saturationNode: HTMLElement | null;
			valueNode: HTMLElement | null;
			valueTransition: ReturnType<typeof transitionFor>;
			valueAnimations: number;
		}
		// The 80ms exit window is easy to miss after an awaited pointer click under load,
		// so record each slider state change synchronously from its mutations.
		const samples: SliderSample[] = [];
		let previousKey = '';
		const observer = new MutationObserver(() => {
			const state = sliders.dataset.pickerSlidersState ?? '';
			const channels = wrappersOf(card)
				.map((row) => `${row.dataset.pickerChannel}:${row.dataset.pickerSliderPhase}`)
				.join(',');
			const key = `${state}|${channels}`;
			if (key === previousKey) return;
			previousKey = key;
			const valueRow = rowOf(card, 'v');
			samples.push({
				state,
				channels,
				hueNode: rowOf(card, 'h'),
				saturationNode: rowOf(card, 's'),
				valueNode: valueRow,
				valueTransition: valueRow ? transitionFor(valueRow, 'translate') : null,
				valueAnimations: valueRow ? valueRow.getAnimations().length : 0
			});
		});
		observer.observe(sliders, {
			attributes: true,
			attributeFilter: ['data-picker-sliders-state', 'data-picker-slider-phase'],
			childList: true,
			subtree: true
		});

		await chooseFormat('HSL');
		expect(card.dataset.format).toBe('hsl');
		await expect.poll(() => rowOf(card, 'l')).not.toBeNull();
		await expect.poll(() => sliders.dataset.pickerSlidersState).toBe('open');
		observer.disconnect();
		expect(samples.length).toBeGreaterThan(0);
		const exitingIndex = samples.findIndex((sample) => sample.channels.includes('v:exiting'));
		const lightnessIndex = samples.findIndex((sample) => sample.channels.includes('l:'));
		expect(exitingIndex).toBeGreaterThanOrEqual(0);
		expect(lightnessIndex).toBeGreaterThan(exitingIndex);

		const exiting = samples[exitingIndex];
		expect(exiting.state).toBe('exiting');
		expect(exiting.channels).toBe('h:stable,s:stable,v:exiting');
		expect(exiting.valueNode).toBe(value);
		expect(exiting.valueTransition).not.toBeNull();
		expect(exiting.valueTransition!.ms).toBeCloseTo(MOTION_DURATION.pickerSliderExit, 1);
		expect(exiting.valueTransition!.timing).toBe(MOTION_EASE.exit);
		expect(exiting.valueAnimations).toBeGreaterThan(0);

		const firstLightness = samples[lightnessIndex];
		expect(firstLightness.valueNode).toBeNull();
		expect(firstLightness.channels).not.toContain('v:');
		expect(firstLightness.channels).toContain('h:stable,s:stable');
		for (const sample of samples.slice(lightnessIndex)) {
			expect(sample.valueNode).toBeNull();
		}
		for (const sample of samples) {
			expect(sample.hueNode).toBe(hue);
			expect(sample.saturationNode).toBe(saturation);
		}

		await expect.poll(() => sliders.dataset.pickerSlidersState).toBe('open');
		expect(rowOf(card, 'v')).toBeNull();
		expect(rowOf(card, 'h')).toBe(hue);
		expect(rowOf(card, 's')).toBe(saturation);
		expect(channelIds(card)).toEqual(['h', 's', 'l']);
		expectStableRow(hue);
		expectStableRow(saturation);
		const lightness = rowOf(card, 'l')!;
		expect(transitionFor(lightness, 'translate')!.ms).toBeCloseTo(
			MOTION_DURATION.pickerSliderSlide,
			1
		);
		expect(transitionFor(lightness, 'translate')!.delayMs).toBeCloseTo(0, 1);
		await expect.poll(() => getComputedStyle(sliders).height).toBe('101px');
		expect(
			MOTION_DURATION.pickerSliderExit + MOTION_DURATION.pickerSliderSlide
		).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
		expect(MOTION_DURATION.pickerFormat).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
	});

	it('removes stale rows and preserves shared nodes across rapid format changes', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const card = cardOf(screen.container);
		const sliders = slidersOf(card);
		const hue = rowOf(card, 'h')!;

		await screen.rerender({ value: '2274a5', format: 'hsb' });
		await nextAnimationFrame();
		expect(sliders.dataset.pickerSlidersState).toBe('open');
		expect(channelIds(card)).toEqual(['h', 's', 'v']);

		await screen.rerender({ value: '2274a5', format: 'cmyk' });
		expect(channelIds(card)).toEqual(['h', 's', 'v']);
		for (const id of ['h', 's', 'v']) {
			expect(rowOf(card, id)!.dataset.pickerSliderPhase).toBe('exiting');
		}
		expect(rowOf(card, 'h')).toBe(hue);
		expect(sliders.dataset.pickerSlidersState).toBe('exiting');

		await screen.rerender({ value: '2274a5', format: 'hex' });
		expect(rowOf(card, 'h')).toBe(hue);
		expect(hue.dataset.pickerSliderPhase).toBe('stable');
		for (const id of ['s', 'v']) {
			expect(rowOf(card, id)!.dataset.pickerSliderPhase).toBe('exiting');
		}

		await expect.poll(() => channelIds(card)).toEqual(['h']);
		expect(rowOf(card, 'h')).toBe(hue);
		expectStableRow(hue);
		expect(wrappersOf(card)).toHaveLength(1);
		await expect.poll(() => sliders.dataset.pickerSlidersState).toBe('idle');
		await expect.poll(() => getComputedStyle(sliders).height).toBe('31px');
		expect(Math.round(card.getBoundingClientRect().height)).toBe(213);
		expect(rowOf(card, 's')).toBeNull();
		expect(rowOf(card, 'v')).toBeNull();
		expect(rowOf(card, 'c')).toBeNull();
	});

	it('gives the fourth CMYK slider a 420ms format-change span and retargets rapid changes', async () => {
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
		expect(channelIds(card)).toEqual(['c', 'm', 'y', 'k']);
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
		expect(Math.max(...rowSpans)).toBe(340);
		const totalSpan = MOTION_DURATION.pickerSliderExit + Math.max(...rowSpans);
		expect(totalSpan).toBe(420);
		expect(totalSpan).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
		expect(MOTION_DURATION.pickerFormat).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
		expect(elementTransitionSpanMs(sliders)).toBeCloseTo(MOTION_DURATION.pickerFormat, 1);

		await expect.poll(() => getComputedStyle(sliders).height).toBe('136px');
		expect(Math.round(card.getBoundingClientRect().height)).toBe(318);

		await chooseFormat('Hex');
		expect(card.dataset.format).toBe('hex');
		await expect.poll(() => channelIds(card)).toEqual(['h']);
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
		await expect.poll(() => channelIds(card)).toEqual(['c', 'm', 'y', 'k']);
		await expect.poll(() => getComputedStyle(rowOf(card, 'c')!).opacity).toBe('1');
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
				const hue = rowOf(card, 'h')!;
				await chooseFormat('HSB');
				expect(card.dataset.format).toBe('hsb');
				expect(sliders.dataset.pickerSlidersState).toBe('idle');
				expect(rowOf(card, 'h')).toBe(hue);
				expectZeroDurations(sliders);
				expect(Math.round(sliders.getBoundingClientRect().height)).toBe(101);
				expect(Math.round(card.getBoundingClientRect().height)).toBe(283);
				expect(channelIds(card)).toEqual(['h', 's', 'v']);
				for (const wrapper of wrappersOf(card)) {
					expectZeroDurations(wrapper);
					expectStableRow(wrapper);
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
