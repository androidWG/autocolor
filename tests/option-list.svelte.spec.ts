import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import DropdownSmall from '#lib/components/kit/DropdownSmall.svelte';
import SelectMenu from '#lib/components/kit/SelectMenu.svelte';
import OptionListHarness from './helpers/OptionListHarness.svelte';
import '../src/routes/layout.css';

const props = {
	value: 'A',
	options: Array.from('ABCDEF', (value) => ({ value, label: value })),
	triggerLabel: 'Choose',
	onValueChange: vi.fn()
};

describe('OptionList', () => {
	for (const { size, rowHeight, padding, radius, maxHeight, naturalHeight } of [
		{ size: 'sm', rowHeight: 26, padding: 4, radius: 16, maxHeight: 140, naturalHeight: 88 },
		{ size: 'md', rowHeight: 34, padding: 8, radius: 26, maxHeight: 188, naturalHeight: 120 }
	] as const) {
		it(`${size}: caps at five rows and updates the edge fades on scroll and keyboard focus`, async () => {
			await render(OptionListHarness, { size, maxHeight });
			await page.getByRole('button', { name: 'Choose' }).click();
			const menu = page.getByRole('menu');
			await expect.element(menu).toBeVisible();
			const list = menu.element() as HTMLElement;
			await expect.poll(() => list.offsetHeight).toBe(maxHeight);
			expect(getComputedStyle(list).padding).toBe(`${padding}px`);
			expect(getComputedStyle(list).borderRadius).toBe(`${radius}px`);
			const firstRow = page.getByRole('menuitemradio', { name: 'A' }).element();
			expect(firstRow.clientHeight).toBe(rowHeight);
			await expect.element(menu).toHaveAttribute('data-fade-top', 'false');
			await expect.element(menu).toHaveAttribute('data-fade-bottom', 'true');

			const scroller = list.querySelector<HTMLElement>('.material-option-list-scroller')!;
			scroller.scrollTop = rowHeight / 2;
			await expect.element(menu).toHaveAttribute('data-fade-top', 'true');
			await expect.element(menu).toHaveAttribute('data-fade-bottom', 'true');

			await userEvent.keyboard('{End}');
			await expect.element(page.getByRole('menuitemradio', { name: 'F' })).toHaveFocus();
			await expect.element(menu).toHaveAttribute('data-fade-bottom', 'false');
			await userEvent.keyboard('{Home}');
			await expect.element(page.getByRole('menuitemradio', { name: 'A' })).toHaveFocus();
			await expect.element(menu).toHaveAttribute('data-fade-top', 'false');
			await expect.element(menu).toHaveAttribute('data-fade-bottom', 'true');
		});

		it(`${size}: uses natural height and hides both fades when three rows fit`, async () => {
			await render(OptionListHarness, { size, maxHeight, count: 3 });
			await page.getByRole('button', { name: 'Choose' }).click();
			const menu = page.getByRole('menu');
			await expect.element(menu).toBeVisible();
			await expect.poll(() => (menu.element() as HTMLElement).offsetHeight).toBe(naturalHeight);
			await expect.element(menu).toHaveAttribute('data-fade-top', 'false');
			await expect.element(menu).toHaveAttribute('data-fade-bottom', 'false');
		});

		it(`${size}: hides both fades when rows fill the cap exactly`, async () => {
			await render(OptionListHarness, { size, maxHeight, count: 5 });
			await page.getByRole('button', { name: 'Choose' }).click();
			const menu = page.getByRole('menu');
			await expect.element(menu).toBeVisible();
			await expect.poll(() => (menu.element() as HTMLElement).offsetHeight).toBe(maxHeight);
			await expect.element(menu).toHaveAttribute('data-fade-top', 'false');
			await expect.element(menu).toHaveAttribute('data-fade-bottom', 'false');
		});
	}

	it('integrates DropdownSmall with the capped md list, edge fades and keyboard navigation', async () => {
		await render(DropdownSmall, props);
		const trigger = page.getByRole('button');
		await trigger.click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		const list = menu.element() as HTMLElement;
		await vi.waitFor(() => expect(list.offsetHeight).toBe(188));
		expect(list.dataset.overflow).toBe('true');
		const top = list.querySelector('[data-fade="top"]')!;
		const bottom = list.querySelector('[data-fade="bottom"]')!;
		for (const edge of [top, bottom]) {
			expect(getComputedStyle(edge).backgroundImage).toContain('15%');
			expect(getComputedStyle(edge).pointerEvents).toBe('none');
		}
		await vi.waitFor(() => {
			expect(list.dataset.fadeTop).toBe('false');
			expect(list.dataset.fadeBottom).toBe('true');
			expect(getComputedStyle(bottom).opacity).toBe('1');
		});
		await userEvent.keyboard('{End}');
		await expect.element(page.getByRole('menuitemradio', { name: 'F' })).toHaveFocus();
		await expect.element(menu).toHaveAttribute('data-fade-bottom', 'false');
		await expect.poll(() => getComputedStyle(bottom).opacity).toBe('0');
		await expect.poll(() => getComputedStyle(top).opacity).toBe('1');
		await userEvent.keyboard('{Home}');
		await expect.element(page.getByRole('menuitemradio', { name: 'A' })).toHaveFocus();
		await expect.element(menu).toHaveAttribute('data-fade-top', 'false');
		await expect.element(menu).toHaveAttribute('data-fade-bottom', 'true');
	});

	it('keeps the default md rows, padding and uncapped list without overflow overlays', async () => {
		await render(SelectMenu, props);
		await page.getByRole('button').click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		const list = menu.element();
		expect(list.getAttribute('data-size')).toBe('md');
		expect(list.hasAttribute('data-overflow')).toBe(false);
		expect(list.querySelector('[data-fade]')).toBeNull();
		expect(getComputedStyle(list).padding).toBe('8px');
		expect(list.querySelector('[role="menuitemradio"]')!.clientHeight).toBe(34);
		await vi.waitFor(() => expect(list.getBoundingClientRect().height).toBe(222));
	});

	for (const { tone, thumb } of [
		{ tone: 'dark', thumb: 'rgba(0, 0, 0, 0.35)' },
		{ tone: 'light', thumb: 'rgba(255, 255, 255, 0.35)' }
	] as const) {
		it(`shows the tone-specific thin scrollbar on an overflowing ${tone}-tone list without losing caps or fades`, async () => {
			await render(OptionListHarness, { size: 'md', maxHeight: 188, tone });
			await page.getByRole('button', { name: 'Choose' }).click();
			const menu = page.getByRole('menu');
			await expect.element(menu).toBeVisible();
			const list = menu.element();
			await expect.poll(() => list.getBoundingClientRect().height).toBe(188);
			const scroller = list.querySelector<HTMLElement>('.material-option-list-scroller')!;
			const style = getComputedStyle(scroller);
			expect(style.scrollbarWidth).toBe('thin');
			expect(style.scrollbarColor).toContain(thumb);
			expect(getComputedStyle(list.querySelector('[data-fade="bottom"]')!).pointerEvents).toBe(
				'none'
			);
			await expect.element(menu).toHaveAttribute('data-fade-top', 'false');
			await expect.element(menu).toHaveAttribute('data-fade-bottom', 'true');
		});
	}

	for (const { variant, fill } of [
		{ variant: 'glass', fill: 'rgba(255, 255, 255, 0.6)' },
		{ variant: 'transparent', fill: 'rgba(255, 255, 255, 0.35)' }
	] as const) {
		it(`uses the ${variant} list fill for both edge fades`, async () => {
			await render(OptionListHarness, { size: 'md', maxHeight: 188, variant });
			await page.getByRole('button', { name: 'Choose' }).click();
			const menu = page.getByRole('menu');
			await expect.element(menu).toBeVisible();
			const list = menu.element();
			expect(getComputedStyle(list).backgroundColor).toBe(fill);
			for (const edge of list.querySelectorAll<HTMLElement>('[data-fade]')) {
				expect(getComputedStyle(edge).backgroundImage).toContain(fill);
			}
		});
	}

	it('rests transparent, hovers with the shared fill, and preserves the selected check and row geometry', async () => {
		await render(OptionListHarness, { size: 'md', maxHeight: 188, count: 3 });
		await page.getByRole('button', { name: 'Choose' }).click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		await expect.element(menu).toHaveAttribute('data-settled', 'true');
		const rows = Array.from(menu.element().querySelectorAll<HTMLElement>('[role="menuitemradio"]'));
		await Promise.all(
			rows.flatMap((row) => row.getAnimations().map((animation) => animation.finished))
		);

		const rowA = page.getByRole('menuitemradio', { name: 'A' }).element();
		const rowB = page.getByRole('menuitemradio', { name: 'B' }).element();
		const check = rowA.querySelector('svg')!;
		expect(rowA.getAttribute('aria-checked')).toBe('true');
		expect(check.getAttribute('aria-hidden')).toBe('true');
		expect(check.getBoundingClientRect()).toMatchObject({ width: 18, height: 18 });
		expect(rowB.querySelector('svg')).toBeNull();
		expect(rowA.clientHeight).toBe(34);
		expect(getComputedStyle(rowB).backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(getComputedStyle(rowB).cursor).toBe('default');

		await page.elementLocator(rowB).hover();
		await expect
			.poll(() => getComputedStyle(rowB).backgroundColor)
			.toBe('rgba(255, 255, 255, 0.15)');
		expect(rowB.clientHeight).toBe(34);
		expect(rowB.querySelector('svg')).toBeNull();
		expect(rowA.getAttribute('aria-checked')).toBe('true');

		await page.elementLocator(rowA).hover();
		await expect
			.poll(() => getComputedStyle(rowA).backgroundColor)
			.toBe('rgba(255, 255, 255, 0.15)');
		expect(rowA.clientHeight).toBe(34);
		expect(rowA.querySelector('svg')).toBe(check);
		expect(check.getBoundingClientRect()).toMatchObject({ width: 18, height: 18 });
	});

	it('uses the hover fill for a keyboard-highlighted row while the selected check stays on the current value', async () => {
		await render(OptionListHarness, { size: 'md', maxHeight: 188, count: 3 });
		const trigger = page.getByRole('button', { name: 'Choose' });
		trigger.element().focus();
		await userEvent.keyboard('{Enter}');
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		await expect.element(menu).toHaveAttribute('data-settled', 'true');
		await expect.element(page.getByRole('menuitemradio', { name: 'A' })).toHaveFocus();
		const rowA = page.getByRole('menuitemradio', { name: 'A' }).element();
		const rowB = page.getByRole('menuitemradio', { name: 'B' }).element();

		expect(rowB.hasAttribute('data-highlighted')).toBe(false);
		expect(getComputedStyle(rowB).backgroundColor).toBe('rgba(0, 0, 0, 0)');
		await userEvent.keyboard('{ArrowDown}');
		await expect.element(page.getByRole('menuitemradio', { name: 'B' })).toHaveFocus();
		expect(rowB.hasAttribute('data-highlighted')).toBe(true);
		await expect
			.poll(() => getComputedStyle(rowB).backgroundColor)
			.toBe('rgba(255, 255, 255, 0.15)');
		expect(rowA.getAttribute('aria-checked')).toBe('true');
		expect(rowB.getAttribute('aria-checked')).toBe('false');
		expect(rowA.querySelector('svg')!.getBoundingClientRect()).toMatchObject({
			width: 18,
			height: 18
		});
		expect(rowB.querySelector('svg')).toBeNull();
	});

	it('blocks disabled rows with disabled styling and skips them while enabled rows still select', async () => {
		await render(OptionListHarness, {
			size: 'md',
			maxHeight: 188,
			count: 4,
			disabled: ['B']
		});
		const trigger = page.getByRole('button', { name: 'Choose' });
		trigger.element().focus();
		await userEvent.keyboard('{Enter}');
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		await expect.element(page.getByRole('menuitemradio', { name: 'A' })).toHaveFocus();
		const rowA = page.getByRole('menuitemradio', { name: 'A' }).element();
		const rowB = page.getByRole('menuitemradio', { name: 'B' }).element();
		const rowC = page.getByRole('menuitemradio', { name: 'C' }).element();

		expect(rowB.getAttribute('data-disabled')).toBe('');
		expect(rowB.getAttribute('aria-disabled')).toBe('true');
		expect(rowB.getAttribute('aria-checked')).toBe('false');
		expect(rowB.getAttribute('tabindex')).toBe('-1');
		const disabledStyle = getComputedStyle(rowB);
		expect(getComputedStyle(rowB.querySelector('span')!).opacity).toBe('0.4');
		expect(disabledStyle.cursor).toBe('not-allowed');
		expect(disabledStyle.color).toBe('rgba(25, 25, 25, 0.5)');
		expect(disabledStyle.backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(rowA.getAttribute('aria-disabled')).toBe('false');
		expect(rowC.getAttribute('aria-disabled')).toBe('false');

		await userEvent.keyboard('{ArrowDown}');
		await expect.element(page.getByRole('menuitemradio', { name: 'C' })).toHaveFocus();

		await page.elementLocator(rowB).hover();
		await expect.poll(() => getComputedStyle(rowB).backgroundColor).toBe('rgba(0, 0, 0, 0)');

		await page.elementLocator(rowB).click({ force: true });
		await expect.element(menu).toBeVisible();
		expect(rowB.getAttribute('aria-checked')).toBe('false');
		expect(rowA.getAttribute('aria-checked')).toBe('true');

		await userEvent.click(rowC);
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
		await page.getByRole('button', { name: 'Choose' }).click();
		const reopened = page.getByRole('menu');
		await expect.element(reopened).toBeVisible();
		expect(
			page.getByRole('menuitemradio', { name: 'C' }).element().getAttribute('aria-checked')
		).toBe('true');
		expect(
			page.getByRole('menuitemradio', { name: 'B' }).element().getAttribute('aria-checked')
		).toBe('false');
	});

	it('dims disabled content independently of its staggered entrance and exit fades', async () => {
		await render(OptionListHarness, {
			size: 'md',
			maxHeight: 188,
			count: 4,
			disabled: ['B'],
			initialValue: 'B'
		});
		await page.getByRole('button', { name: 'Choose' }).click();
		const row = page.getByRole('menuitemradio', { name: 'B' }).element();
		const label = row.querySelector('span')!;
		const check = row.querySelector('svg')!;
		expect(getComputedStyle(label).opacity).toBe('0.4');
		expect(getComputedStyle(check).opacity).toBe('0.4');
		expect(getComputedStyle(row).color).toBe('rgba(25, 25, 25, 0.5)');

		const sampleFade = async (name: string) => {
			await expect
				.poll(() =>
					row
						.getAnimations()
						.some((animation) => (animation as CSSAnimation).animationName === name)
				)
				.toBe(true);
			const fade = row
				.getAnimations()
				.find((animation) => (animation as CSSAnimation).animationName === name)!;
			const timing = fade.effect!.getTiming();
			const delay = timing.delay ?? 0;
			expect(delay).toBeGreaterThan(0);
			expect(timing.duration).toBe(150);
			fade.pause();
			fade.currentTime = delay + 75;
			await fade.ready;
			const opacity = Number(getComputedStyle(row).opacity);
			expect(opacity).toBeGreaterThan(0);
			expect(opacity).toBeLessThan(1);
			fade.finish();
		};

		await sampleFade('motion-fade-in');
		await userEvent.keyboard('{Escape}');
		await sampleFade('motion-fade-out');
	});

	it('keeps disabled content dimmed when reduced motion removes row animations', async () => {
		document.documentElement.dataset.reduceMotion = 'true';
		try {
			await render(OptionListHarness, {
				size: 'md',
				maxHeight: 188,
				count: 4,
				disabled: ['B'],
				initialValue: 'B'
			});
			await page.getByRole('button', { name: 'Choose' }).click();
			const row = page.getByRole('menuitemradio', { name: 'B' }).element();
			expect(getComputedStyle(row).opacity).toBe('1');
			expect(getComputedStyle(row.querySelector('span')!).opacity).toBe('0.4');
			expect(getComputedStyle(row.querySelector('svg')!).opacity).toBe('0.4');
			expect(getComputedStyle(row).animationName).toBe('none');
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}
	});
});
