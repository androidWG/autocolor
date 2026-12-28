import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import SwatchSurface from '#lib/components/palette/SwatchSurface.svelte';
import {
	SWATCH_BOTTOM_RADIUS,
	SWATCH_NOTCH_DEPTH,
	SWATCH_NOTCH_RADIUS,
	SWATCH_NOTCH_WIDTH,
	SWATCH_TOP_RADIUS,
	swatchPath
} from '#lib/ui/notch';
import '../src/routes/layout.css';

function nextAnimationFrame(): Promise<void> {
	return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

function pathFor(width: number, height: number, notchDepth: number): string {
	return swatchPath({
		width,
		height,
		topRadius: SWATCH_TOP_RADIUS,
		bottomRadius: SWATCH_BOTTOM_RADIUS,
		notchWidth: SWATCH_NOTCH_WIDTH.medium,
		notchDepth,
		notchRadius: SWATCH_NOTCH_RADIUS
	});
}

describe('SwatchSurface persistent notch motion', () => {
	it('retargets the spring mid-flight instead of snapping on rapid input', async () => {
		const screen = await render(SwatchSurface, {
			hex: '2274a5',
			notchOpen: false,
			class: 'h-96 w-64'
		});
		const svg = screen.container.querySelector('svg')!;
		const path = svg.querySelector('path')!;
		await expect
			.poll(() => (svg.getAttribute('viewBox') ?? '').split(' ').slice(2).join(' '))
			.toBe('256 384');

		const [, , width, height] = (svg.getAttribute('viewBox') ?? '').split(' ').map(Number);
		const restPath = pathFor(width, height, 0);
		const openPath = pathFor(width, height, SWATCH_NOTCH_DEPTH);
		expect(path.getAttribute('d')).toBe(restPath);

		await screen.rerender({ hex: '2274a5', notchOpen: true, class: 'h-96 w-64' });
		await expect
			.poll(() => {
				const current = path.getAttribute('d');
				return current !== restPath && current !== openPath;
			})
			.toBe(true);
		const midPath = path.getAttribute('d')!;

		await screen.rerender({ hex: '2274a5', notchOpen: false, class: 'h-96 w-64' });
		await nextAnimationFrame();
		const retargeted = path.getAttribute('d')!;
		expect(retargeted).not.toBe(restPath);
		expect(retargeted).not.toBe(openPath);
		expect(retargeted).not.toBe(midPath);

		await expect.poll(() => path.getAttribute('d')).toBe(restPath);
	});

	it('snaps the spring when the manual reduce-motion attribute is set', async () => {
		const screen = await render(SwatchSurface, {
			hex: '2274a5',
			notchOpen: false,
			class: 'h-96 w-64'
		});
		const svg = screen.container.querySelector('svg')!;
		const path = svg.querySelector('path')!;
		await expect
			.poll(() => (svg.getAttribute('viewBox') ?? '').split(' ').slice(2).join(' '))
			.toBe('256 384');
		const [, , width, height] = (svg.getAttribute('viewBox') ?? '').split(' ').map(Number);
		const openPath = pathFor(width, height, SWATCH_NOTCH_DEPTH);

		document.documentElement.dataset.reduceMotion = 'true';
		try {
			await screen.rerender({ hex: '2274a5', notchOpen: true, class: 'h-96 w-64' });
			expect(path.getAttribute('d')).toBe(openPath);
			await screen.rerender({ hex: '2274a5', notchOpen: false, class: 'h-96 w-64' });
			expect(path.getAttribute('d')).toBe(pathFor(width, height, 0));
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}
	});
});
