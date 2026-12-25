import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { TOOLTIP_DELAY_MS } from '#lib/ui/tooltip';
import TooltipGroupHarness from './helpers/TooltipGroupHarness.svelte';
import TooltipProvider from './helpers/TooltipProvider.svelte';
import '../src/routes/layout.css';

describe('GlassTooltip via IconButton', () => {
	it('shows the custom tooltip on hover and uses no native title or arrow', async () => {
		await render(TooltipProvider, { label: 'Settings' });
		const button = page.getByRole('button', { name: 'Settings' });
		await expect.element(button).toBeVisible();
		expect(button.element().getAttribute('title')).toBeNull();
		expect(document.querySelector('[title]')).toBeNull();

		await button.hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Settings');
		expect(tooltip.element().querySelector('svg')).toBeNull();
		expect(tooltip.element().getAttribute('role')).toBe('tooltip');
		expect(button.element().getAttribute('aria-describedby')).toBe(tooltip.element().id);
	});

	it('hides the tooltip when the pointer leaves and does not linger over its content', async () => {
		await render(TooltipProvider, { label: 'Settings' });
		const button = page.getByRole('button', { name: 'Settings' });
		await button.hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		expect(getComputedStyle(tooltip.element()).pointerEvents).toBe('none');
		expect(
			getComputedStyle(tooltip.element().parentElement ?? tooltip.element()).pointerEvents
		).toBe('none');
		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
	});

	it('waits the 500ms provider delay before opening on hover', async () => {
		expect(TOOLTIP_DELAY_MS).toBe(500);
		await render(TooltipProvider, { label: 'Settings', delay: TOOLTIP_DELAY_MS });
		const button = page.getByRole('button', { name: 'Settings' }).element();
		vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
		try {
			button.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
			await vi.advanceTimersByTimeAsync(TOOLTIP_DELAY_MS - 1);
			expect(document.querySelector('[role="tooltip"]')).toBeNull();
			await vi.advanceTimersByTimeAsync(1);
		} finally {
			vi.useRealTimers();
		}
		await expect.element(page.getByRole('tooltip')).toBeVisible();
		await expect.element(page.getByRole('tooltip')).toHaveTextContent('Settings');
	});

	it('opens on keyboard focus and dismisses on Escape and blur', async () => {
		await render(TooltipProvider, { label: 'Settings' });
		const button = page.getByRole('button', { name: 'Settings' });
		await userEvent.keyboard('{Tab}');
		await expect.element(button).toHaveFocus();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Settings');

		await userEvent.keyboard('{Escape}');
		await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();

		button.element().blur();
		button.element().focus();
		await expect.element(page.getByRole('tooltip')).toBeVisible();

		button.element().blur();
		await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
	});
});

describe('singleton tooltip groups', () => {
	it('swaps shared content between sibling triggers without closing and reopening', async () => {
		await render(TooltipGroupHarness);
		const first = page.getByRole('button', { name: 'First' });
		const second = page.getByRole('button', { name: 'Second' });
		await first.hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('First');
		const contentId = tooltip.element().id;

		await second.hover();
		await expect.element(page.getByRole('tooltip')).toHaveTextContent('Second');
		expect(page.getByRole('tooltip').element().id).toBe(contentId);
		expect(document.querySelectorAll('[role="tooltip"]')).toHaveLength(1);
		expect(second.element().getAttribute('aria-describedby')).toBe(contentId);
		expect(first.element().getAttribute('aria-describedby')).toBeNull();
	});

	it('switches the shared content when keyboard focus moves between triggers', async () => {
		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		await render(TooltipGroupHarness);
		await userEvent.keyboard('{Tab}');
		const first = page.getByRole('button', { name: 'First' });
		await expect.element(first).toHaveFocus();
		await expect.element(page.getByRole('tooltip')).toHaveTextContent('First');
		const contentId = page.getByRole('tooltip').element().id;

		await userEvent.keyboard('{Tab}');
		await expect.element(page.getByRole('button', { name: 'Second' })).toHaveFocus();
		await expect.element(page.getByRole('tooltip')).toHaveTextContent('Second');
		expect(page.getByRole('tooltip').element().id).toBe(contentId);

		await userEvent.keyboard('{Tab}');
		await expect.element(page.getByRole('button', { name: 'Third' })).toHaveFocus();
		await expect.element(page.getByRole('tooltip')).toHaveTextContent('Third');
		expect(document.querySelectorAll('[role="tooltip"]')).toHaveLength(1);

		await userEvent.keyboard('{Escape}');
		await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
	});
});
