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
			await vi.waitFor(() => {
				expect(list.dataset.settled).toBe('true');
				expect(getComputedStyle(list).overflowY).toBe('visible');
				expect(getComputedStyle(scroller).overflowY).toBe('auto');
				expect(scroller.dataset.overflowing).toBe('true');
			});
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
			const list = menu.element() as HTMLElement;
			const scroller = list.querySelector<HTMLElement>('.material-option-list-scroller')!;
			await vi.waitFor(() => {
				expect(list.dataset.settled).toBe('true');
				expect(getComputedStyle(list).overflowY).toBe('visible');
				expect(scroller.dataset.overflowing).toBe('false');
				expect(getComputedStyle(scroller).overflowY).toBe('visible');
			});
		});

		it(`${size}: hides both fades when rows fill the cap exactly`, async () => {
			await render(OptionListHarness, { size, maxHeight, count: 5 });
			await page.getByRole('button', { name: 'Choose' }).click();
			const menu = page.getByRole('menu');
			await expect.element(menu).toBeVisible();
			await expect.poll(() => (menu.element() as HTMLElement).offsetHeight).toBe(maxHeight);
			const list = menu.element() as HTMLElement;
			const scroller = list.querySelector<HTMLElement>('.material-option-list-scroller')!;
			await vi.waitFor(() => {
				expect(list.dataset.settled).toBe('true');
				expect(scroller.dataset.overflowing).toBe('false');
				expect(list.dataset.fadeTop).toBe('false');
				expect(list.dataset.fadeBottom).toBe('false');
				expect(getComputedStyle(scroller).overflowY).toBe('visible');
			});
		});
	}

	it('caps the border box at five 34px rows (188px) and fades only the edges with more content', async () => {
		await render(DropdownSmall, props);
		await page.getByRole('button').click();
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
		const scroller = list.querySelector<HTMLElement>('.material-option-list-scroller')!;
		await vi.waitFor(() => {
			expect(list.dataset.fadeTop).toBe('false');
			expect(list.dataset.fadeBottom).toBe('true');
			expect(getComputedStyle(bottom).opacity).toBe('1');
		});
		scroller.scrollTop = 13;
		await vi.waitFor(() => {
			expect(list.dataset.fadeTop).toBe('true');
			expect(list.dataset.fadeBottom).toBe('true');
		});
		scroller.scrollTop = scroller.scrollHeight;
		await vi.waitFor(() => {
			expect(list.dataset.fadeBottom).toBe('false');
			expect(getComputedStyle(bottom).opacity).toBe('0');
			expect(getComputedStyle(top).opacity).toBe('1');
		});
	});

	it('scrolls to the sixth item with the keyboard and returns to the first', async () => {
		await render(DropdownSmall, props);
		(page.getByRole('button').element() as HTMLElement).focus();
		await userEvent.keyboard('{Enter}');
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		await vi.waitFor(() => expect(menu.element().getBoundingClientRect().height).toBe(188));
		await userEvent.keyboard('{End}');
		await expect.element(page.getByRole('menuitemradio', { name: 'F' })).toHaveFocus();
		await expect.element(menu).toHaveAttribute('data-fade-bottom', 'false');
		await userEvent.keyboard('{Home}');
		await expect.element(page.getByRole('menuitemradio', { name: 'A' })).toHaveFocus();
		await expect.element(menu).toHaveAttribute('data-fade-top', 'false');
	});

	it('retains natural height for shorter lists', async () => {
		await render(DropdownSmall, { ...props, options: props.options.slice(0, 3) });
		await page.getByRole('button').click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		await vi.waitFor(() => {
			expect(menu.element().getBoundingClientRect().height).toBe(120);
			expect(menu.element().getAttribute('data-fade-bottom')).toBe('false');
		});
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
});
