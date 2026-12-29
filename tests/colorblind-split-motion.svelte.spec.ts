import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { cdp, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { colorblindSplitPalette } from '#lib/palette/colorblind';
import ColorblindHarness from './helpers/ColorblindHarness.svelte';
import {
	arrowOf,
	cancelAnimations,
	cardOf,
	copyButtonOf,
	hoverCard,
	hoverOutside,
	nextAnimationFrame,
	openSplitPicker,
	partOf,
	pauseAnimations,
	pickerFrameOf,
	seconds,
	splitAnimations,
	splitPaths
} from './helpers/split';
import '../src/routes/layout.css';

async function waitForReady(): Promise<void> {
	await document.fonts.ready;
	await tick();
	await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
	await tick();
	await tick();
}

async function withReducedMotion(
	mechanism: 'os' | 'manual',
	run: () => Promise<void>
): Promise<void> {
	if (mechanism === 'manual') {
		document.documentElement.dataset.reduceMotion = 'true';
		try {
			await run();
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}
		return;
	}
	const session = cdp();
	await session.send('Emulation.setEmulatedMedia', {
		features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
	});
	try {
		await run();
	} finally {
		await session.send('Emulation.setEmulatedMedia', { features: [] });
	}
}

async function assertSplitMotionSnapped(mechanism: 'os' | 'manual'): Promise<void> {
	await withReducedMotion(mechanism, async () => {
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia'
		});
		const card = cardOf(screen.container);
		const controls = card.querySelector<HTMLElement>('.material-swatch-controls')!;
		const original = partOf(card, 'original');
		const bottomPath = splitPaths(card)[1];
		expect(
			seconds(getComputedStyle(bottomPath).transitionDuration).every((part) => part === 0)
		).toBe(true);
		expect(seconds(getComputedStyle(original).transitionDuration).every((part) => part === 0)).toBe(
			true
		);
		await screen.rerender({ hex: '2274a5', mode: 'deuteranopia' });
		expect(getComputedStyle(bottomPath).fill).toBe('rgb(75, 95, 164)');
		expect(bottomPath.getAnimations()).toHaveLength(0);
		const simulatedCode = partOf(card, 'simulated').querySelector<HTMLElement>(
			'.material-color-code'
		)!;
		expect(simulatedCode.textContent?.trim()).toBe('4B5FA4');
		expect(getComputedStyle(simulatedCode).animationName).toBe('none');
		expect(getComputedStyle(simulatedCode).opacity).toBe('1');

		await hoverCard(card);
		await expect.poll(() => controls.dataset.controlsState).toBe('open');
		expect(card.dataset.splitControlsOpen).toBe('true');
		expect(getComputedStyle(original).visibility).toBe('visible');
		expect(getComputedStyle(original).opacity).toBe('1');
		expect(getComputedStyle(original).position).toBe('relative');
		expect(
			Math.round(original.getBoundingClientRect().top - controls.getBoundingClientRect().bottom)
		).toBe(24);
		expect(seconds(getComputedStyle(controls).transitionDuration).every((part) => part === 0)).toBe(
			true
		);

		await hoverOutside(card);
		await expect.poll(() => controls.dataset.controlsState).toBe('hidden');
		expect(card.dataset.splitControlsOpen).toBeUndefined();
		expect(getComputedStyle(original).visibility).toBe('visible');
		expect(getComputedStyle(original).opacity).toBe('1');
		expect(getComputedStyle(original).position).toBe('static');
		expect(original.getAnimations()).toHaveLength(0);
		expect(getComputedStyle(original).transitionDuration).toBe('0s');
		expect(seconds(getComputedStyle(controls).transitionDuration).every((part) => part === 0)).toBe(
			true
		);
	});
}

describe('SwatchCard colorblind split motion', () => {
	it('animates both split fills on palette changes and simulated labels on filter changes, with clean interruption', async () => {
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia'
		});
		const card = cardOf(screen.container);
		const [topPath, bottomPath] = splitPaths(card);
		const originalButton = copyButtonOf(partOf(card, 'original'));
		const simulatedButton = copyButtonOf(partOf(card, 'simulated'));
		const initialSimulatedCode = partOf(card, 'simulated').querySelector<HTMLElement>(
			'.material-color-code'
		)!;
		expect(getComputedStyle(bottomPath).fill).toBe('rgb(93, 111, 168)');

		// Filter change: simulated fill and label animate; buttons stay mounted.
		await screen.rerender({ hex: '2274a5', mode: 'deuteranopia' });
		await nextAnimationFrame();
		const fillAnimations = bottomPath.getAnimations();
		expect(fillAnimations.length).toBeGreaterThan(0);
		pauseAnimations(fillAnimations, 100);
		const midFill = getComputedStyle(bottomPath).fill;
		expect(midFill).not.toBe('rgb(93, 111, 168)');
		expect(midFill).not.toBe('rgb(75, 95, 164)');
		expect(getComputedStyle(topPath).fill).toBe('rgb(34, 116, 165)');

		const nextSimulatedCode = partOf(card, 'simulated').querySelector<HTMLElement>(
			'.material-color-code'
		)!;
		expect(nextSimulatedCode).not.toBe(initialSimulatedCode);
		expect(nextSimulatedCode.textContent?.trim()).toBe('4B5FA4');
		const labelAnimations = nextSimulatedCode.getAnimations();
		expect(labelAnimations.length).toBeGreaterThan(0);
		pauseAnimations(labelAnimations, 75);
		const midLabelOpacity = Number(getComputedStyle(nextSimulatedCode).opacity);
		expect(midLabelOpacity).toBeGreaterThan(0);
		expect(midLabelOpacity).toBeLessThan(1);
		expect(copyButtonOf(partOf(card, 'original'))).toBe(originalButton);
		expect(copyButtonOf(partOf(card, 'simulated'))).toBe(simulatedButton);

		cancelAnimations([...bottomPath.getAnimations(), ...nextSimulatedCode.getAnimations()]);
		await expect.poll(() => getComputedStyle(bottomPath).fill).toBe('rgb(75, 95, 164)');
		expect(bottomPath.getAttribute('fill')).toBe('#4b5fa4');
		expect(nextSimulatedCode.textContent?.trim()).toBe('4B5FA4');
		expect(Number(getComputedStyle(nextSimulatedCode).opacity)).toBe(1);

		// Rapid filter switches while mid-transition retarget cleanly with no stale state.
		await screen.rerender({ hex: '2274a5', mode: 'tritanopia' });
		await nextAnimationFrame();
		pauseAnimations(bottomPath.getAnimations(), 100);
		const interruptedFill = getComputedStyle(bottomPath).fill;
		expect(interruptedFill).not.toBe('rgb(75, 95, 164)');
		expect(interruptedFill).not.toBe('rgb(4, 130, 131)');
		await screen.rerender({ hex: '2274a5', mode: 'protanopia' });
		await nextAnimationFrame();
		pauseAnimations(splitAnimations(card), 100);
		expect(getComputedStyle(bottomPath).fill).not.toBe('rgb(93, 111, 168)');
		cancelAnimations(splitAnimations(card));
		await expect.poll(() => getComputedStyle(bottomPath).fill).toBe('rgb(93, 111, 168)');
		expect(bottomPath.getAttribute('fill')).toBe('#5d6fa8');
		const settledSimulatedCode = partOf(card, 'simulated').querySelector<HTMLElement>(
			'.material-color-code'
		)!;
		expect(settledSimulatedCode.textContent?.trim()).toBe('5D6FA8');
		expect(getComputedStyle(settledSimulatedCode).opacity).toBe('1');
		await expect.poll(() => splitAnimations(card).length).toBe(0);

		// Palette change: both original and simulated fills transition; labels update in place.
		await screen.rerender({ hex: '123456', mode: 'protanopia' });
		await nextAnimationFrame();
		const topAnimations = topPath.getAnimations();
		const mixedBottomAnimations = bottomPath.getAnimations();
		expect(topAnimations.length).toBeGreaterThan(0);
		expect(mixedBottomAnimations.length).toBeGreaterThan(0);
		pauseAnimations([...topAnimations, ...mixedBottomAnimations], 100);
		const midTop = getComputedStyle(topPath).fill;
		const midBottom = getComputedStyle(bottomPath).fill;
		expect(midTop).not.toBe('rgb(34, 116, 165)');
		expect(midTop).not.toBe('rgb(18, 52, 86)');
		expect(midBottom).not.toBe('rgb(93, 111, 168)');
		expect(midBottom).not.toBe('rgb(40, 51, 88)');
		cancelAnimations([...topAnimations, ...mixedBottomAnimations]);
		await expect.poll(() => getComputedStyle(topPath).fill).toBe('rgb(18, 52, 86)');
		await expect.poll(() => getComputedStyle(bottomPath).fill).toBe('rgb(40, 51, 88)');
		expect(topPath.getAttribute('fill')).toBe('#123456');
		expect(bottomPath.getAttribute('fill')).toBe('#283358');
		expect(partOf(card, 'simulated').querySelector('.material-color-code')).toBe(
			settledSimulatedCode
		);
	});

	it('remounts and snaps the simulated code on filter changes while palette changes roll in place', async () => {
		const screen = await render(ColorblindHarness, {
			hex: '2274a5',
			mode: 'protanopia'
		});
		const card = cardOf(screen.container);
		const initialCode = partOf(card, 'simulated').querySelector<HTMLElement>(
			'.material-color-code'
		)!;
		const initialRoot = initialCode.querySelector<HTMLElement>('.rolling-number')!;
		await waitForReady();
		expect(initialRoot.dataset.rollingState).toBe('resting');
		expect(initialRoot.dataset.rollingMode).toBe('scramble');
		expect(initialCode.textContent?.trim()).toBe('5D6FA8');

		await screen.rerender({ hex: '2274a5', mode: 'deuteranopia' });
		await tick();
		const remountedCode = partOf(card, 'simulated').querySelector<HTMLElement>(
			'.material-color-code'
		)!;
		expect(remountedCode).not.toBe(initialCode);
		const remountedRoot = remountedCode.querySelector<HTMLElement>('.rolling-number')!;
		expect(remountedRoot).not.toBe(initialRoot);
		expect(remountedRoot.dataset.rollingState).toBe('resting');
		expect(remountedCode.textContent?.trim()).toBe('4B5FA4');
		expect(remountedCode.querySelector('.rolling-number-text')?.textContent).toBe('4B5FA4');
		expect(
			getComputedStyle(remountedCode.querySelector<HTMLCanvasElement>('canvas')!).visibility
		).toBe('hidden');
		expect(remountedCode.getAnimations().length).toBeGreaterThan(0);
		await waitForReady();
		expect(remountedRoot.dataset.rollingState).toBe('resting');

		const expectedSimulated = colorblindSplitPalette(
			['123456'],
			'deuteranopia'
		)[0].simulatedHex.toUpperCase();
		const originalCode = partOf(card, 'original').querySelector<HTMLElement>(
			'.material-color-code'
		)!;
		const originalRoot = originalCode.querySelector<HTMLElement>('.rolling-number')!;
		await screen.rerender({ hex: '123456', mode: 'deuteranopia' });
		await tick();
		expect(partOf(card, 'simulated').querySelector('.material-color-code')).toBe(remountedCode);
		expect(remountedCode.querySelector('.rolling-number')).toBe(remountedRoot);
		expect(remountedRoot.dataset.rollingState).toBe('moving');
		expect(remountedCode.textContent?.trim()).toBe(expectedSimulated);
		expect(remountedCode.querySelector('.rolling-number-text')?.textContent).toBe(
			expectedSimulated
		);
		expect(
			getComputedStyle(remountedCode.querySelector<HTMLElement>('.rolling-number-text')!).opacity
		).toBe('0');
		expect(originalCode.querySelector('.rolling-number')).toBe(originalRoot);
		expect(originalRoot.dataset.rollingState).toBe('moving');
		expect(originalCode.textContent?.trim()).toBe('123456');
		await expect.poll(() => remountedRoot.dataset.rollingState, { timeout: 2000 }).toBe('resting');
		await expect.poll(() => originalRoot.dataset.rollingState, { timeout: 2000 }).toBe('resting');
		expect(
			getComputedStyle(remountedCode.querySelector<HTMLCanvasElement>('canvas')!).visibility
		).toBe('hidden');
		expect(remountedCode.textContent?.trim()).toBe(expectedSimulated);

		const reducedSimulated = colorblindSplitPalette(
			['abcdef'],
			'deuteranopia'
		)[0].simulatedHex.toUpperCase();
		document.documentElement.dataset.reduceMotion = 'true';
		await tick();
		try {
			await screen.rerender({ hex: 'abcdef', mode: 'deuteranopia' });
			await tick();
			expect(remountedCode.querySelector('.rolling-number')).toBe(remountedRoot);
			expect(remountedRoot.dataset.rollingState).toBe('resting');
			expect(remountedCode.textContent?.trim()).toBe(reducedSimulated);
			expect(
				getComputedStyle(remountedCode.querySelector<HTMLElement>('.rolling-number-text')!).opacity
			).toBe('1');
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}
	});

	for (const mechanism of ['os', 'manual'] as const) {
		it(`snaps split motion, controls and code visibility under ${mechanism === 'os' ? 'OS' : 'manual'} reduced motion`, async () => {
			await assertSplitMotionSnapped(mechanism);
		});
	}

	it('opens and closes the split picker immediately under reduced motion', async () => {
		await withReducedMotion('os', async () => {
			const screen = await render(ColorblindHarness, {
				hex: '2274a5',
				mode: 'protanopia'
			});
			const card = cardOf(screen.container);
			const closedBottom = splitPaths(card)[1].getAttribute('d');
			await openSplitPicker(card);
			const close = card.querySelector<HTMLButtonElement>(
				'button[aria-label="Close colour picker"]'
			)!;
			expect(close).not.toBeNull();
			for (const element of [pickerFrameOf(card), close]) {
				expect(
					seconds(getComputedStyle(element).transitionDuration).every((part) => part === 0)
				).toBe(true);
			}
			const original = partOf(card, 'original');
			const simulated = partOf(card, 'simulated');
			expect(getComputedStyle(original).visibility).toBe('hidden');
			expect(getComputedStyle(original).opacity).toBe('0');
			expect(getComputedStyle(simulated).visibility).toBe('visible');
			expect(getComputedStyle(simulated).opacity).toBe('1');
			expect(splitPaths(card)[1].getAttribute('d')).not.toBe(closedBottom);
			pickerFrameOf(card).focus();
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => card.querySelector('[data-picker-frame]')).toBeNull();
			expect(arrowOf(card)).not.toBeNull();
			expect(splitPaths(card)[1].getAttribute('d')).toBe(closedBottom);
			for (const part of [original, simulated]) {
				expect(getComputedStyle(part).visibility).toBe('visible');
				expect(getComputedStyle(part).opacity).toBe('1');
				expect(part.getAnimations()).toHaveLength(0);
			}
			expect(card.querySelectorAll('[title]')).toHaveLength(0);
		});
	});
});
