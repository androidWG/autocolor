import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { MOTION_SEQUENCE_CAP_MS } from '#lib/ui/motion';
import ColorCodeHarness from './helpers/ColorCodeHarness.svelte';
import '../src/routes/layout.css';

async function waitForReady(): Promise<void> {
	await document.fonts.ready;
	await tick();
	await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
	await tick();
}

interface RollingTransition {
	state: string;
	at: number;
}

const TONE_CASES = [
	{
		overlayTone: 'dark',
		ink: 'rgb(25, 25, 25)',
		fill: 'rgba(255, 255, 255, 0.35)',
		stroke: 'rgba(255, 255, 255, 0.2)'
	},
	{
		overlayTone: 'light',
		ink: 'rgb(245, 245, 245)',
		fill: 'rgba(0, 0, 0, 0.25)',
		stroke: 'rgba(0, 0, 0, 0.2)'
	}
] as const;

describe('ColorCode', () => {
	it('renders glass and transparent variants over both overlay tones', async () => {
		for (const context of TONE_CASES) {
			for (const variant of ['glass', 'transparent'] as const) {
				const screen = await render(ColorCodeHarness, {
					hex: '2274a5',
					variant,
					theme: 'light',
					overlayTone: context.overlayTone
				});
				const chip = screen.container.querySelector<HTMLElement>('.material-color-code')!;
				const label = `${variant}/${context.overlayTone}`;
				expect(chip.textContent?.trim(), label).toBe('2274A5');
				expect(chip.getBoundingClientRect().height, label).toBe(38);
				const style = getComputedStyle(chip);
				expect(style.color, label).toBe(context.ink);
				expect(style.borderRadius, label).toBe('12px');
				expect(style.fontFamily.toLowerCase(), label).toContain('space mono');
				expect(style.fontSize, label).toBe('24px');
				expect(style.lineHeight, label).toBe('28px');
				expect(style.fontWeight, label).toBe('700');
				expect(style.padding, label).toBe('10px 12px');
				expect(style.textTransform, label).toBe('uppercase');
				const rim = getComputedStyle(chip, '::before');
				if (variant === 'glass') {
					expect(style.backgroundColor, label).toBe(context.fill);
					expect(style.boxShadow, label).not.toBe('none');
					expect(parseFloat(style.borderTopWidth), label).toBeGreaterThan(0);
					expect(rim.backgroundImage, label).toContain('conic-gradient');
					expect(rim.backgroundColor, label).toBe(context.stroke);
				} else {
					expect(style.backgroundColor, label).toBe('rgba(0, 0, 0, 0)');
					expect(style.boxShadow, label).toBe('none');
					expect(style.borderTopWidth, label).toBe('0px');
					expect(rim.backgroundImage, label).toBe('none');
					expect(rim.backgroundColor, label).toBe('rgba(0, 0, 0, 0)');
				}
				await screen.unmount();
			}
		}
	});

	it('renders its hex through the shared rolling number in scramble mode for both variants', async () => {
		for (const variant of ['glass', 'transparent'] as const) {
			const screen = await render(ColorCodeHarness, {
				hex: '2274a5',
				variant,
				theme: 'light',
				overlayTone: 'dark'
			});
			const chip = screen.container.querySelector<HTMLElement>('.material-color-code')!;
			const root = chip.querySelector<HTMLElement>('.rolling-number')!;
			await waitForReady();
			expect(root.dataset.rollingState, variant).toBe('resting');
			expect(root.dataset.rollingMode, variant).toBe('scramble');
			expect(chip.dataset.variant, variant).toBe(variant);
			expect(chip.textContent?.trim(), variant).toBe('2274A5');
			expect(chip.querySelector('.rolling-number-text')?.textContent, variant).toBe('2274A5');
			expect(chip.querySelector('canvas')?.getAttribute('aria-hidden'), variant).toBe('true');
			expect(chip.querySelector<HTMLCanvasElement>('canvas')?.style.height, variant).toBe('28px');
			expect(chip.getBoundingClientRect().height, variant).toBe(38);
			await screen.unmount();
		}
	});

	it('mounts at rest, then rolls in place with immediate DOM text within the sequence cap', async () => {
		const screen = await render(ColorCodeHarness, {
			hex: '2274a5',
			variant: 'glass',
			theme: 'light',
			overlayTone: 'dark'
		});
		const chip = screen.container.querySelector<HTMLElement>('.material-color-code')!;
		const root = chip.querySelector<HTMLElement>('.rolling-number')!;
		await waitForReady();
		expect(root.dataset.rollingState).toBe('resting');
		expect(root.dataset.rollingMode).toBe('scramble');
		const box = chip.getBoundingClientRect();
		const transitions: RollingTransition[] = [];
		const observer = new MutationObserver(() => {
			transitions.push({
				state: root.dataset.rollingState ?? '',
				at: performance.now()
			});
		});
		observer.observe(root, {
			attributes: true,
			attributeFilter: ['data-rolling-state']
		});

		await screen.rerender({
			hex: '00ff00',
			variant: 'glass',
			theme: 'light',
			overlayTone: 'dark'
		});
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(chip.textContent?.trim()).toBe('00FF00');
		expect(chip.querySelector('.rolling-number-text')?.textContent).toBe('00FF00');
		expect(chip.getBoundingClientRect()).toMatchObject({
			width: box.width,
			height: box.height
		});
		expect(getComputedStyle(chip.querySelector<HTMLElement>('.rolling-number-text')!).opacity).toBe(
			'0'
		);
		expect(getComputedStyle(chip.querySelector<HTMLCanvasElement>('canvas')!).visibility).toBe(
			'visible'
		);

		await expect.element(chip).toHaveTextContent('00FF00');
		await expect.poll(() => root.dataset.rollingState, { timeout: 2000 }).toBe('resting');
		observer.disconnect();
		expect(transitions.map((entry) => entry.state)).toEqual(['moving', 'resting']);
		expect(transitions[1].at - transitions[0].at).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
		expect(chip.getBoundingClientRect()).toMatchObject({
			width: box.width,
			height: box.height
		});
		expect(chip.textContent?.trim()).toBe('00FF00');
		expect(chip.querySelector('.rolling-number-text')?.textContent).toBe('00FF00');
		expect(getComputedStyle(chip.querySelector<HTMLElement>('.rolling-number-text')!).opacity).toBe(
			'1'
		);
		expect(getComputedStyle(chip.querySelector<HTMLCanvasElement>('canvas')!).visibility).toBe(
			'hidden'
		);
	});

	it('snaps a ColorCode value change under reduced motion', async () => {
		const screen = await render(ColorCodeHarness, {
			hex: '2274a5',
			variant: 'transparent',
			theme: 'light',
			overlayTone: 'light'
		});
		const chip = screen.container.querySelector<HTMLElement>('.material-color-code')!;
		const root = chip.querySelector<HTMLElement>('.rolling-number')!;
		await waitForReady();
		const transitions: string[] = [];
		const observer = new MutationObserver(() => {
			transitions.push(root.dataset.rollingState ?? '');
		});
		observer.observe(root, {
			attributes: true,
			attributeFilter: ['data-rolling-state']
		});
		document.documentElement.dataset.reduceMotion = 'true';
		await tick();
		try {
			await screen.rerender({
				hex: '00ff00',
				variant: 'transparent',
				theme: 'light',
				overlayTone: 'light'
			});
			await tick();
			expect(root.dataset.rollingState).toBe('resting');
			expect(chip.textContent?.trim()).toBe('00FF00');
			expect(
				getComputedStyle(chip.querySelector<HTMLElement>('.rolling-number-text')!).opacity
			).toBe('1');
			expect(getComputedStyle(chip.querySelector<HTMLCanvasElement>('canvas')!).visibility).toBe(
				'hidden'
			);
			await tick();
			expect(transitions).toEqual([]);
		} finally {
			observer.disconnect();
			delete document.documentElement.dataset.reduceMotion;
		}
	});

	it('keeps the transparent variant transparent on hover outside split chrome', async () => {
		document.documentElement.dataset.reduceMotion = 'true';
		try {
			const screen = await render(ColorCodeHarness, {
				hex: '2274a5',
				variant: 'transparent',
				theme: 'light',
				overlayTone: 'light'
			});
			const chip = screen.container.querySelector<HTMLElement>('.material-color-code')!;
			await page.elementLocator(chip).hover();
			const style = getComputedStyle(chip);
			expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
			expect(style.boxShadow).toBe('none');
			expect(getComputedStyle(chip, '::after').backgroundImage).toBe('none');
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}
	});
});
