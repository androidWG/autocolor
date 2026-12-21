import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import DropdownSmall from '#lib/components/kit/DropdownSmall.svelte';
import SelectMenu from '#lib/components/kit/SelectMenu.svelte';
import '../src/routes/layout.css';

const props = {
	value: 'A',
	options: Array.from('ABCDEF', (value) => ({ value, label: value })),
	triggerLabel: 'Choose',
	onValueChange: vi.fn()
};

describe('OptionList', () => {
	it('caps the border box at five compact rows and fades only the edges with more content', async () => {
		await render(DropdownSmall, props);
		await page.getByRole('button').click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		const list = menu.element() as HTMLElement;
		await vi.waitFor(() => expect(list.offsetHeight).toBe(140));
		expect(list.dataset.overflow).toBe('true');
		const top = list.querySelector('[data-fade="top"]')!;
		const bottom = list.querySelector('[data-fade="bottom"]')!;
		for (const edge of [top, bottom]) {
			expect(getComputedStyle(edge).backgroundImage).toContain('15%');
			expect(getComputedStyle(edge).pointerEvents).toBe('none');
		}
		const scroller = list.querySelector<HTMLElement>('.overflow-y-auto')!;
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
		await vi.waitFor(() => expect(menu.element().getBoundingClientRect().height).toBe(140));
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
			expect(menu.element().getBoundingClientRect().height).toBe(88);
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
