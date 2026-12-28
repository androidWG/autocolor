import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { overlayToneFor } from '#lib/state/overlay';
import ShadesViewHarness from './helpers/ShadesViewHarness.svelte';
import '../src/routes/layout.css';

const FIGMA_RAMP = [
	'ffffff',
	'eef7fc',
	'ddeef8',
	'cce6f5',
	'bbddf1',
	'aad5ee',
	'99cdea',
	'88c4e7',
	'78bce3',
	'67b3e0',
	'56abdc',
	'45a3d9',
	'349ad5',
	'2a90cb',
	'2684ba',
	'2274a5',
	'1f6c98',
	'1c6087',
	'185477',
	'154866',
	'113c55',
	'0e3044',
	'0a2433',
	'071822',
	'030c11'
];

const BASE_INDEX = 15;

function rowsOf(container: HTMLElement): HTMLButtonElement[] {
	return Array.from(container.querySelectorAll<HTMLButtonElement>('[data-shade-row]'));
}

function rgbOf(hex: string): string {
	const value = Number.parseInt(hex, 16);
	return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
}

describe('ShadesView', () => {
	it('renders the 25-row Figma ladder with base row, geometry, typography and independent row tones', async () => {
		const screen = await render(ShadesViewHarness, { hex: '2274a5' });
		const root = screen.container.querySelector<HTMLElement>('[data-shades-view]')!;
		expect(root).not.toBeNull();
		expect(root.id).toBe('shades-ladder');
		expect(root.getAttribute('role')).toBe('group');
		expect(root.getAttribute('aria-label')).toBe('Shades');
		expect(getComputedStyle(root).borderRadius).toBe('24px');
		expect(getComputedStyle(root).overflow).toBe('hidden');
		expect(getComputedStyle(root).display).toBe('flex');
		expect(getComputedStyle(root).flexDirection).toBe('column');

		const rows = rowsOf(root);
		expect(rows).toHaveLength(25);
		expect(root.querySelectorAll('svg')).toHaveLength(0);

		const base = rows[BASE_INDEX];
		expect(base.dataset.selected).toBe('true');
		expect(base.getAttribute('aria-current')).toBe('true');
		expect(base.getAttribute('aria-label')).toBe('Close shades — base 2274A5');
		expect(base.textContent).toContain('2274A5');
		expect(base.textContent).toContain('ΔL 0.000');
		for (const [index, row] of rows.entries()) {
			expect(getComputedStyle(row).backgroundColor).toBe(rgbOf(FIGMA_RAMP[index]));
			expect(row.dataset.overlayTone).toBe(overlayToneFor(FIGMA_RAMP[index]));
			expect(getComputedStyle(row).display).toBe('flex');
			expect(getComputedStyle(row).alignItems).toBe('center');
			expect(getComputedStyle(row).justifyContent).toBe('space-between');
			expect(getComputedStyle(row).flexGrow).toBe('1');
			expect(getComputedStyle(row).minHeight).toBe('0px');
			expect(getComputedStyle(row).overflow).toBe('hidden');
			if (index !== BASE_INDEX) {
				expect(row.dataset.selected).toBe('false');
				expect(row.getAttribute('aria-current')).toBeNull();
				expect(row.getAttribute('aria-label')).toMatch(/^Use [0-9A-F]{6} \(ΔL [+-]?\d\.\d{3}\)$/);
			}
		}
		expect(rows[14].getAttribute('aria-label')).toBe('Use 2684BA (ΔL +0.060)');
		expect(rows[16].getAttribute('aria-label')).toBe('Use 1F6C98 (ΔL -0.032)');
		expect(rows[14].getAttribute('aria-label')?.match(/ΔL/g)).toHaveLength(1);
		expect(rows[14].textContent).toContain('ΔL +0.060');

		const firstStyle = getComputedStyle(rows[0]);
		const middleStyle = getComputedStyle(rows[1]);
		const lastStyle = getComputedStyle(rows[24]);
		expect(firstStyle.paddingTop).toBe('12px');
		expect(firstStyle.paddingBottom).toBe('8px');
		expect(firstStyle.paddingLeft).toBe('16px');
		expect(firstStyle.paddingRight).toBe('16px');
		expect(middleStyle.paddingTop).toBe('8px');
		expect(middleStyle.paddingBottom).toBe('8px');
		expect(middleStyle.paddingLeft).toBe('16px');
		expect(middleStyle.paddingRight).toBe('16px');
		expect(lastStyle.paddingTop).toBe('8px');
		expect(lastStyle.paddingBottom).toBe('12px');

		const heights = rows.map((row) => row.getBoundingClientRect().height);
		expect(heights.reduce((sum, value) => sum + value, 0)).toBeCloseTo(774, 0);
		expect(heights[0]).toBeGreaterThan(heights[1]);
		expect(heights[24]).toBeGreaterThan(heights[23]);

		const baseLabel = base.querySelector<HTMLElement>('.material-color-shade-label')!;
		const labelStyle = getComputedStyle(baseLabel);
		expect(baseLabel.textContent?.trim()).toBe('2274A5');
		expect(labelStyle.fontFamily).toContain('Space Mono');
		expect(labelStyle.fontSize).toBe('18px');
		expect(labelStyle.lineHeight).toBe('24px');
		expect(labelStyle.fontWeight).toBe('400');
		expect(labelStyle.textTransform).toBe('uppercase');

		const baseDelta = base.querySelector<HTMLElement>('.material-color-shade-delta')!;
		const deltaStyle = getComputedStyle(baseDelta);
		expect(baseDelta.textContent?.trim()).toBe('ΔL 0.000');
		expect(deltaStyle.fontFamily).toContain('Space Mono');
		expect(deltaStyle.fontSize).toBe('12px');
		expect(deltaStyle.lineHeight).toBe('16px');
		expect(deltaStyle.fontWeight).toBe('400');
		expect(deltaStyle.color).toBe('rgba(245, 245, 245, 0.5)');

		const baseDot = base.querySelector<HTMLElement>('.material-color-shade-dot')!;
		expect(Math.round(baseDot.getBoundingClientRect().width)).toBe(8);
		expect(Math.round(baseDot.getBoundingClientRect().height)).toBe(8);
		expect(getComputedStyle(baseDot).visibility).toBe('visible');
		expect(getComputedStyle(baseDot).opacity).toBe('1');
		expect(getComputedStyle(base).color).toBe('rgb(245, 245, 245)');
		expect(getComputedStyle(rows[0]).color).toBe('rgb(25, 25, 25)');
		expect(getComputedStyle(rows[24]).color).toBe('rgb(245, 245, 245)');
		expect(screen.container.querySelectorAll('[title]')).toHaveLength(0);
	});

	it('renders per-row overlay ink in both app themes', async () => {
		for (const theme of ['light', 'dark'] as const) {
			const screen = await render(ShadesViewHarness, { hex: '2274a5', theme });
			const rows = rowsOf(screen.container);
			for (const row of rows) {
				const tone = row.dataset.overlayTone;
				expect(getComputedStyle(row).color).toBe(
					tone === 'light' ? 'rgb(245, 245, 245)' : 'rgb(25, 25, 25)'
				);
				const delta = row.querySelector<HTMLElement>('.material-color-shade-delta')!;
				expect(getComputedStyle(delta).color).toBe(
					tone === 'light' ? 'rgba(245, 245, 245, 0.5)' : 'rgba(25, 25, 25, 0.5)'
				);
			}
		}
	});

	it('keeps the dot exclusive to the base row and reveals hex and delta per the visibility rules', async () => {
		const screen = await render(ShadesViewHarness, { hex: '2274a5' });
		const root = screen.container.querySelector<HTMLElement>('[data-shades-view]')!;
		const rows = rowsOf(root);
		const base = rows[BASE_INDEX];
		const other = rows[14];

		const parts = (row: HTMLElement) => ({
			dot: row.querySelector<HTMLElement>('.material-color-shade-dot')!,
			label: row.querySelector<HTMLElement>('.material-color-shade-label')!,
			delta: row.querySelector<HTMLElement>('.material-color-shade-delta')!
		});
		const baseParts = parts(base);
		const otherParts = parts(other);

		expect(getComputedStyle(baseParts.dot).visibility).toBe('visible');
		expect(getComputedStyle(baseParts.label).visibility).toBe('visible');
		expect(getComputedStyle(baseParts.delta).visibility).toBe('hidden');
		expect(getComputedStyle(otherParts.dot).visibility).toBe('hidden');
		expect(getComputedStyle(otherParts.label).visibility).toBe('hidden');
		expect(getComputedStyle(otherParts.delta).visibility).toBe('hidden');
		expect(Math.round(otherParts.dot.getBoundingClientRect().width)).toBe(8);

		await page.elementLocator(base).hover();
		await expect.poll(() => getComputedStyle(baseParts.delta).visibility).toBe('visible');
		expect(getComputedStyle(baseParts.delta).opacity).toBe('1');
		expect(getComputedStyle(baseParts.dot).visibility).toBe('visible');
		expect(getComputedStyle(baseParts.label).visibility).toBe('visible');

		await page.elementLocator(other).hover();
		await expect.poll(() => getComputedStyle(otherParts.label).visibility).toBe('visible');
		expect(otherParts.label.textContent?.trim()).toBe('2684BA');
		expect(otherParts.delta.textContent?.trim()).toBe('ΔL +0.060');
		expect(getComputedStyle(otherParts.delta).visibility).toBe('visible');
		expect(getComputedStyle(otherParts.delta).opacity).toBe('1');
		expect(getComputedStyle(otherParts.dot).visibility).toBe('hidden');
		expect(getComputedStyle(otherParts.dot).opacity).toBe('0');
		await expect.poll(() => getComputedStyle(baseParts.delta).visibility).toBe('hidden');
	});

	it('reveals non-base hex and delta on keyboard focus without revealing the dot', async () => {
		const screen = await render(ShadesViewHarness, { hex: '2274a5' });
		const rows = rowsOf(screen.container);
		const first = rows[0];
		const firstParts = {
			dot: first.querySelector<HTMLElement>('.material-color-shade-dot')!,
			label: first.querySelector<HTMLElement>('.material-color-shade-label')!,
			delta: first.querySelector<HTMLElement>('.material-color-shade-delta')!
		};
		await userEvent.keyboard('{Tab}');
		await expect.poll(() => document.activeElement).toBe(first);
		expect(first.matches(':focus-visible')).toBe(true);
		expect(firstParts.label.textContent?.trim()).toBe('FFFFFF');
		expect(firstParts.delta.textContent?.trim()).toMatch(/^ΔL \+\d\.\d{3}$/);
		expect(getComputedStyle(firstParts.label).visibility).toBe('visible');
		expect(getComputedStyle(firstParts.delta).visibility).toBe('visible');
		expect(getComputedStyle(firstParts.dot).visibility).toBe('hidden');
		const focusedStyle = getComputedStyle(first);
		expect(focusedStyle.outlineStyle).toBe('solid');
		expect(focusedStyle.outlineColor).toBe('rgb(25, 25, 25)');

		const base = rows[BASE_INDEX];
		await userEvent.keyboard('{Tab}'); // keyboard modality is active.
		base.focus();
		await expect.poll(() => base.matches(':focus-visible')).toBe(true);
		const baseDelta = base.querySelector<HTMLElement>('.material-color-shade-delta')!;
		expect(getComputedStyle(baseDelta).visibility).toBe('visible');
		expect(getComputedStyle(base.querySelector('.material-color-shade-dot')!).visibility).toBe(
			'visible'
		);
		expect(getComputedStyle(base.querySelector('.material-color-shade-label')!).visibility).toBe(
			'visible'
		);
	});

	it('exits on base row activation without selecting a shade', async () => {
		const onExit = vi.fn();
		const onSelect = vi.fn();
		const screen = await render(ShadesViewHarness, { hex: '2274a5', onExit, onSelect });
		const rows = rowsOf(screen.container);
		const base = rows[BASE_INDEX];

		await page.elementLocator(base).click();
		expect(onExit).toHaveBeenCalledTimes(1);
		expect(onSelect).not.toHaveBeenCalled();

		base.focus();
		await userEvent.keyboard('{Enter}');
		expect(onExit).toHaveBeenCalledTimes(2);
		await userEvent.keyboard(' ');
		expect(onExit).toHaveBeenCalledTimes(3);
		expect(onSelect).not.toHaveBeenCalled();
	});

	it('selects non-base rows from click and keyboard', async () => {
		const onExit = vi.fn();
		const onSelect = vi.fn();
		const screen = await render(ShadesViewHarness, { hex: '2274a5', onExit, onSelect });
		const rows = rowsOf(screen.container);

		await page.elementLocator(rows[14]).click();
		expect(onSelect).toHaveBeenLastCalledWith('2684ba');
		expect(onSelect).toHaveBeenCalledTimes(1);

		rows[16].focus();
		await userEvent.keyboard('{Enter}');
		expect(onSelect).toHaveBeenLastCalledWith('1f6c98');
		expect(onSelect).toHaveBeenCalledTimes(2);
		await userEvent.keyboard(' ');
		expect(onSelect).toHaveBeenCalledTimes(3);
		expect(onExit).not.toHaveBeenCalled();
	});

	it('prevents default, stops propagation, activates once and ignores repeats on row keydown', async () => {
		const onSelect = vi.fn();
		const onExit = vi.fn();
		const screen = await render(ShadesViewHarness, { hex: '2274a5', onSelect, onExit });
		const rows = rowsOf(screen.container);
		const row = rows[14];
		const seen: KeyboardEvent[] = [];
		const listener = (event: KeyboardEvent) => seen.push(event);
		window.addEventListener('keydown', listener);
		try {
			row.focus();
			const enter = new KeyboardEvent('keydown', {
				key: 'Enter',
				code: 'Enter',
				bubbles: true,
				cancelable: true
			});
			row.dispatchEvent(enter);
			expect(enter.defaultPrevented).toBe(true);
			expect(seen).toHaveLength(0);
			expect(onSelect).toHaveBeenCalledTimes(1);
			expect(onSelect).toHaveBeenLastCalledWith('2684ba');

			const space = new KeyboardEvent('keydown', {
				key: ' ',
				code: 'Space',
				bubbles: true,
				cancelable: true
			});
			row.dispatchEvent(space);
			expect(space.defaultPrevented).toBe(true);
			expect(seen).toHaveLength(0);
			expect(onSelect).toHaveBeenCalledTimes(2);

			const repeat = new KeyboardEvent('keydown', {
				key: 'Enter',
				code: 'Enter',
				repeat: true,
				bubbles: true,
				cancelable: true
			});
			row.dispatchEvent(repeat);
			expect(repeat.defaultPrevented).toBe(true);
			expect(onSelect).toHaveBeenCalledTimes(2);

			const base = rows[BASE_INDEX];
			base.focus();
			const baseSpace = new KeyboardEvent('keydown', {
				key: ' ',
				code: 'Space',
				bubbles: true,
				cancelable: true
			});
			base.dispatchEvent(baseSpace);
			expect(baseSpace.defaultPrevented).toBe(true);
			expect(seen).toHaveLength(0);
			expect(onExit).toHaveBeenCalledTimes(1);
			expect(onSelect).toHaveBeenCalledTimes(2);

			for (const key of ['2', 'l', 'u', 'Escape']) {
				const passthrough = new KeyboardEvent('keydown', {
					key,
					code: key === 'Escape' ? 'Escape' : key === ' ' ? 'Space' : `Key${key.toUpperCase()}`,
					bubbles: true,
					cancelable: true
				});
				row.dispatchEvent(passthrough);
				expect(passthrough.defaultPrevented).toBe(false);
			}
			expect(seen.map((event) => event.key)).toEqual(['2', 'l', 'u', 'Escape']);
			expect(onSelect).toHaveBeenCalledTimes(2);
			expect(onExit).toHaveBeenCalledTimes(1);
		} finally {
			window.removeEventListener('keydown', listener);
		}
	});

	it('activates a focused row once with real Enter/Space keyboard input', async () => {
		const onSelect = vi.fn();
		const screen = await render(ShadesViewHarness, { hex: '2274a5', onSelect });
		const row = rowsOf(screen.container)[14];
		row.focus();
		await userEvent.keyboard('{Enter}');
		expect(onSelect).toHaveBeenCalledTimes(1);
		row.focus();
		await userEvent.keyboard(' ');
		expect(onSelect).toHaveBeenCalledTimes(2);
	});

	it('clips cleanly at narrow swatch widths without page overflow', async () => {
		const screen = await render(ShadesViewHarness, {
			hex: '2274a5',
			width: '78px',
			height: '500px'
		});
		const root = screen.container.querySelector<HTMLElement>('[data-shades-view]')!;
		expect(Math.round(root.getBoundingClientRect().width)).toBe(78);
		const row = rowsOf(root)[BASE_INDEX];
		expect(getComputedStyle(row).overflow).toBe('hidden');
		expect(getComputedStyle(row).minWidth).toBe('0px');
		const label = row.querySelector<HTMLElement>('.material-color-shade-label')!;
		expect(getComputedStyle(label).overflow).toBe('hidden');
		expect(getComputedStyle(label).textOverflow).toBe('ellipsis');
		expect(getComputedStyle(label).whiteSpace).toBe('nowrap');
		expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(window.innerWidth);
	});
});
