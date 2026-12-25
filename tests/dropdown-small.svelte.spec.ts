import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { COLOR_FORMATS } from '#lib/color/color';
import DropdownSmall from '#lib/components/kit/DropdownSmall.svelte';
import { SURFACE_CONTEXT_KEY } from '#lib/state/surface';
import {
	expectOpensUpward,
	expectSelectedOmitted,
	expectSingleSelectedFallback,
	openMenu
} from './helpers/menu';
import '../src/routes/layout.css';

const options = COLOR_FORMATS.map((value) => ({ value, label: value.toUpperCase() }));
const labels = options.map((option) => option.label);
const props = {
	value: 'cmyk',
	options,
	triggerLabel: 'Format',
	onValueChange: vi.fn()
};

describe('DropdownSmall', () => {
	it('renders the 67×23 trigger with DM Sans 13/18 label, 16px chevron and 2px 8px 2px 12px padding', async () => {
		await render(DropdownSmall, { ...props, value: 'hex' });
		const trigger = page.getByRole('button', { name: 'Format HEX' });
		const button = trigger.element();
		expect(button.getBoundingClientRect()).toMatchObject({ width: 67, height: 23 });
		expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
		const style = getComputedStyle(button);
		expect(style.fontFamily.toLowerCase()).toContain('dm sans');
		expect(style.fontSize).toBe('13px');
		expect(style.lineHeight).toBe('18px');
		expect(style.fontWeight).toBe('400');
		expect(style.color).toBe('rgb(245, 245, 245)');
		expect(style.borderRadius).toBe('24px');
		expect(style.padding).toBe('2px 8px 2px 12px');
		expect(style.rowGap).toBe('4px');
		expect(style.backdropFilter).toBe('none');
		expect(getComputedStyle(button, '::before').mixBlendMode).toBe('overlay');
		const chevron = button.querySelector('svg')!;
		expect(chevron.getBoundingClientRect()).toMatchObject({ width: 16, height: 16 });
		expect(getComputedStyle(chevron).color).toBe('rgb(245, 245, 245)');
	});

	it('changes fill on hover and while open while preserving the 67×23 light-ink trigger and 16px chevron', async () => {
		await render(DropdownSmall, { ...props, value: 'hex' });
		const trigger = page.getByRole('button', { name: 'Format HEX' });
		const button = trigger.element();
		const chevron = button.querySelector('svg')!;
		expect(getComputedStyle(button).backgroundColor).toBe('rgba(255, 255, 255, 0.15)');
		expect(button.dataset.state).toBe('closed');

		await page.elementLocator(button).hover();
		await expect.poll(() => getComputedStyle(button).backgroundColor).toBe('rgba(0, 0, 0, 0.25)');
		expect(button.getBoundingClientRect()).toMatchObject({ width: 67, height: 23 });
		expect(getComputedStyle(button).color).toBe('rgb(245, 245, 245)');
		expect(chevron.getBoundingClientRect()).toMatchObject({ width: 16, height: 16 });

		await page.elementLocator(document.body).hover({ position: { x: 500, y: 500 } });
		await expect
			.poll(() => getComputedStyle(button).backgroundColor)
			.toBe('rgba(255, 255, 255, 0.15)');
		await trigger.click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		expect(button.dataset.state).toBe('open');
		expect(chevron.getAttribute('data-open')).toBe('true');
		await expect.poll(() => getComputedStyle(button).backgroundColor).toBe('rgba(0, 0, 0, 0.25)');
		expect(button.getBoundingClientRect()).toMatchObject({ width: 67, height: 23 });
		expect(getComputedStyle(button).color).toBe('rgb(245, 245, 245)');
		expect(getComputedStyle(chevron).width).toBe('16px');
		expect(getComputedStyle(chevron).height).toBe('16px');

		await page.getByRole('menuitemradio', { name: 'LAB' }).hover();
		await expect.poll(() => getComputedStyle(button).backgroundColor).toBe('rgba(0, 0, 0, 0.25)');
		await userEvent.keyboard('{Escape}');
		await expect.element(menu).not.toBeInTheDocument();
		await expect.element(trigger).toHaveFocus();
		expect(button.dataset.state).toBe('closed');
		expect(chevron.getAttribute('data-open')).toBe('false');
		await expect
			.poll(() => getComputedStyle(button).backgroundColor)
			.toBe('rgba(255, 255, 255, 0.15)');
	});

	it('shows the app-accent focus-visible ring when reached by keyboard', async () => {
		await render(DropdownSmall, props);
		await userEvent.keyboard('{Tab}');
		const trigger = page.getByRole('button', { name: 'Format CMYK' });
		await expect.element(trigger).toHaveFocus();
		expect(trigger.element().matches(':focus-visible')).toBe(true);
		const style = getComputedStyle(trigger.element());
		expect(style.outlineStyle).toBe('solid');
		expect(style.outlineWidth).toBe('2px');
		expect(style.outlineOffset).toBe('2px');
		expect(style.outlineColor).toBe('rgb(75, 83, 243)');
	});

	it('fits the selected CMYK label, opens the md option list capped at 188px and selects the last format', async () => {
		const onValueChange = vi.fn();
		await render(DropdownSmall, { ...props, onValueChange });
		const trigger = page.getByRole('button', { name: 'Format CMYK' });
		const button = trigger.element();
		expect(button.clientHeight).toBe(23);
		expect(button.getBoundingClientRect().width).toBeGreaterThanOrEqual(67);
		expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
		const chevron = button.querySelector('svg')!;
		const menu = await openMenu(trigger);
		expect(chevron.getAttribute('data-open')).toBe('true');
		expect(menu.element()).toHaveClass('motion-option-list');
		expect(menu.element().dataset.size).toBe('md');
		expect(menu.element().dataset.overflow).toBe('true');
		await expect.poll(() => Math.round(menu.element().getBoundingClientRect().height)).toBe(188);
		const menuBox = menu.element().getBoundingClientRect();
		const triggerBox = button.getBoundingClientRect();
		expect(menuBox.width).toBeGreaterThanOrEqual(96);
		expect(
			Math.abs(menuBox.left + menuBox.width / 2 - (triggerBox.left + triggerBox.width / 2))
		).toBeLessThanOrEqual(1);
		const rows = menu.element().querySelectorAll('[role="menuitemradio"]');
		expect(rows).toHaveLength(6);
		for (const row of rows) {
			expect(row).toHaveClass('motion-option-row');
			expect(row.getAttribute('data-size')).toBe('md');
			expect(row.clientHeight).toBe(34);
		}
		const selected = page.getByRole('menuitemradio', { name: 'CMYK' }).element();
		expect(selected.getAttribute('aria-checked')).toBe('true');
		expect(getComputedStyle(selected.querySelector('svg')!).width).toBe('18px');
		await Promise.all(selected.getAnimations().map((animation) => animation.finished));
		const label = selected.querySelector('span')!;
		const labelStyle = getComputedStyle(label);
		expect(labelStyle.fontFamily.toLowerCase()).toContain('dm sans');
		expect(labelStyle.fontSize).toBe('13px');
		expect(labelStyle.lineHeight).toBe('18px');
		expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(
			menu.element().getBoundingClientRect().right - 8
		);
		await page.getByRole('menuitemradio', { name: 'LAB' }).click();
		expect(onValueChange).toHaveBeenCalledWith('lab');
		await expect.element(menu).not.toBeInTheDocument();
		expect(chevron.getAttribute('data-open')).toBe('false');
	});

	it('omits the selected option and checks when showSelected is false', async () => {
		const onValueChange = vi.fn();
		await render(DropdownSmall, { ...props, showSelected: false, onValueChange });
		const trigger = page.getByRole('button', { name: 'Format CMYK' });
		const menu = await expectSelectedOmitted(trigger, labels, 'CMYK');
		await expect.element(menu).toBeVisible();
		await page.getByRole('menuitemradio', { name: 'RGB' }).click();
		expect(onValueChange).toHaveBeenCalledWith('rgb');
	});

	it('falls back to showing the selected checked row when it is the only option', async () => {
		await render(DropdownSmall, {
			...props,
			value: 'hex',
			options: [{ value: 'hex', label: 'HEX' }],
			showSelected: false
		});
		await expectSingleSelectedFallback(page.getByRole('button', { name: 'Format HEX' }), 'HEX');
	});

	it('opens upward near the lower edge, dismisses on Escape and outside click', async () => {
		await render(DropdownSmall, { ...props, class: 'fixed bottom-2' });
		const trigger = page.getByRole('button', { name: 'Format CMYK' });
		await expectOpensUpward(trigger);
		await userEvent.keyboard('{Escape}');
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
		await openMenu(trigger);
		await userEvent.click(document.documentElement, { position: { x: 5, y: 5 } });
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
	});

	it('disables the trigger with 40% opacity, a blocked cursor and no open state', async () => {
		await render(DropdownSmall, { ...props, disabled: true });
		const trigger = page.getByRole('button', { name: 'Format CMYK' });
		await expect.element(trigger).toBeDisabled();
		const button = trigger.element();
		const style = getComputedStyle(button);
		expect(style.opacity).toBe('0.4');
		expect(style.cursor).toBe('not-allowed');
		expect(style.backgroundColor).toBe('rgba(255, 255, 255, 0.15)');
		expect(style.color).toBe('rgb(245, 245, 245)');
		expect(button.querySelector('svg')!.getAttribute('data-open')).toBe('false');

		await page.elementLocator(button).hover();
		await expect
			.poll(() => getComputedStyle(button).backgroundColor)
			.toBe('rgba(255, 255, 255, 0.15)');
		button.focus();
		expect(document.activeElement).not.toBe(button);
		await userEvent.keyboard('{Enter}');
		await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
		expect(button.dataset.state).toBe('closed');
	});

	it('keeps the trigger light-ink while the portal list follows the supplied overlay tone', async () => {
		const root = document.documentElement;
		const previous = root.dataset.theme;
		root.dataset.theme = 'dark';
		try {
			await render(DropdownSmall, {
				props: { ...props, tone: 'light' },
				context: new Map([[SURFACE_CONTEXT_KEY, { theme: 'dark' }]])
			});
			const trigger = page.getByRole('button', { name: 'Format CMYK' });
			expect(getComputedStyle(trigger.element()).color).toBe('rgb(245, 245, 245)');
			expect(trigger.element().hasAttribute('data-overlay-tone')).toBe(false);
			const menu = await openMenu(trigger);
			expect(menu.element().getAttribute('data-overlay-tone')).toBe('light');
			expect(menu.element().hasAttribute('data-theme')).toBe(false);
			expect(getComputedStyle(menu.element()).color).toBe('rgb(245, 245, 245)');
			expect(
				getComputedStyle(page.getByRole('menuitemradio', { name: 'HEX' }).element()).color
			).toBe('rgb(245, 245, 245)');
		} finally {
			if (previous === undefined) delete root.dataset.theme;
			else root.dataset.theme = previous;
		}
	});
});
