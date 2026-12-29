import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { cdp } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import {
	MOTION_SEQUENCE_CAP_MS,
	REDUCED_MOTION_QUERY,
	ROLLING_HEX_SCRAMBLE,
	ROLLING_NUMBER_MOTION
} from '#lib/ui/motion';
import RollingNumberHarness from './helpers/RollingNumberHarness.svelte';
import '../src/routes/layout.css';

const TUNED = {
	duration: ROLLING_NUMBER_MOTION.duration,
	bounce: ROLLING_NUMBER_MOTION.bounce,
	stagger: ROLLING_NUMBER_MOTION.stagger,
	speed: ROLLING_NUMBER_MOTION.speed
} as const;

async function waitForReady(): Promise<void> {
	await document.fonts.ready;
	await tick();
	await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
	await tick();
	await tick();
}

function rootOf(container: HTMLElement): HTMLElement {
	const root = container.querySelector<HTMLElement>('.rolling-number');
	if (!root) throw new Error('Missing rolling number root');
	return root;
}

function textOf(root: HTMLElement): HTMLElement {
	const text = root.querySelector<HTMLElement>('.rolling-number-text');
	if (!text) throw new Error('Missing rolling number text');
	return text;
}

function canvasOf(root: HTMLElement): HTMLCanvasElement {
	const canvas = root.querySelector<HTMLCanvasElement>('canvas.rolling-number-canvas');
	if (!canvas) throw new Error('Missing rolling number canvas');
	return canvas;
}

async function settle(root: HTMLElement): Promise<void> {
	await expect.poll(() => root.dataset.rollingState, { timeout: 2000 }).toBe('resting');
}

describe('RollingNumber component', () => {
	it('renders DOM text at rest with a hidden, aria-hidden canvas and mode attributes', async () => {
		const screen = await render(RollingNumberHarness, {
			value: '2274A5',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			theme: 'light',
			overlayTone: 'dark'
		});
		const root = rootOf(screen.container);
		await waitForReady();
		expect(root.dataset.rollingState).toBe('resting');
		expect(root.dataset.rollingMode).toBe('scramble');
		expect(textOf(root).textContent).toBe('2274A5');
		expect(root.textContent?.trim()).toBe('2274A5');
		expect(root.getAttribute('role')).toBeNull();
		expect(root.getAttribute('aria-label')).toBeNull();
		expect(root.getAttribute('aria-live')).toBeNull();
		const canvas = canvasOf(root);
		expect(canvas.getAttribute('aria-hidden')).toBe('true');
		expect(getComputedStyle(canvas).pointerEvents).toBe('none');
		expect(getComputedStyle(canvas).visibility).toBe('hidden');
		expect(canvas.style.height).toBe('30px');
		expect(canvas.dataset.align).toBe('start');
		expect(getComputedStyle(textOf(root)).opacity).toBe('1');
		expect(getComputedStyle(root).color).toBe('rgb(25, 25, 25)');
		expect(root.getBoundingClientRect().height).toBe(28);

		const numeric = await render(RollingNumberHarness, {
			value: 1234,
			...TUNED,
			theme: 'dark',
			overlayTone: 'light'
		});
		const numericRoot = rootOf(numeric.container);
		await waitForReady();
		expect(numericRoot.dataset.rollingMode).toBe('numeric');
		expect(numericRoot.dataset.rollingState).toBe('resting');
		expect(textOf(numericRoot).textContent).toBe('1234');
		expect(getComputedStyle(numericRoot).color).toBe('rgb(245, 245, 245)');
	});

	it('rolls after value changes with immediate DOM text, stable box and callback transitions', async () => {
		const callback = vi.fn();
		const transitions: Array<{ moving: boolean; at: number }> = [];
		const screen = await render(RollingNumberHarness, {
			value: '2274A5',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			onRollingChange: (moving: boolean) => {
				transitions.push({ moving, at: performance.now() });
				callback(moving);
			}
		});
		const root = rootOf(screen.container);
		await waitForReady();
		const restBox = root.getBoundingClientRect();
		expect(root.dataset.rollingState).toBe('resting');
		expect(callback).not.toHaveBeenCalled();

		await screen.rerender({
			value: '2274A6',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			onRollingChange: (moving: boolean) => {
				transitions.push({ moving, at: performance.now() });
				callback(moving);
			}
		});
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(textOf(root).textContent).toBe('2274A6');
		expect(getComputedStyle(textOf(root)).opacity).toBe('0');
		expect(getComputedStyle(canvasOf(root)).visibility).toBe('visible');
		expect(root.getBoundingClientRect()).toMatchObject({
			width: restBox.width,
			height: restBox.height
		});
		expect(callback).toHaveBeenCalledTimes(1);
		expect(callback).toHaveBeenLastCalledWith(true);

		await settle(root);
		expect(root.dataset.rollingState).toBe('resting');
		expect(textOf(root).textContent).toBe('2274A6');
		expect(getComputedStyle(textOf(root)).opacity).toBe('1');
		expect(getComputedStyle(canvasOf(root)).visibility).toBe('hidden');
		expect(root.getBoundingClientRect()).toMatchObject({
			width: restBox.width,
			height: restBox.height
		});
		expect(callback).toHaveBeenCalledTimes(2);
		expect(callback).toHaveBeenLastCalledWith(false);
		expect(transitions).toHaveLength(2);
		expect(transitions[0].moving).toBe(true);
		expect(transitions[1].moving).toBe(false);
		expect(transitions[1].at - transitions[0].at).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
	});

	it('rolls numeric values in classic mode and keeps DOM text immediate', async () => {
		const callback = vi.fn();
		const screen = await render(RollingNumberHarness, {
			value: 1234,
			...TUNED,
			onRollingChange: callback
		});
		const root = rootOf(screen.container);
		await waitForReady();
		expect(root.dataset.rollingMode).toBe('numeric');
		expect(root.dataset.rollingState).toBe('resting');
		expect(callback).not.toHaveBeenCalled();

		await screen.rerender({ value: 1256, ...TUNED, onRollingChange: callback });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(textOf(root).textContent).toBe('1256');
		expect(callback).toHaveBeenLastCalledWith(true);
		await settle(root);
		expect(root.dataset.rollingState).toBe('resting');
		expect(textOf(root).textContent).toBe('1256');
		expect(callback).toHaveBeenLastCalledWith(false);
	});

	it('snaps and re-measures on look changes and applies the align attribute', async () => {
		const callback = vi.fn();
		const props = {
			value: '2274A5',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			onRollingChange: callback
		};
		const screen = await render(RollingNumberHarness, props);
		const root = rootOf(screen.container);
		const canvas = canvasOf(root);
		await waitForReady();
		expect(canvas.dataset.align).toBe('start');

		await screen.rerender({ ...props, align: 'end' });
		await tick();
		expect(root.dataset.rollingState).toBe('resting');
		expect(canvas.dataset.align).toBe('end');
		expect(getComputedStyle(canvas).right).toBe('0px');

		await screen.rerender({ ...props, align: 'center' });
		await tick();
		expect(root.dataset.rollingState).toBe('resting');
		expect(canvas.dataset.align).toBe('center');

		await screen.rerender({ ...props, align: 'center', value: '2274A6' });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(callback).toHaveBeenLastCalledWith(true);

		await screen.rerender({ ...props, align: 'center', value: '2274A6', duration: 0.3 });
		await tick();
		expect(root.dataset.rollingState).toBe('resting');
		expect(callback).toHaveBeenLastCalledWith(false);
		expect(canvas.dataset.align).toBe('center');
		expect(getComputedStyle(textOf(root)).opacity).toBe('1');
	});

	it('snaps when animated is false, including mid-roll, and does not replay when re-enabled', async () => {
		const callback = vi.fn();
		const screen = await render(RollingNumberHarness, {
			value: '1234',
			...TUNED,
			onRollingChange: callback
		});
		const root = rootOf(screen.container);
		await waitForReady();
		await screen.rerender({ value: '5678', ...TUNED, onRollingChange: callback });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(callback).toHaveBeenLastCalledWith(true);

		await screen.rerender({
			value: '5678',
			animated: false,
			...TUNED,
			onRollingChange: callback
		});
		await tick();
		expect(root.dataset.rollingState).toBe('resting');
		expect(getComputedStyle(canvasOf(root)).visibility).toBe('hidden');
		expect(getComputedStyle(textOf(root)).opacity).toBe('1');
		expect(callback).toHaveBeenLastCalledWith(false);
		const callsAfterSnap = callback.mock.calls.length;

		await screen.rerender({
			value: '9999',
			animated: false,
			...TUNED,
			onRollingChange: callback
		});
		await tick();
		expect(root.dataset.rollingState).toBe('resting');
		expect(textOf(root).textContent).toBe('9999');
		expect(callback.mock.calls.length).toBe(callsAfterSnap);

		await screen.rerender({
			value: '9999',
			animated: true,
			...TUNED,
			onRollingChange: callback
		});
		await tick();
		expect(root.dataset.rollingState).toBe('resting');
		expect(callback.mock.calls.length).toBe(callsAfterSnap);

		await screen.rerender({
			value: '1111',
			animated: true,
			...TUNED,
			onRollingChange: callback
		});
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(callback).toHaveBeenLastCalledWith(true);
		await settle(root);
		expect(callback).toHaveBeenLastCalledWith(false);
	});

	it('snaps immediately under OS reduced motion and animates again after it is cleared', async () => {
		const session = cdp();
		await session.send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
		});
		try {
			const callback = vi.fn();
			const screen = await render(RollingNumberHarness, {
				value: '2274A5',
				scramble: ROLLING_HEX_SCRAMBLE,
				...TUNED,
				onRollingChange: callback
			});
			const root = rootOf(screen.container);
			await waitForReady();
			expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);
			expect(root.dataset.rollingState).toBe('resting');
			expect(callback).not.toHaveBeenCalled();

			await screen.rerender({
				value: '2274A6',
				scramble: ROLLING_HEX_SCRAMBLE,
				...TUNED,
				onRollingChange: callback
			});
			await tick();
			expect(root.dataset.rollingState).toBe('resting');
			expect(getComputedStyle(canvasOf(root)).visibility).toBe('hidden');
			expect(getComputedStyle(textOf(root)).opacity).toBe('1');
			expect(textOf(root).textContent).toBe('2274A6');
			expect(callback).not.toHaveBeenCalled();
		} finally {
			await session.send('Emulation.setEmulatedMedia', { features: [] });
		}

		await waitForReady();
		const after = await render(RollingNumberHarness, {
			value: '2274A5',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED
		});
		const afterRoot = rootOf(after.container);
		await waitForReady();
		await after.rerender({
			value: '2274A6',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED
		});
		await tick();
		expect(afterRoot.dataset.rollingState).toBe('moving');
		await settle(afterRoot);
	});

	it('snaps a live OS reduced-motion change mid-roll and resumes after toggling off', async () => {
		const session = cdp();
		const callback = vi.fn();
		const attrs = {
			value: '000000',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			onRollingChange: callback
		};
		const screen = await render(RollingNumberHarness, attrs);
		const root = rootOf(screen.container);
		await waitForReady();
		expect(callback).not.toHaveBeenCalled();
		await screen.rerender({ ...attrs, value: '123456' });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(callback).toHaveBeenLastCalledWith(true);
		const query = matchMedia(REDUCED_MOTION_QUERY);
		const cleared = new Promise<void>((resolve) => {
			const onChange = () => {
				if (!query.matches) {
					query.removeEventListener('change', onChange);
					resolve();
				}
			};
			query.addEventListener('change', onChange);
		});

		try {
			await session.send('Emulation.setEmulatedMedia', {
				features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
			});
			await settle(root);
			expect(root.dataset.rollingState).toBe('resting');
			expect(getComputedStyle(textOf(root)).opacity).toBe('1');
			expect(getComputedStyle(canvasOf(root)).visibility).toBe('hidden');
			expect(callback).toHaveBeenLastCalledWith(false);
			expect(textOf(root).textContent).toBe('123456');
			const callsAfterSnap = callback.mock.calls.length;
			await tick();
			await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
			expect(callback.mock.calls.length).toBe(callsAfterSnap);
		} finally {
			await session.send('Emulation.setEmulatedMedia', { features: [] });
		}

		await cleared;
		await tick();
		expect(root.dataset.rollingState).toBe('resting');
		await screen.rerender({ ...attrs, value: 'ABCDEF' });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(callback).toHaveBeenLastCalledWith(true);
		await settle(root);
		expect(root.dataset.rollingState).toBe('resting');
		expect(callback).toHaveBeenLastCalledWith(false);
	});

	it('snaps under the manual reduced-motion attribute before and during a roll', async () => {
		const callback = vi.fn();
		const props = {
			value: '2274A5',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			onRollingChange: callback
		};
		const screen = await render(RollingNumberHarness, props);
		const root = rootOf(screen.container);
		await waitForReady();
		document.documentElement.dataset.reduceMotion = 'true';
		await tick();
		try {
			await screen.rerender({ ...props, value: '2274A6' });
			await tick();
			expect(root.dataset.rollingState).toBe('resting');
			expect(getComputedStyle(canvasOf(root)).visibility).toBe('hidden');
			expect(getComputedStyle(textOf(root)).opacity).toBe('1');
			expect(callback).not.toHaveBeenCalled();
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}

		await tick();
		await screen.rerender({ ...props, value: '2274A7' });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(callback).toHaveBeenLastCalledWith(true);

		document.documentElement.dataset.reduceMotion = 'true';
		await tick();
		try {
			await settle(root);
			expect(getComputedStyle(textOf(root)).opacity).toBe('1');
			expect(getComputedStyle(canvasOf(root)).visibility).toBe('hidden');
			expect(callback).toHaveBeenLastCalledWith(false);
			expect(textOf(root).textContent).toBe('2274A7');
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}

		await tick();
		expect(root.dataset.rollingState).toBe('resting');
		await screen.rerender({ ...props, value: '2274A8' });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		await settle(root);
		expect(callback).toHaveBeenLastCalledWith(false);
	});

	it('re-reads ink on theme and overlay-tone changes without snapping or sticking', async () => {
		const moves: boolean[] = [];
		const callback = vi.fn((moving: boolean) => {
			moves.push(moving);
		});
		const props = {
			value: '2274A5',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			theme: 'light' as const,
			onRollingChange: callback
		};
		const screen = await render(RollingNumberHarness, props);
		const root = rootOf(screen.container);
		await waitForReady();
		expect(getComputedStyle(root).color).toBe('rgb(25, 25, 25)');

		await screen.rerender({ ...props, value: '2274A6' });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		await screen.rerender({ ...props, value: '2274A6', theme: 'dark' });
		await tick();
		expect(getComputedStyle(root).color).toBe('rgb(245, 245, 245)');
		expect(root.dataset.rollingState).toBe('moving');
		expect(moves).toEqual([true]);
		await settle(root);
		expect(moves).toEqual([true, false]);

		const tone = await render(RollingNumberHarness, {
			value: '2274A5',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			overlayTone: 'dark'
		});
		const toneRoot = rootOf(tone.container);
		const toneWrapper = tone.container.querySelector<HTMLElement>('[data-overlay-tone]')!;
		await waitForReady();
		expect(getComputedStyle(toneRoot).color).toBe('rgb(25, 25, 25)');
		await tone.rerender({
			value: '2274A6',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			overlayTone: 'dark'
		});
		await tick();
		expect(toneRoot.dataset.rollingState).toBe('moving');
		toneWrapper.dataset.overlayTone = 'light';
		await tick();
		expect(getComputedStyle(toneRoot).color).toBe('rgb(245, 245, 245)');
		expect(toneRoot.dataset.rollingState).toBe('moving');
		await settle(toneRoot);
		expect(toneRoot.dataset.rollingState).toBe('resting');
		expect(getComputedStyle(textOf(toneRoot)).opacity).toBe('1');
		expect(getComputedStyle(canvasOf(toneRoot)).visibility).toBe('hidden');
		toneWrapper.dataset.overlayTone = 'dark';
		await tick();
		expect(getComputedStyle(toneRoot).color).toBe('rgb(25, 25, 25)');
	});

	it('fires the callback only on resting/moving transitions during live retargets', async () => {
		const callback = vi.fn();
		const props = {
			value: '2274A5',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			onRollingChange: callback
		};
		const screen = await render(RollingNumberHarness, props);
		const root = rootOf(screen.container);
		await waitForReady();
		expect(callback).not.toHaveBeenCalled();
		await screen.rerender({ ...props, value: '2274A6' });
		await tick();
		expect(callback.mock.calls).toEqual([[true]]);
		await screen.rerender({ ...props, value: '2274A7' });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(callback.mock.calls).toEqual([[true]]);
		await screen.rerender({ ...props, value: '2274A8' });
		await tick();
		expect(callback.mock.calls).toEqual([[true]]);
		await settle(root);
		expect(callback.mock.calls).toEqual([[true], [false]]);
		expect(textOf(root).textContent).toBe('2274A8');

		await screen.rerender({ ...props, value: '2274A9' });
		await tick();
		expect(callback.mock.calls).toEqual([[true], [false], [true]]);
		await screen.rerender({ ...props, value: '2274A9', animated: false });
		await tick();
		expect(callback.mock.calls).toEqual([[true], [false], [true], [false]]);
		expect(root.dataset.rollingState).toBe('resting');
	});

	it('cleans up a running animation on unmount', async () => {
		const callback = vi.fn();
		const screen = await render(RollingNumberHarness, {
			value: '2274A5',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			onRollingChange: callback
		});
		const root = rootOf(screen.container);
		await waitForReady();
		await screen.rerender({
			value: '2274A6',
			scramble: ROLLING_HEX_SCRAMBLE,
			...TUNED,
			onRollingChange: callback
		});
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		await screen.unmount();
		await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
		await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
		expect(callback.mock.calls).toEqual([[true]]);
	});
});
