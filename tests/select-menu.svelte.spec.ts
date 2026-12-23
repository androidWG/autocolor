import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SelectMenu from '#lib/components/kit/SelectMenu.svelte';
import '../src/routes/layout.css';

const OPTIONS = [
	{ value: 'a', label: 'Alpha' },
	{ value: 'b', label: 'Bravo' },
	{ value: 'c', label: 'Charlie' }
];

function rotationOf(element: HTMLElement): string {
	return getComputedStyle(element).transform;
}

describe('SelectMenu', () => {
	it('opens on click, rotates the chevron via data-open, and selects an option', async () => {
		const onValueChange = vi.fn();
		await render(SelectMenu, {
			value: 'a',
			options: OPTIONS,
			onValueChange,
			triggerLabel: 'Method'
		});

		const trigger = page.getByRole('button', { name: /Method Alpha/ });
		await expect.element(trigger).toBeVisible();
		const chevron = document.querySelector('.menu-chevron') as HTMLElement;
		expect(chevron.getAttribute('data-open')).toBe('false');
		const closedTransform = rotationOf(chevron);
		expect(getComputedStyle(chevron).transitionTimingFunction).toContain(
			'cubic-bezier(0.42, 0, 1, 1)'
		);

		await trigger.click();
		await expect.element(page.getByRole('menu')).toBeVisible();
		expect(chevron.getAttribute('data-open')).toBe('true');
		await vi.waitFor(() => {
			expect(rotationOf(chevron)).not.toBe(closedTransform);
		});
		await vi.waitFor(() => {
			expect(getComputedStyle(chevron).transitionTimingFunction).toContain(
				'cubic-bezier(0, 0, 0.58, 1)'
			);
		});

		const rows = document.querySelectorAll('[role="menuitemradio"]');
		expect(rows).toHaveLength(3);
		for (const row of rows) {
			expect(row.getAttribute('data-open')).toBe('true');
			expect(row.getAttribute('data-highlighted')).toBeNull();
		}
		expect(rows[0]?.getAttribute('style')).toContain('--option-row-open-delay: 0ms');
		expect(rows[1]?.getAttribute('style')).toContain('--option-row-open-delay: 30ms');
		expect(rows[2]?.getAttribute('style')).toContain('--option-row-open-delay: 60ms');

		await userEvent.click(page.getByRole('menuitemradio', { name: 'Bravo' }));
		expect(onValueChange).toHaveBeenCalledWith('b');
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
	});

	it('closes with Escape and marks the chevron closed', async () => {
		await render(SelectMenu, {
			value: 'a',
			options: OPTIONS,
			onValueChange: vi.fn(),
			triggerLabel: 'Method'
		});
		const trigger = page.getByRole('button', { name: /Method Alpha/ });
		await trigger.click();
		await expect.element(page.getByRole('menu')).toBeVisible();
		const chevron = document.querySelector('.menu-chevron') as HTMLElement;
		await userEvent.keyboard('{Escape}');
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
		expect(chevron.getAttribute('data-open')).toBe('false');
	});

	it('omits the selected option and checks when showSelected is false', async () => {
		const onValueChange = vi.fn();
		await render(SelectMenu, {
			value: 'a',
			options: OPTIONS,
			onValueChange,
			triggerLabel: 'Method',
			showSelected: false
		});
		await page.getByRole('button', { name: /Method Alpha/ }).click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		const rows = menu.element().querySelectorAll('[role="menuitemradio"]');
		expect(Array.from(rows, (row) => row.textContent?.trim())).toEqual(['Bravo', 'Charlie']);
		expect(menu.element().querySelector('[aria-checked="true"]')).toBeNull();
		expect(menu.element().querySelector('svg')).toBeNull();
		await userEvent.click(page.getByRole('menuitemradio', { name: 'Bravo' }));
		expect(onValueChange).toHaveBeenCalledWith('b');
	});

	it('falls back to the checked selected row when it is the only option', async () => {
		await render(SelectMenu, {
			value: 'a',
			options: [OPTIONS[0]],
			onValueChange: vi.fn(),
			triggerLabel: 'Method',
			showSelected: false
		});
		await page.getByRole('button', { name: /Method Alpha/ }).click();
		const row = page.getByRole('menuitemradio', { name: 'Alpha' });
		await expect.element(row).toBeVisible();
		expect(row.element().getAttribute('aria-checked')).toBe('true');
		expect(row.element().querySelector('svg')).not.toBeNull();
	});

	it('opens upward when there is not enough room below', async () => {
		await page.viewport(800, 700);
		document.body.style.paddingTop = '600px';
		try {
			const screen = await render(SelectMenu, {
				value: 'a',
				options: OPTIONS,
				onValueChange: vi.fn(),
				triggerLabel: 'Method'
			});
			const trigger = screen.getByRole('button', { name: /Method Alpha/ });
			await trigger.click();
			const menu = page.getByRole('menu');
			await expect.element(menu).toBeVisible();
			const triggerBox = (trigger.element() as HTMLElement).getBoundingClientRect();
			const menuBox = (
				document.querySelector('[role="menu"]') as HTMLElement
			).getBoundingClientRect();
			expect(menuBox.bottom).toBeLessThanOrEqual(triggerBox.top + 1);
			expect(menuBox.top).toBeLessThan(triggerBox.top);
			await userEvent.keyboard('{Escape}');
		} finally {
			document.body.style.paddingTop = '';
			await page.viewport(414, 896);
		}
	});
});
