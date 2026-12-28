import { describe, expect, it } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import PaletteHarness from './helpers/PaletteHarness.svelte';
import {
	actionsOf,
	cards,
	contrastBadgeOf,
	contrastButtonOf,
	contrastHintOf,
	controlsOf,
	dragStart
} from './helpers/swatch';
import '../src/routes/layout.css';

describe('contrast selection flow', () => {
	it('selects by keyboard, ignores invalid/same picks, cancels with Escape, and disables non-compared swatches', async () => {
		const colours = ['e7eb90', '632b30', '8fd0c0'];
		const locked = [true, false, true];
		const screen = await render(PaletteHarness, { colours, locked });
		const all = () => cards(screen.container);
		expect(all()).toHaveLength(3);

		await userEvent.keyboard('{Shift>}C{/Shift}');
		expect(all().every((card) => card.dataset.view === 'default')).toBe(true);
		await userEvent.keyboard('b');
		await userEvent.keyboard('9');
		await userEvent.keyboard('0');
		expect(all().every((card) => card.dataset.view === 'default')).toBe(true);

		await userEvent.keyboard('1');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		expect(all()[1].dataset.view).toBe('default');
		expect(all()[2].dataset.view).toBe('default');
		expect(all()[0].dataset.locked).toBe('true');
		expect(all()[0].style.backgroundColor).toBe('rgb(231, 235, 144)');
		expect(controlsOf(all()[0]).dataset.controlsState).toBe('hidden');

		await userEvent.keyboard('1');
		await userEvent.keyboard(' ');
		await userEvent.keyboard('l');
		await userEvent.keyboard('u');
		expect(all()[0].dataset.view).toBe('contrast-drag-out');
		expect(all()[0].dataset.locked).toBe('true');
		expect(all()[1].dataset.locked).toBe('false');
		expect(all()[2].dataset.locked).toBe('true');

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => all()[0].dataset.view).toBe('default');
		expect(all()[0].querySelector('.material-contrast-pill')).toBeNull();
		expect(all().every((card) => card.dataset.view === 'default')).toBe(true);

		await userEvent.keyboard('{Shift>}C{/Shift}');
		await userEvent.keyboard('1');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		await userEvent.keyboard('1');
		expect(all()[0].dataset.view).toBe('contrast-drag-out');
		await userEvent.keyboard('3');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast');
		expect(all()[1].dataset.view).toBe('disabled');
		expect(all()[1].getAttribute('aria-disabled')).toBe('true');
		expect(all()[1].querySelectorAll('button, [role="button"], [tabindex]')).toHaveLength(0);
		expect(all()[2].dataset.view).toBe('contrast');
		expect(all()[0].dataset.locked).toBe('true');
		expect(all()[2].dataset.locked).toBe('true');
		expect(all()[0].style.backgroundColor).toBe('rgb(231, 235, 144)');
		expect(all()[1].style.backgroundColor).toBe('rgb(99, 43, 48)');
		expect(all()[2].style.backgroundColor).toBe('rgb(143, 208, 192)');
		expect(
			all()[0].querySelector('[role="group"][aria-label="Contrast check results"]')
		).not.toBeNull();
		expect(
			all()[2].querySelector('[role="group"][aria-label="Contrast check results"]')
		).not.toBeNull();
		expect(all()[0].querySelectorAll('.material-swatch-controls')).toHaveLength(0);
	});

	it('adds a white target with W after the source and preserves colours, order and locks', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [false, true, false]
		});
		await userEvent.keyboard('{Shift>}C{/Shift}');
		await userEvent.keyboard('2');
		await expect.poll(() => cards(screen.container)[1].dataset.view).toBe('contrast-drag-out');
		await userEvent.keyboard('w');
		await expect
			.poll(() => cards(screen.container).map((card) => card.dataset.view))
			.toEqual(['disabled', 'contrast', 'contrast', 'disabled']);
		const list = cards(screen.container);
		expect(list).toHaveLength(4);
		expect(list[1].style.backgroundColor).toBe('rgb(47, 111, 106)');
		expect(list[1].dataset.locked).toBe('true');
		expect(list[2].style.backgroundColor).toBe('rgb(255, 255, 255)');
		expect(list[2].dataset.locked).toBe('false');
		expect(list[3].style.backgroundColor).toBe('rgb(143, 208, 192)');
		expect(list[3].dataset.locked).toBe('false');
		expect(list[0].style.backgroundColor).toBe('rgb(29, 43, 42)');
	});

	it('adds a black target with B to the left when the source is the last swatch', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [true, false, true]
		});
		await userEvent.keyboard('{Shift>}C{/Shift}');
		await userEvent.keyboard('3');
		await expect.poll(() => cards(screen.container)[2].dataset.view).toBe('contrast-drag-out');
		await userEvent.keyboard('b');
		await expect
			.poll(() => cards(screen.container).map((card) => card.dataset.view))
			.toEqual(['disabled', 'disabled', 'contrast', 'contrast']);
		const list = cards(screen.container);
		expect(list).toHaveLength(4);
		expect(list[2].style.backgroundColor).toBe('rgb(0, 0, 0)');
		expect(list[2].dataset.locked).toBe('false');
		expect(list[3].style.backgroundColor).toBe('rgb(143, 208, 192)');
		expect(list[3].dataset.locked).toBe('true');
		expect(list[0].style.backgroundColor).toBe('rgb(29, 43, 42)');
		expect(list[1].style.backgroundColor).toBe('rgb(47, 111, 106)');
	});

	it('starts selection from Enter or Space on a focused contrast button', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
			locked: [false, false, false]
		});
		const all = () => cards(screen.container);
		await page.elementLocator(all()[0]).hover();
		const firstButton = contrastButtonOf(all()[0]);
		firstButton.focus();
		await userEvent.keyboard('{Enter}');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		expect(all()[1].dataset.view).toBe('default');
		await userEvent.keyboard('{Escape}');
		await expect.poll(() => all()[0].dataset.view).toBe('default');

		await page.elementLocator(all()[0]).hover();
		const secondButton = contrastButtonOf(all()[0]);
		secondButton.focus();
		await userEvent.keyboard(' ');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		await userEvent.keyboard('b');
		await expect
			.poll(() => all().map((card) => card.dataset.view))
			.toEqual(['contrast', 'contrast', 'disabled', 'disabled']);
		expect(all()).toHaveLength(4);
		expect(all()[1].style.backgroundColor).toBe('rgb(0, 0, 0)');
	});

	it('snaps Contrast Drag motion when reduced motion is preferred', async () => {
		const session = cdp();
		await session.send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
		});
		try {
			const screen = await render(PaletteHarness, {
				colours: ['1d2b2a', '2f6f6a', '8fd0c0'],
				locked: [false, false, false]
			});
			const all = () => cards(screen.container);
			const { transfer } = dragStart(all()[0]);
			await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
			const arrow = all()[0].querySelector<HTMLElement>('.motion-contrast-arrow-in')!;
			expect(getComputedStyle(arrow).animationName).toBe('none');
			const actions = actionsOf(all()[0]);
			expect(getComputedStyle(actions).opacity).toBe('0');
			expect(
				getComputedStyle(actions)
					.transitionDuration.split(',')
					.every((part) => part.trim() === '0s')
			).toBe(true);
			const controls = controlsOf(all()[0]);
			expect(getComputedStyle(controls).opacity).toBe('0');
			expect(
				getComputedStyle(controls)
					.transitionDuration.split(',')
					.every((part) => part.trim() === '0s')
			).toBe(true);

			all()[1].dispatchEvent(
				new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
			);
			await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-in');
			expect(
				getComputedStyle(all()[1].querySelector<HTMLElement>('.motion-contrast-arrow-in')!)
					.animationName
			).toBe('none');
		} finally {
			await session.send('Emulation.setEmulatedMedia', { features: [] });
		}
	});

	it('keeps selection active when a pill target is unavailable at the 16-swatch cap', async () => {
		const full = Array.from({ length: 16 }, (_, index) => {
			const channel = Math.round((index / 15) * 255)
				.toString(16)
				.padStart(2, '0');
			return `${channel}3366`;
		});
		const screen = await render(PaletteHarness, {
			colours: full,
			locked: full.map(() => false)
		});
		const all = () => cards(screen.container);
		const { button, transfer } = dragStart(all()[0]);
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		const badge = contrastBadgeOf(all()[0], 'white');
		expect(badge.getAttribute('aria-disabled')).toBe('true');
		badge.dispatchEvent(
			new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		badge.dispatchEvent(
			new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer })
		);
		button.dispatchEvent(new DragEvent('dragend', { bubbles: true }));
		expect(all()).toHaveLength(16);
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
	});

	it('shows numbered target hints only on eligible swatches during keyboard selection', async () => {
		const colours = [
			'0a0a0a',
			'1d2b2a',
			'2f6f6a',
			'3b8a7f',
			'4fa89b',
			'5bc0ae',
			'6fd3c0',
			'7fe0d0',
			'8fd0c0',
			'9fe8d8',
			'a0f0e0',
			'b0f8e8'
		];
		const screen = await render(PaletteHarness, {
			colours,
			locked: colours.map(() => false)
		});
		const all = () => cards(screen.container);
		const hints = () => all().map((card) => contrastHintOf(card)?.textContent?.trim() ?? null);
		const rects = () =>
			all().map((card) => {
				const rect = card.getBoundingClientRect();
				return [rect.left, rect.top, rect.width, rect.height];
			});
		const beforeRects = rects();
		expect(hints()).toEqual(Array.from({ length: 12 }, () => null));

		await userEvent.keyboard('{Shift>}C{/Shift}');
		await expect
			.poll(hints)
			.toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', null, null]);
		expect(rects()).toEqual(beforeRects);
		for (const card of all().slice(0, 10)) {
			const hint = contrastHintOf(card)!;
			expect(getComputedStyle(hint).pointerEvents).toBe('none');
			expect(getComputedStyle(hint).position).toBe('absolute');
			expect(hint.getAttribute('aria-hidden')).toBe('true');
			await expect.element(page.elementLocator(hint)).toBeVisible();
		}

		await userEvent.keyboard('2');
		await expect.poll(() => all()[1].dataset.view).toBe('contrast-drag-out');
		expect(hints()).toEqual(['1', null, '3', '4', '5', '6', '7', '8', '9', '0', null, null]);
		expect(rects()).toEqual(beforeRects);
		expect(contrastHintOf(all()[1])).toBeNull();

		await userEvent.keyboard('{Escape}');
		await expect.poll(() => all()[1].dataset.view).toBe('default');
		await expect.poll(hints).toEqual(Array.from({ length: 12 }, () => null));

		await userEvent.keyboard('{Shift>}C{/Shift}');
		await expect.poll(() => contrastHintOf(all()[0])?.textContent?.trim()).toBe('1');
		await userEvent.keyboard('1');
		await expect
			.poll(hints)
			.toEqual([null, '2', '3', '4', '5', '6', '7', '8', '9', '0', null, null]);
		await userEvent.keyboard('4');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast');
		expect(all()[3].dataset.view).toBe('contrast');
		expect(hints()).toEqual(Array.from({ length: 12 }, () => null));
	});

	it('shows copy cursor and target tooltips on pill badges in live keyboard selection', async () => {
		const screen = await render(PaletteHarness, {
			colours: ['e7eb90', '632b30', '8fd0c0'],
			locked: [true, false, true]
		});
		const all = () => cards(screen.container);
		await userEvent.keyboard('{Shift>}C{/Shift}');
		await userEvent.keyboard('1');
		await expect.poll(() => all()[0].dataset.view).toBe('contrast-drag-out');
		const black = contrastBadgeOf(all()[0], 'black');
		const white = contrastBadgeOf(all()[0], 'white');
		expect(getComputedStyle(black).cursor).toBe('copy');
		expect(getComputedStyle(white).cursor).toBe('copy');
		expect(black.getAttribute('title')).toBeNull();
		expect(white.getAttribute('title')).toBeNull();

		await page.elementLocator(black).hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Compare with pure black');
		await page.elementLocator(white).hover();
		await expect.element(tooltip).toHaveTextContent('Compare with pure white');
	});

	it('keeps contrast hints inside narrow 16-swatch cards without layout shift', async () => {
		const { innerWidth, innerHeight } = window;
		await page.viewport(820, 500);
		try {
			const colours = Array.from({ length: 16 }, (_, index) => {
				const channel = Math.round((index / 15) * 255)
					.toString(16)
					.padStart(2, '0');
				return `${channel}3366`;
			});
			const screen = await render(PaletteHarness, {
				colours,
				locked: colours.map(() => false)
			});
			const all = () => cards(screen.container);
			const hints = () => all().map((card) => contrastHintOf(card)?.textContent?.trim() ?? null);
			const rects = () =>
				all().map((card) => {
					const rect = card.getBoundingClientRect();
					return [rect.left, rect.top, rect.width, rect.height];
				});
			const beforeRects = rects();

			await userEvent.keyboard('{Shift>}C{/Shift}');
			await expect
				.poll(hints)
				.toEqual([
					'1',
					'2',
					'3',
					'4',
					'5',
					'6',
					'7',
					'8',
					'9',
					'0',
					null,
					null,
					null,
					null,
					null,
					null
				]);
			expect(rects()).toEqual(beforeRects);
			for (const card of all().slice(0, 10)) {
				const hint = contrastHintOf(card)!;
				const cardRect = card.getBoundingClientRect();
				const hintRect = hint.getBoundingClientRect();
				const codeRect = card
					.querySelector<HTMLElement>('.material-color-code')!
					.getBoundingClientRect();
				expect(hintRect.width).toBeLessThan(44);
				expect(hintRect.width).toBeCloseTo(cardRect.width, 0);
				expect(hintRect.height).toBeCloseTo(hintRect.width, 0);
				expect(hintRect.left).toBeGreaterThanOrEqual(cardRect.left - 0.5);
				expect(hintRect.right).toBeLessThanOrEqual(cardRect.right + 0.5);
				expect(hintRect.top).toBeGreaterThanOrEqual(cardRect.top - 0.5);
				expect(codeRect.top - hintRect.bottom).toBeCloseTo(12, 0);
			}
		} finally {
			await page.viewport(innerWidth, innerHeight);
		}
	});
});
