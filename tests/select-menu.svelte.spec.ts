import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import SelectMenu from '#lib/components/kit/SelectMenu.svelte';
import {
	expectOpensUpward,
	expectSelectedOmitted,
	expectSingleSelectedFallback,
	openMenu
} from './helpers/menu';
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
		const chevron = trigger.element().querySelector('.menu-chevron') as HTMLElement;
		expect(chevron.getAttribute('data-open')).toBe('false');
		const closedTransform = rotationOf(chevron);

		const menu = await openMenu(trigger);
		expect(chevron.getAttribute('data-open')).toBe('true');
		await vi.waitFor(() => {
			expect(rotationOf(chevron)).not.toBe(closedTransform);
		});

		const rows = menu.element().querySelectorAll('[role="menuitemradio"]');
		expect(rows).toHaveLength(3);
		for (const row of rows) {
			expect(row.getAttribute('data-open')).toBe('true');
			expect(row.getAttribute('data-highlighted')).toBeNull();
		}

		await userEvent.click(page.getByRole('menuitemradio', { name: 'Bravo' }));
		expect(onValueChange).toHaveBeenCalledWith('b');
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
		expect(chevron.getAttribute('data-open')).toBe('false');
	});

	it('closes with Escape, marks the chevron closed, and returns focus to the trigger', async () => {
		await render(SelectMenu, {
			value: 'a',
			options: OPTIONS,
			onValueChange: vi.fn(),
			triggerLabel: 'Method'
		});
		const trigger = page.getByRole('button', { name: /Method Alpha/ });
		await openMenu(trigger);
		const chevron = trigger.element().querySelector('.menu-chevron') as HTMLElement;
		await userEvent.keyboard('{Escape}');
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
		expect(chevron.getAttribute('data-open')).toBe('false');
		await expect.element(trigger).toHaveFocus();
	});

	it('navigates options with the keyboard, selects, and returns focus to the trigger', async () => {
		const onValueChange = vi.fn();
		await render(SelectMenu, {
			value: 'a',
			options: OPTIONS,
			onValueChange,
			triggerLabel: 'Method'
		});
		const trigger = page.getByRole('button', { name: /Method Alpha/ });
		trigger.element().focus();
		await userEvent.keyboard('{Enter}');
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		await expect.element(page.getByRole('menuitemradio', { name: 'Alpha' })).toHaveFocus();

		await userEvent.keyboard('{ArrowDown}');
		await expect.element(page.getByRole('menuitemradio', { name: 'Bravo' })).toHaveFocus();
		await userEvent.keyboard('{End}');
		await expect.element(page.getByRole('menuitemradio', { name: 'Charlie' })).toHaveFocus();
		await userEvent.keyboard('{Home}');
		await expect.element(page.getByRole('menuitemradio', { name: 'Alpha' })).toHaveFocus();
		await userEvent.keyboard('{ArrowDown}{Enter}');
		expect(onValueChange).toHaveBeenCalledWith('b');
		await expect.element(menu).not.toBeInTheDocument();
		await expect.element(trigger).toHaveFocus();
	});

	it('dismisses on an outside click', async () => {
		await render(SelectMenu, {
			value: 'a',
			options: OPTIONS,
			onValueChange: vi.fn(),
			triggerLabel: 'Method'
		});
		const trigger = page.getByRole('button', { name: /Method Alpha/ });
		await openMenu(trigger);
		await userEvent.click(document.documentElement, { position: { x: 5, y: 5 } });
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
		expect(trigger.element().querySelector('.menu-chevron')?.getAttribute('data-open')).toBe(
			'false'
		);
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
		const trigger = page.getByRole('button', { name: /Method Alpha/ });
		await expectSelectedOmitted(
			trigger,
			OPTIONS.map((option) => option.label),
			'Alpha'
		);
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
		await expectSingleSelectedFallback(page.getByRole('button', { name: /Method Alpha/ }), 'Alpha');
	});

	it('opens upward when there is not enough room below', async () => {
		const { innerWidth, innerHeight } = window;
		await page.viewport(800, 700);
		document.body.style.paddingTop = '600px';
		try {
			await render(SelectMenu, {
				value: 'a',
				options: OPTIONS,
				onValueChange: vi.fn(),
				triggerLabel: 'Method'
			});
			const trigger = page.getByRole('button', { name: /Method Alpha/ });
			await expectOpensUpward(trigger);
			await userEvent.keyboard('{Escape}');
		} finally {
			document.body.style.paddingTop = '';
			await page.viewport(innerWidth, innerHeight);
		}
	});
});
