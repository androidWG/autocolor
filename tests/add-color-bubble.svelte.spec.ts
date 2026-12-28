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
import {
	MOTION_DELAY,
	MOTION_DURATION,
	MOTION_EASE,
	MOTION_SEQUENCE_CAP_MS,
	sequenceSpanMs
} from '#lib/ui/motion';
import '../src/routes/layout.css';

function partsOf(container: HTMLElement) {
	const root = container.querySelector<HTMLElement>('.material-add-bubble')!;
	return {
		root,
		button: root.querySelector<HTMLButtonElement>('.material-add-bubble-button')!,
		disc: root.querySelector<HTMLElement>('.material-add-bubble-disc')!,
		vectors: Array.from(root.querySelectorAll<SVGElement>('.material-add-bubble-vector')),
		plus: root.querySelector<HTMLElement>('.material-add-bubble-plus')!
	};
}

describe('AddColorBubble shape and trigger state', () => {
	it('renders the 68×112.16 App group centered on the right edge in both themes', async () => {
		for (const theme of ['light', 'dark'] as const) {
			const screen = await render(AddColorBubbleHarness, {
				revealed: true,
				theme
			});
			const host = screen.container.querySelector<HTMLElement>('[data-add-bubble-host]')!;
			const { root, button, disc, vectors, plus } = partsOf(screen.container);
			await expect.poll(() => root.dataset.addState).toBe('open');
			await expect.poll(() => getComputedStyle(vectors[0]).scale).toBe('1');
			await expect.poll(() => getComputedStyle(plus).rotate).toBe('0deg');
			const hostBox = host.getBoundingClientRect();
			const rootBox = root.getBoundingClientRect();
			expect(rootBox.width).toBeCloseTo(68, 2);
			expect(rootBox.height).toBeCloseTo(112.16, 2);
			expect(rootBox.left + rootBox.width / 2).toBeCloseTo(hostBox.right, 1);
			expect(rootBox.top + rootBox.height / 2).toBeCloseTo(hostBox.top + hostBox.height / 2, 1);

			expect(vectors).toHaveLength(2);
			for (const vector of vectors) {
				const box = vector.getBoundingClientRect();
				expect(box.width).toBeCloseTo(55, 2);
				expect(box.height).toBeCloseTo(36, 2);
				expect(getComputedStyle(vector).fill).toBe(
					theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(21, 21, 21)'
				);
			}
			expect(vectors[0].getBoundingClientRect().top).toBeCloseTo(rootBox.top, 1);
			expect(vectors[1].getBoundingClientRect().bottom).toBeCloseTo(rootBox.bottom, 1);

			const discBox = disc.getBoundingClientRect();
			expect(discBox.width).toBeCloseTo(68, 2);
			expect(discBox.height).toBeCloseTo(68, 2);
			expect(getComputedStyle(disc).backgroundColor).toBe(
				theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(21, 21, 21)'
			);
			expect(getComputedStyle(disc).boxShadow).not.toBe('none');
			expect(getComputedStyle(vectors[0]).boxShadow).toBe('none');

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
		const { root, button, disc, vectors, plus } = partsOf(screen.container);
		await nextFrame();
		expect(root.dataset.addState).toBe('closed');
		expect(getComputedStyle(root).pointerEvents).toBe('none');
		expect(getComputedStyle(button).pointerEvents).toBe('none');
		expect(getComputedStyle(disc).opacity).toBe('0');
		expect(getComputedStyle(disc).scale).toBe('1.2');
		expect(getComputedStyle(vectors[0]).scale).toBe('0');
		expect(getComputedStyle(plus).opacity).toBe('0');
		expect(getComputedStyle(plus).rotate).toBe('180deg');

		await screen.rerender({ revealed: true, onAdd });
		expect(root.dataset.addState).toBe('open');
		expect(getComputedStyle(button).pointerEvents).toBe('auto');
		await expect.poll(() => getComputedStyle(disc).opacity).toBe('1');
		await expect.poll(() => getComputedStyle(disc).scale).toBe('1');
		await expect.poll(() => getComputedStyle(vectors[0]).scale).toBe('1');
		await expect.poll(() => getComputedStyle(plus).scale).toBe('1');
		await expect.poll(() => getComputedStyle(plus).rotate).toBe('0deg');
		expect(button.tabIndex).toBe(0);
		button.click();
		expect(onAdd).toHaveBeenCalledTimes(1);

		await screen.rerender({ revealed: false, onAdd });
		expect(root.dataset.addState).toBe('closed');
		await expect.poll(() => Number(getComputedStyle(disc).opacity)).toBe(0);
		await expect.poll(() => Number(getComputedStyle(plus).opacity)).toBe(0);
		await expect.poll(() => Number(getComputedStyle(vectors[0]).scale)).toBe(0);

		button.focus();
		await expect.poll(() => root.dataset.addState).toBe('open');
		button.blur();
		await expect.poll(() => root.dataset.addState).toBe('closed');
	});

	it('uses the exact App 96:4275 connector vector paths', async () => {
		const screen = await render(AddColorBubbleHarness, { revealed: true });
		const { vectors } = partsOf(screen.container);
		expect(vectors.map((vector) => vector.querySelector('path')?.getAttribute('d'))).toEqual([
			'M0 36H55C47.1091 25.5652 47.6308 29.3221 40 22C32.3692 14.6779 32 0 32 0H24C24 0 22.7557 15.0953 15 22C7.24425 28.9047 9.22706 25.2522 0 36Z',
			'M0 0H55C47.1091 10.4348 47.6308 6.67787 40 14C32.3692 21.3221 32 36 32 36H24C24 36 22.7557 20.9047 15 14C7.24425 7.09531 9.22706 10.7478 0 0Z'
		]);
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
		const { root } = partsOf(screen.container);
		expect(root.dataset.addState).toBe('closed');
		await expect.poll(() => root.dataset.addState).toBe('open');
	});
});

describe('AddColorBubble bounded choreography', () => {
	it('runs enter transitions with the 210ms total span including rotation delay', async () => {
		const screen = await render(AddColorBubbleHarness, { revealed: false });
		const { root, button, disc, vectors, plus } = partsOf(screen.container);
		await nextFrame();
		await screen.rerender({ revealed: true });
		expect(root.dataset.addState).toBe('open');

		const discScale = transitionFor(disc, 'scale')!;
		const discOpacity = transitionFor(disc, 'opacity')!;
		expect(discScale.ms).toBeCloseTo(MOTION_DURATION.addBubble, 1);
		expect(discScale.timing).toBe(MOTION_EASE.addBubbleIn);
		expect(discOpacity.ms).toBeCloseTo(MOTION_DURATION.fast, 1);
		expect(transitionFor(button, 'scale')!.ms).toBeCloseTo(MOTION_DURATION.addBubble, 1);
		for (const vector of vectors) {
			const vectorScale = transitionFor(vector, 'scale')!;
			expect(vectorScale.ms).toBeCloseTo(MOTION_DURATION.addVector, 1);
			expect(vectorScale.timing).toBe(MOTION_EASE.addVectorIn);
		}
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
			{ duration: discScale.ms },
			{ duration: discOpacity.ms },
			{ duration: transitionFor(vectors[0], 'scale')!.ms },
			{ duration: plusScale.ms },
			{ duration: plusRotate.ms, delay: plusRotate.delayMs }
		]);
		expect(enterSpan).toBe(210);
		expect(enterSpan).toBeLessThanOrEqual(250);
		expect(enterSpan).toBeLessThan(MOTION_SEQUENCE_CAP_MS);
		for (const element of [button, disc, ...vectors, plus]) {
			expect(elementTransitionSpanMs(element)).toBeLessThanOrEqual(250);
		}
	});

	it('runs exit transitions within 180ms, without replaying rotation', async () => {
		const screen = await render(AddColorBubbleHarness, { revealed: true });
		const { root, button, disc, vectors, plus } = partsOf(screen.container);
		await expect.poll(() => root.dataset.addState).toBe('open');
		await screen.rerender({ revealed: false });
		expect(root.dataset.addState).toBe('closed');

		expect(transitionFor(disc, 'scale')!.ms).toBeCloseTo(MOTION_DURATION.addBubble, 1);
		expect(transitionFor(disc, 'scale')!.timing).toBe(MOTION_EASE.addBubbleOut);
		expect(transitionFor(disc, 'opacity')!.ms).toBeCloseTo(MOTION_DURATION.fast, 1);
		expect(transitionFor(button, 'scale')!.timing).toBe(MOTION_EASE.addBubbleOut);
		for (const vector of vectors) {
			expect(transitionFor(vector, 'scale')!.ms).toBeCloseTo(MOTION_DURATION.addVector, 1);
			expect(transitionFor(vector, 'scale')!.timing).toBe(MOTION_EASE.addVectorOut);
		}
		const plusScale = transitionFor(plus, 'scale')!;
		const plusOpacity = transitionFor(plus, 'opacity')!;
		expect(plusScale.ms).toBeCloseTo(MOTION_DURATION.addPlus, 1);
		expect(plusScale.timing).toBe(MOTION_EASE.overshoot);
		expect(plusOpacity.ms).toBeCloseTo(MOTION_DURATION.addFadeOut, 1);
		expect(plusOpacity.timing).toBe(MOTION_EASE.in);
		expect(transitionFor(plus, 'rotate')).toBeNull();
		const exitSpan = Math.max(
			...[button, disc, ...vectors, plus].map((element) => elementTransitionSpanMs(element))
		);
		expect(exitSpan).toBeCloseTo(180, 1);
		expect(exitSpan).toBeLessThanOrEqual(250);
	});

	it('retargets mid-flight when hover reverses quickly', async () => {
		const screen = await render(AddColorBubbleHarness, { revealed: false });
		const { root, disc } = partsOf(screen.container);
		await nextFrame();
		await nextFrame();
		await screen.rerender({ revealed: true });
		await expect.poll(() => root.dataset.addState).toBe('open');
		await expect.poll(() => disc.getAnimations().length).toBeGreaterThan(0);
		for (const animation of disc.getAnimations()) animation.currentTime = 90;
		const midScale = Number(getComputedStyle(disc).scale);
		expect(midScale).toBeGreaterThan(1);
		expect(midScale).toBeLessThan(1.2);

		await screen.rerender({ revealed: false });
		expect(root.dataset.addState).toBe('closed');
		await expect.poll(() => disc.getAnimations().length).toBeGreaterThan(0);
		for (const animation of disc.getAnimations()) animation.currentTime = 45;

		await screen.rerender({ revealed: true });
		expect(root.dataset.addState).toBe('open');
		await expect.poll(() => disc.getAnimations().length).toBeGreaterThan(0);
		await expect.poll(() => getComputedStyle(disc).scale).toBe('1');
		await expect.poll(() => getComputedStyle(disc).opacity).toBe('1');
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
				const { root, button, disc, vectors, plus } = partsOf(screen.container);
				expect(root.dataset.addState).toBe('open');
				expect(getComputedStyle(disc).opacity).toBe('1');
				expect(getComputedStyle(disc).scale).toBe('1');
				expect(getComputedStyle(vectors[0]).scale).toBe('1');
				expect(getComputedStyle(plus).opacity).toBe('1');
				expect(getComputedStyle(plus).rotate).toBe('0deg');
				for (const element of [button, disc, ...vectors, plus]) {
					expect(
						splitComputedList(getComputedStyle(element).transitionDuration).every(
							(part) => Number.parseFloat(part) === 0
						)
					).toBe(true);
					expect(element.getAnimations()).toHaveLength(0);
				}

				await screen.rerender({ revealed: false });
				expect(root.dataset.addState).toBe('closed');
				expect(getComputedStyle(disc).opacity).toBe('0');
				expect(getComputedStyle(disc).scale).toBe('1.2');
				expect(getComputedStyle(vectors[0]).scale).toBe('0');
				expect(getComputedStyle(plus).opacity).toBe('0');
				expect(getComputedStyle(plus).rotate).toBe('180deg');
				expect(disc.getAnimations()).toHaveLength(0);

				button.focus();
				await tick();
				expect(root.dataset.addState).toBe('open');
				button.blur();
				await tick();
				expect(root.dataset.addState).toBe('closed');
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
