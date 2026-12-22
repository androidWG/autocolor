import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { COLOR_FORMATS } from '#lib/color';
import DropdownSmall from '#lib/components/kit/DropdownSmall.svelte';
import { SURFACE_CONTEXT_KEY } from '#lib/surface';
import '../src/routes/layout.css';

const props = {
	value: 'cmyk',
	options: COLOR_FORMATS.map((value) => ({ value, label: value.toUpperCase() })),
	triggerLabel: 'Format',
	onValueChange: vi.fn()
};

describe('DropdownSmall', () => {
	it('renders the 57×23 trigger with DM Sans 13/18 label and 14px chevron', async () => {
		await render(DropdownSmall, { ...props, value: 'hex' });
		const trigger = page.getByRole('button', { name: 'Format HEX' });
		const button = trigger.element();
		expect(button.getBoundingClientRect()).toMatchObject({ width: 57, height: 23 });
		expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
		const style = getComputedStyle(button);
		expect(style.fontFamily.toLowerCase()).toContain('dm sans');
		expect(style.fontSize).toBe('13px');
		expect(style.lineHeight).toBe('18px');
		expect(style.fontWeight).toBe('400');
		expect(style.color).toBe('rgb(245, 245, 245)');
		expect(style.borderRadius).toBe('24px');
		expect(style.padding).toBe('2px 4px 2px 8px');
		expect(style.rowGap).toBe('4px');
		expect(style.backdropFilter).toBe('none');
		expect(getComputedStyle(button, '::before').mixBlendMode).toBe('overlay');
		const chevron = button.querySelector('svg')!;
		expect(chevron.getBoundingClientRect()).toMatchObject({ width: 14, height: 14 });
		expect(getComputedStyle(chevron).color).toBe('rgb(245, 245, 245)');
	});

	it('fits the selected CMYK label and check, keeps the menu motion and selects the last format', async () => {
		const onValueChange = vi.fn();
		await render(DropdownSmall, { ...props, onValueChange });
		const trigger = page.getByRole('button', { name: 'Format CMYK' });
		const button = trigger.element();
		expect(button.clientHeight).toBe(23);
		expect(button.getBoundingClientRect().width).toBeGreaterThanOrEqual(57);
		expect(button.scrollWidth).toBeLessThanOrEqual(button.clientWidth);
		const chevron = button.querySelector('svg')!;
		await trigger.click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		expect(chevron.getAttribute('data-open')).toBe('true');
		expect(menu.element()).toHaveClass('motion-option-list');
		const rows = menu.element().querySelectorAll('[role="menuitemradio"]');
		expect(rows).toHaveLength(6);
		for (const row of rows) {
			expect(row).toHaveClass('motion-option-row');
			expect(row.getAttribute('data-size')).toBe('sm');
			expect(row.clientHeight).toBe(26);
		}
		const selected = page.getByRole('menuitemradio', { name: 'CMYK' }).element();
		expect(selected.getAttribute('aria-checked')).toBe('true');
		expect(getComputedStyle(selected.querySelector('svg')!).width).toBe('14px');
		await Promise.all(selected.getAnimations().map((animation) => animation.finished));
		const label = selected.querySelector('span')!;
		const labelStyle = getComputedStyle(label);
		expect(labelStyle.fontFamily.toLowerCase()).toContain('space grotesk');
		expect(labelStyle.fontSize).toBe('11px');
		expect(labelStyle.lineHeight).toBe('12px');
		expect(label.getBoundingClientRect().right).toBeLessThanOrEqual(
			menu.element().getBoundingClientRect().right - 4
		);
		await page.getByRole('menuitemradio', { name: 'LAB' }).click();
		expect(onValueChange).toHaveBeenCalledWith('lab');
		await expect.element(menu).not.toBeInTheDocument();
		expect(chevron.getAttribute('data-open')).toBe('false');
	});

	it('opens upward near the lower edge, dismisses on Escape and outside click', async () => {
		await render(DropdownSmall, { ...props, class: 'fixed bottom-2' });
		const trigger = page.getByRole('button', { name: 'Format CMYK' });
		const menu = page.getByRole('menu');
		await trigger.click();
		await expect.element(menu).toBeVisible();
		expect(menu.element().getBoundingClientRect().bottom).toBeLessThanOrEqual(
			trigger.element().getBoundingClientRect().top
		);
		await userEvent.keyboard('{Escape}');
		await expect.element(menu).not.toBeInTheDocument();
		await trigger.click();
		await expect.element(menu).toBeVisible();
		await userEvent.click(document.documentElement, { position: { x: 5, y: 5 } });
		await expect.element(menu).not.toBeInTheDocument();
	});

	it('disables the trigger', async () => {
		await render(DropdownSmall, { ...props, disabled: true });
		await expect.element(page.getByRole('button', { name: 'Format CMYK' })).toBeDisabled();
	});

	for (const theme of ['light', 'dark'] as const) {
		for (const tone of ['light', 'dark'] as const) {
			it(`uses ${tone} overlay ink in the ${theme} app theme, including the portal`, async () => {
				const root = document.documentElement;
				const previous = root.dataset.theme;
				root.dataset.theme = theme;
				try {
					await render(DropdownSmall, {
						props: { ...props, tone },
						context: new Map([[SURFACE_CONTEXT_KEY, { theme }]])
					});
					const trigger = page.getByRole('button', { name: 'Format CMYK' });
					const ink = tone === 'light' ? 'rgb(245, 245, 245)' : 'rgb(25, 25, 25)';
					expect(getComputedStyle(trigger.element()).color).toBe('rgb(245, 245, 245)');
					expect(trigger.element().hasAttribute('data-overlay-tone')).toBe(false);
					await trigger.click();
					const menu = page.getByRole('menu');
					await expect.element(menu).toBeVisible();
					expect(menu.element().getAttribute('data-overlay-tone')).toBe(tone);
					expect(menu.element().hasAttribute('data-theme')).toBe(false);
					expect(getComputedStyle(menu.element()).color).toBe(ink);
					expect(
						getComputedStyle(page.getByRole('menuitemradio', { name: 'HEX' }).element()).color
					).toBe(ink);
				} finally {
					if (previous === undefined) delete root.dataset.theme;
					else root.dataset.theme = previous;
				}
			});
		}
	}
});
