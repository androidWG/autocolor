import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { cdp, page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import AddColorBubbleHarness from './helpers/AddColorBubbleHarness.svelte';
import {
	elementTransitionSpanMs,
	nextAnimationFrame as nextFrame,
	splitComputedList,
	transitionFor
} from './helpers/motion';
import { ADD_COLOR_CLIP_BLEED, addColorClipPath } from '#lib/ui/add-color';
import {
	MOTION_DELAY,
	MOTION_DURATION,
	MOTION_EASE,
	MOTION_SEQUENCE_CAP_MS,
	sequenceSpanMs
} from '#lib/ui/motion';
import '../src/routes/layout.css';

const collapsedPath = addColorClipPath({ progress: 0 });
const expandedPath = addColorClipPath({ progress: 1 });

function geometryOf(path: HTMLElement): string {
	const clip = path.style.clipPath;
	expect(clip.startsWith('path("')).toBe(true);
	expect(clip.endsWith('")')).toBe(true);
	return clip.slice(6, -2);
}

function partsOf(container: HTMLElement) {
	const root = container.querySelector<HTMLElement>('.material-add-bubble')!;
	const shape = root.querySelector<HTMLElement>('.material-add-bubble-shape')!;
	return {
		root,
		shape,
		path: shape.querySelector<HTMLElement>('.material-add-bubble-path')!,
		button: root.querySelector<HTMLButtonElement>('.material-add-bubble-button')!,
		plus: root.querySelector<HTMLElement>('.material-add-bubble-plus')!
	};
}

describe('AddColorBubble shape and trigger state', () => {
	it('renders one 68×112.16 App silhouette with a separate Lucide Plus', async () => {
		for (const theme of ['light', 'dark'] as const) {
			const screen = await render(AddColorBubbleHarness, {
				revealed: true,
				theme
			});
			const host = screen.container.querySelector<HTMLElement>('[data-add-bubble-host]')!;
			const { root, shape, path, button, plus } = partsOf(screen.container);
			await expect.poll(() => root.dataset.addState).toBe('open');
			await expect.poll(() => geometryOf(path)).toBe(expandedPath);
			await expect.poll(() => getComputedStyle(shape).scale).toBe('1');
			await expect.poll(() => getComputedStyle(shape).opacity).toBe('1');
			await expect.poll(() => getComputedStyle(plus).rotate).toBe('0deg');

			const hostBox = host.getBoundingClientRect();
			const rootBox = root.getBoundingClientRect();
			expect(rootBox.width).toBeCloseTo(68, 2);
			expect(rootBox.height).toBeCloseTo(112.16, 2);
			expect(rootBox.left + rootBox.width / 2).toBeCloseTo(hostBox.right + 4, 1);
			expect(rootBox.top + rootBox.height / 2).toBeCloseTo(hostBox.top + hostBox.height / 2, 1);

			const shapeBox = shape.getBoundingClientRect();
			expect(shapeBox.width).toBeCloseTo(68, 2);
			expect(shapeBox.height).toBeCloseTo(112.16, 2);
			expect(shape.tagName).toBe('DIV');
			expect(path.tagName).toBe('DIV');
			expect(shape.querySelectorAll('svg, path')).toHaveLength(0);
			expect(shape.querySelectorAll('.material-add-bubble-path')).toHaveLength(1);
			const pathBox = path.getBoundingClientRect();
			expect(pathBox.left).toBeCloseTo(rootBox.left - ADD_COLOR_CLIP_BLEED, 2);
			expect(pathBox.top).toBeCloseTo(rootBox.top - ADD_COLOR_CLIP_BLEED, 2);
			expect(pathBox.width).toBeCloseTo(68 + ADD_COLOR_CLIP_BLEED * 2, 2);
			expect(pathBox.height).toBeCloseTo(112.16 + ADD_COLOR_CLIP_BLEED * 2, 2);
			expect(getComputedStyle(path).position).toBe('absolute');
			expect(root.querySelectorAll('.material-add-bubble-shape')).toHaveLength(1);
			expect(root.querySelector('.material-add-bubble-disc')).toBeNull();
			expect(root.querySelectorAll('.material-add-bubble-vector')).toHaveLength(0);
			expect(getComputedStyle(path).backgroundColor).toBe(
				theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(21, 21, 21)'
			);
			expect(getComputedStyle(shape).filter).not.toBe('none');
			expect(getComputedStyle(path).filter).toBe('none');
			expect(getComputedStyle(path).boxShadow).toBe('none');

			const buttonBox = button.getBoundingClientRect();
			expect(buttonBox.width).toBeCloseTo(68, 2);
			expect(buttonBox.height).toBeCloseTo(68, 2);
			const plusBox = plus.getBoundingClientRect();
			expect(plusBox.width).toBeCloseTo(56, 2);
			expect(plusBox.height).toBeCloseTo(56, 2);
			const glyph = plus.querySelector('svg')!;
			expect(glyph.getAttribute('width')).toBe('32');
			expect(glyph.getAttribute('height')).toBe('32');
			expect(getComputedStyle(plus).color).toBe(
				theme === 'light' ? 'rgb(25, 25, 25)' : 'rgb(245, 245, 245)'
			);
			expect(button.getAttribute('aria-label')).toBe('Add colour between these two colours');
			expect(button.getAttribute('title')).toBeNull();
			expect(document.querySelector('[title]')).toBeNull();
			await screen.unmount();
		}
	});

	it('stays at rest closed, hidden and clickable only when revealed or focus-visible', async () => {
		const onAdd = vi.fn();
		const screen = await render(AddColorBubbleHarness, { revealed: false, onAdd });
		const { root, shape, path, button, plus } = partsOf(screen.container);
		await nextFrame();
		expect(root.dataset.addState).toBe('closed');
		expect(getComputedStyle(root).pointerEvents).toBe('none');
		expect(getComputedStyle(button).pointerEvents).toBe('none');
		expect(getComputedStyle(shape).opacity).toBe('0');
		expect(getComputedStyle(shape).scale).toBe('1.2');
		expect(geometryOf(path)).toBe(collapsedPath);
		expect(getComputedStyle(plus).opacity).toBe('0');
		expect(getComputedStyle(plus).rotate).toBe('90deg');

		await screen.rerender({ revealed: true, onAdd });
		expect(root.dataset.addState).toBe('open');
		expect(getComputedStyle(button).pointerEvents).toBe('auto');
		await expect.poll(() => getComputedStyle(shape).opacity).toBe('1');
		await expect.poll(() => getComputedStyle(shape).scale).toBe('1');
		await expect.poll(() => geometryOf(path)).toBe(expandedPath);
		await expect.poll(() => getComputedStyle(plus).scale).toBe('1');
		await expect.poll(() => getComputedStyle(plus).rotate).toBe('0deg');
		expect(button.tabIndex).toBe(0);
		button.click();
		expect(onAdd).toHaveBeenCalledTimes(1);

		await screen.rerender({ revealed: false, onAdd });
		expect(root.dataset.addState).toBe('closed');
		await expect.poll(() => Number(getComputedStyle(shape).opacity)).toBe(0);
		await expect.poll(() => Number(getComputedStyle(plus).opacity)).toBe(0);
		await expect.poll(() => geometryOf(path)).toBe(collapsedPath);

		button.focus();
		await expect.poll(() => root.dataset.addState).toBe('open');
		button.blur();
		await expect.poll(() => root.dataset.addState).toBe('closed');
	});

	it('does not keep the bubble revealed after pointer-click focus leaves hover', async () => {
		const onAdd = vi.fn();
		const screen = await render(AddColorBubbleHarness, { revealed: true, onAdd });
		const { root, button } = partsOf(screen.container);
		await expect.poll(() => root.dataset.addState).toBe('open');
		await page.elementLocator(button).click();
		expect(onAdd).toHaveBeenCalledTimes(1);
		expect(document.activeElement).toBe(button);
		expect(button.matches(':focus-visible')).toBe(false);
		await screen.rerender({ revealed: false, onAdd });
		await expect.poll(() => root.dataset.addState).toBe('closed');
	});

	it('arms one frame before opening when mounted already revealed', async () => {
		const screen = await render(AddColorBubbleHarness, { revealed: true });
		const { root, path } = partsOf(screen.container);
		expect(root.dataset.addState).toBe('closed');
		expect(geometryOf(path)).toBe(collapsedPath);
		await expect.poll(() => root.dataset.addState).toBe('open');
		await expect.poll(() => geometryOf(path)).toBe(expandedPath);
	});
});

describe('AddColorBubble bounded choreography', () => {
	it('runs enter transitions with the 210ms total span including rotation delay', async () => {
		const screen = await render(AddColorBubbleHarness, { revealed: false });
		const { root, shape, path, button, plus } = partsOf(screen.container);
		await nextFrame();
		await screen.rerender({ revealed: true });
		expect(root.dataset.addState).toBe('open');

		const shapeScale = transitionFor(shape, 'scale')!;
		const shapeOpacity = transitionFor(shape, 'opacity')!;
		expect(shapeScale.ms).toBeCloseTo(MOTION_DURATION.addBubble, 1);
		expect(shapeScale.timing).toBe(MOTION_EASE.addBubbleIn);
		expect(shapeOpacity.ms).toBeCloseTo(MOTION_DURATION.fast, 1);
		expect(transitionFor(button, 'scale')!.ms).toBeCloseTo(MOTION_DURATION.addBubble, 1);
		const plusScale = transitionFor(plus, 'scale')!;
		const plusRotate = transitionFor(plus, 'rotate')!;
		const plusOpacity = transitionFor(plus, 'opacity')!;
		expect(plusScale.ms).toBeCloseTo(MOTION_DURATION.addPlus, 1);
		expect(plusScale.timing).toBe(MOTION_EASE.overshoot);
		expect(plusRotate.ms).toBeCloseTo(MOTION_DURATION.addRotate, 1);
		expect(plusRotate.delayMs).toBeCloseTo(MOTION_DELAY.addRotate, 1);
		expect(plusRotate.timing).toBe(MOTION_EASE.overshoot);
		expect(plusOpacity.ms).toBeCloseTo(MOTION_DURATION.fast, 1);

		const enterSpan = sequenceSpanMs([
			{ duration: shapeScale.ms },
			{ duration: shapeOpacity.ms },
			{ duration: MOTION_DURATION.addVector },
			{ duration: plusScale.ms },
			{ duration: plusRotate.ms, delay: plusRotate.delayMs }
		]);
		expect(enterSpan).toBe(210);
		expect(enterSpan).toBeLessThanOrEqual(250);
		expect(enterSpan).toBeLessThan(MOTION_SEQUENCE_CAP_MS);
		for (const element of [button, shape, plus]) {
			expect(elementTransitionSpanMs(element)).toBeLessThanOrEqual(250);
		}
		await expect.poll(() => geometryOf(path)).toBe(expandedPath);
	});

	it('contracts inward on exit within 180ms without replaying rotation, then resets hidden', async () => {
		const screen = await render(AddColorBubbleHarness, { revealed: true });
		const { root, shape, path, button, plus } = partsOf(screen.container);
		await expect.poll(() => root.dataset.addState).toBe('open');
		await expect.poll(() => geometryOf(path)).toBe(expandedPath);
		await screen.rerender({ revealed: false });
		expect(root.dataset.addState).toBe('closed');
		expect(root.dataset.addExiting).toBe('true');

		expect(transitionFor(shape, 'scale')!.ms).toBeCloseTo(MOTION_DURATION.addBubble, 1);
		expect(transitionFor(shape, 'scale')!.timing).toBe(MOTION_EASE.addBubbleOut);
		expect(transitionFor(shape, 'opacity')!.ms).toBeCloseTo(MOTION_DURATION.fast, 1);
		expect(transitionFor(button, 'scale')!.timing).toBe(MOTION_EASE.addBubbleOut);
		const plusScale = transitionFor(plus, 'scale')!;
		const plusOpacity = transitionFor(plus, 'opacity')!;
		expect(plusScale.ms).toBeCloseTo(MOTION_DURATION.addPlus, 1);
		expect(plusScale.timing).toBe(MOTION_EASE.addBubbleOut);
		expect(plusOpacity.ms).toBeCloseTo(MOTION_DURATION.addFadeOut, 1);
		expect(plusOpacity.timing).toBe(MOTION_EASE.in);
		expect(transitionFor(plus, 'rotate')).toBeNull();
		const exitSpan = Math.max(
			MOTION_DURATION.addVector,
			...[button, shape, plus].map((element) => elementTransitionSpanMs(element))
		);
		expect(exitSpan).toBeCloseTo(180, 1);
		expect(exitSpan).toBeLessThanOrEqual(250);

		void getComputedStyle(shape).scale;
		const scaleAnimation = shape
			.getAnimations()
			.find(
				(animation): animation is CSSTransition =>
					'transitionProperty' in animation &&
					(animation as CSSTransition).transitionProperty === 'scale'
			)!;
		expect(scaleAnimation).toBeDefined();
		scaleAnimation.pause();
		scaleAnimation.currentTime = 90;
		const midScale = Number(getComputedStyle(shape).scale);
		expect(midScale).toBeGreaterThan(0.8);
		expect(midScale).toBeLessThan(1);
		scaleAnimation.play();

		await expect.poll(() => geometryOf(path)).toBe(collapsedPath);
		await expect.poll(() => root.dataset.addExiting).toBeUndefined();
		expect(getComputedStyle(shape).opacity).toBe('0');
		expect(getComputedStyle(shape).scale).toBe('1.2');
		expect(getComputedStyle(plus).rotate).toBe('90deg');
	});

	it('retargets the persistent silhouette mid-flight when hover reverses quickly', async () => {
		const screen = await render(AddColorBubbleHarness, { revealed: false });
		const { root, path } = partsOf(screen.container);
		await nextFrame();
		await nextFrame();
		// Svelte's Tween reads performance.now() on each animation frame, so a manually
		// advanced clock keeps mid-flight geometry observable even when frames stall.
		let clock = performance.now();
		const nowSpy = vi.spyOn(performance, 'now').mockImplementation(() => clock);
		try {
			await screen.rerender({ revealed: true });
			expect(root.dataset.addState).toBe('open');
			clock += 70;
			await nextFrame();
			await nextFrame();
			const midPath = geometryOf(path);
			expect(midPath).not.toBe(collapsedPath);
			expect(midPath).not.toBe(expandedPath);

			await screen.rerender({ revealed: false });
			expect(root.dataset.addState).toBe('closed');
			clock += 35;
			await nextFrame();
			await nextFrame();
			const retargeted = geometryOf(path);
			expect(retargeted).not.toBe(midPath);
			expect(retargeted).not.toBe(collapsedPath);
			expect(retargeted).not.toBe(expandedPath);

			await screen.rerender({ revealed: true });
			expect(root.dataset.addState).toBe('open');
			clock += 500;
			await nextFrame();
			await nextFrame();
			expect(geometryOf(path)).toBe(expandedPath);
		} finally {
			nowSpy.mockRestore();
		}
	});

	for (const mechanism of ['os', 'manual'] as const) {
		it(`snaps enter, exit and reveal under ${mechanism === 'os' ? 'OS' : 'manual'} reduced motion`, async () => {
			const session = mechanism === 'os' ? cdp() : null;
			if (session) {
				await session.send('Emulation.setEmulatedMedia', {
					features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
				});
			} else {
				document.documentElement.dataset.reduceMotion = 'true';
			}
			try {
				const screen = await render(AddColorBubbleHarness, { revealed: true });
				const { root, shape, path, button, plus } = partsOf(screen.container);
				expect(root.dataset.addState).toBe('open');
				expect(getComputedStyle(shape).opacity).toBe('1');
				expect(getComputedStyle(shape).scale).toBe('1');
				expect(geometryOf(path)).toBe(expandedPath);
				expect(getComputedStyle(plus).opacity).toBe('1');
				expect(getComputedStyle(plus).rotate).toBe('0deg');
				for (const element of [button, shape, plus]) {
					expect(
						splitComputedList(getComputedStyle(element).transitionDuration).every(
							(part) => Number.parseFloat(part) === 0
						)
					).toBe(true);
					expect(element.getAnimations()).toHaveLength(0);
				}

				await screen.rerender({ revealed: false });
				await tick();
				expect(root.dataset.addState).toBe('closed');
				expect(root.dataset.addExiting).toBeUndefined();
				expect(getComputedStyle(shape).opacity).toBe('0');
				expect(getComputedStyle(shape).scale).toBe('1.2');
				expect(geometryOf(path)).toBe(collapsedPath);
				expect(getComputedStyle(plus).opacity).toBe('0');
				expect(getComputedStyle(plus).rotate).toBe('90deg');
				expect(shape.getAnimations()).toHaveLength(0);

				button.focus();
				await tick();
				expect(root.dataset.addState).toBe('open');
				expect(geometryOf(path)).toBe(expandedPath);
				button.blur();
				await tick();
				expect(root.dataset.addState).toBe('closed');
				expect(geometryOf(path)).toBe(collapsedPath);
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
