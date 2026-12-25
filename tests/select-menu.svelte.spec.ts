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

async function withTheme<T>(theme: 'light' | 'dark', run: () => Promise<T>): Promise<T> {
	const root = document.documentElement;
	const previous = root.dataset.theme;
	root.dataset.theme = theme;
	try {
		return await run();
	} finally {
		if (previous === undefined) delete root.dataset.theme;
		else root.dataset.theme = previous;
	}
}

const TRIGGER_STATES = [
	{
		theme: 'light',
		variant: 'glass',
		ink: 'rgb(25, 25, 25)',
		restFill: 'rgba(255, 255, 255, 0.35)',
		hoverFill: 'rgba(255, 255, 255, 0.6)',
		restStroke: 'rgba(0, 0, 0, 0.1)',
		hoverStroke: 'rgba(0, 0, 0, 0.2)',
		restShine: true,
		restBlur: 'blur(4px)',
		disabledInk: 'rgba(25, 25, 25, 0.5)',
		disabledBlur: 'blur(4px)'
	},
	{
		theme: 'light',
		variant: 'transparent',
		ink: 'rgb(25, 25, 25)',
		restFill: 'rgba(0, 0, 0, 0)',
		hoverFill: 'rgba(0, 0, 0, 0.25)',
		restStroke: 'rgba(0, 0, 0, 0)',
		hoverStroke: 'rgba(255, 255, 255, 0.1)',
		restShine: false,
		restBlur: 'blur(0px)',
		disabledInk: 'rgba(25, 25, 25, 0.5)',
		disabledBlur: 'blur(0px)'
	},
	{
		theme: 'dark',
		variant: 'glass',
		ink: 'rgb(245, 245, 245)',
		restFill: 'rgba(0, 0, 0, 0.25)',
		hoverFill: 'rgba(0, 0, 0, 0.4)',
		restStroke: 'rgba(0, 0, 0, 0.1)',
		hoverStroke: 'rgba(0, 0, 0, 0.1)',
		restShine: true,
		restBlur: 'blur(4px)',
		disabledInk: 'rgba(255, 255, 255, 0.5)',
		disabledBlur: 'blur(4px)'
	},
	{
		theme: 'dark',
		variant: 'transparent',
		ink: 'rgb(245, 245, 245)',
		restFill: 'rgba(0, 0, 0, 0)',
		hoverFill: 'rgba(0, 0, 0, 0.25)',
		restStroke: 'rgba(0, 0, 0, 0)',
		hoverStroke: 'rgba(0, 0, 0, 0.1)',
		restShine: false,
		restBlur: 'blur(0px)',
		disabledInk: 'rgba(255, 255, 255, 0.5)',
		disabledBlur: 'blur(0px)'
	}
] as const;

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

	for (const state of TRIGGER_STATES) {
		it(`uses ${state.variant} ${state.theme} trigger fills, stroke, shine and blur for rest, hover and open`, async () => {
			await withTheme(state.theme, async () => {
				await render(SelectMenu, {
					value: 'a',
					options: OPTIONS,
					onValueChange: vi.fn(),
					triggerLabel: 'Method',
					variant: state.variant
				});
				const trigger = page.getByRole('button', { name: /Method Alpha/ });
				await expect.element(trigger).toBeVisible();
				const button = trigger.element();
				const chevron = button.querySelector('.menu-chevron') as HTMLElement;
				expect(button.dataset.variant).toBe(state.variant);
				expect(button.dataset.state).toBe('closed');
				expect(getComputedStyle(button).backgroundColor).toBe(state.restFill);
				expect(getComputedStyle(button).color).toBe(state.ink);
				expect(getComputedStyle(button).backdropFilter).toBe(state.restBlur);
				const restBefore = getComputedStyle(button, '::before');
				expect(restBefore.backgroundColor).toBe(state.restStroke);
				if (state.restShine) {
					expect(restBefore.backgroundImage).toContain('conic-gradient');
				} else {
					expect(restBefore.backgroundImage).toBe('none');
				}
				expect(getComputedStyle(button, '::after').opacity).toBe('0');

				await page.elementLocator(button).hover();
				await expect.poll(() => getComputedStyle(button).backgroundColor).toBe(state.hoverFill);
				await expect
					.poll(() => getComputedStyle(button, '::before').backgroundColor)
					.toBe(state.hoverStroke);
				await expect.poll(() => getComputedStyle(button, '::after').opacity).toBe('1');

				await trigger.click();
				const menu = page.getByRole('menu');
				await expect.element(menu).toBeVisible();
				expect(button.dataset.state).toBe('open');
				expect(chevron.getAttribute('data-open')).toBe('true');
				await page.getByRole('menuitemradio', { name: 'Bravo' }).hover();
				await expect.poll(() => getComputedStyle(button).backgroundColor).toBe(state.hoverFill);
				expect(getComputedStyle(button, '::before').backgroundColor).toBe(state.hoverStroke);
				expect(getComputedStyle(button, '::after').opacity).toBe('1');

				await userEvent.keyboard('{Escape}');
				await expect.element(menu).not.toBeInTheDocument();
				expect(button.dataset.state).toBe('closed');
				expect(chevron.getAttribute('data-open')).toBe('false');
				await expect.element(trigger).toHaveFocus();
				await expect.poll(() => getComputedStyle(button).backgroundColor).toBe(state.restFill);
				expect(getComputedStyle(button, '::before').backgroundColor).toBe(state.restStroke);
				expect(getComputedStyle(button, '::after').opacity).toBe('0');
			});
		});

		it(`disables the ${state.variant} ${state.theme} trigger with no fill, shine, stroke or shadow and blocks opening`, async () => {
			await withTheme(state.theme, async () => {
				await render(SelectMenu, {
					value: 'a',
					options: OPTIONS,
					onValueChange: vi.fn(),
					triggerLabel: 'Method',
					variant: state.variant,
					disabled: true
				});
				const trigger = page.getByRole('button', { name: /Method Alpha/ });
				await expect.element(trigger).toBeDisabled();
				const button = trigger.element();
				const style = getComputedStyle(button);
				expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
				expect(style.color).toBe(state.disabledInk);
				expect(style.opacity).toBe('1');
				expect(style.cursor).toBe('not-allowed');
				expect(style.boxShadow).toBe('none');
				expect(style.backdropFilter).toBe(state.disabledBlur);
				const before = getComputedStyle(button, '::before');
				expect(before.backgroundImage).toBe('none');
				expect(before.backgroundColor).toBe('rgba(0, 0, 0, 0)');
				expect(getComputedStyle(button, '::after').opacity).toBe('0');
				expect(button.dataset.state).toBe('closed');
				expect(button.querySelector('.menu-chevron')!.getAttribute('data-open')).toBe('false');

				await page.elementLocator(button).hover();
				await expect.poll(() => getComputedStyle(button).backgroundColor).toBe('rgba(0, 0, 0, 0)');
				expect(getComputedStyle(button).color).toBe(state.disabledInk);
				button.focus();
				expect(document.activeElement).not.toBe(button);
				await userEvent.keyboard('{Enter}');
				await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
				expect(button.dataset.state).toBe('closed');
			});
		});
	}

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
