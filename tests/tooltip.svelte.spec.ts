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

	it('renders a 23px dark tooltip with 6px/10px padding and no forced minimum width', async () => {
		await render(TooltipProvider, { label: 'Low' });
		await page.getByRole('button', { name: 'Low' }).hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Low');
		const box = tooltip.element().getBoundingClientRect();
		expect(box.width).toBeLessThan(63);
		expect(box.width).toBeGreaterThan(20);
		expect(box.height).toBe(23);
		const style = getComputedStyle(tooltip.element());
		expect(style.paddingTop).toBe('6px');
		expect(style.paddingBottom).toBe('6px');
		expect(style.paddingLeft).toBe('10px');
		expect(style.paddingRight).toBe('10px');
		expect(style.minWidth).not.toBe('63px');
		expect(style.borderRadius).toBe('8px');
		expect(style.backdropFilter).toBe('blur(8px)');
		expect(style.fontSize).toBe('13px');
		expect(style.lineHeight).toBe('18px');
		expect(style.whiteSpace).toBe('nowrap');

		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();

		await render(TooltipProvider, { label: 'A considerably longer tooltip label' });
		await page.getByRole('button', { name: 'A considerably longer tooltip label' }).hover();
		const longTooltip = page.getByRole('tooltip');
		await expect.element(longTooltip).toBeVisible();
		const longBox = longTooltip.element().getBoundingClientRect();
		expect(longBox.width).toBeGreaterThan(63);
		expect(longBox.height).toBe(23);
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

	it('places the tooltip on each requested side', async () => {
		const sides = ['top', 'right', 'bottom', 'left'] as const;
		for (const side of sides) {
			const screen = await render(TooltipProvider, { label: `Tooltip ${side}`, side });
			const button = page.getByRole('button', { name: `Tooltip ${side}` });
			await button.hover();
			const tooltip = page.getByRole('tooltip');
			await expect.element(tooltip).toBeVisible();
			await expect.element(tooltip).toHaveTextContent(`Tooltip ${side}`);
			expect(tooltip.element().dataset.side).toBe(side);
			await screen.unmount();
			await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		}
	});

	it('keeps one dark tooltip material across app themes and overlay tones', async () => {
		const contexts = [
			{ theme: 'light', tone: 'dark' },
			{ theme: 'light', tone: 'light' },
			{ theme: 'dark', tone: 'dark' },
			{ theme: 'dark', tone: 'light' }
		] as const;
		const root = document.documentElement;
		let baseline: Record<string, string> | null = null;
		try {
			for (const { theme, tone } of contexts) {
				root.dataset.theme = theme;
				const screen = await render(TooltipProvider, {
					label: 'Style probe',
					theme,
					tone
				});
				const button = page.getByRole('button', { name: 'Style probe' });
				await button.hover();
				const tooltip = page.getByRole('tooltip');
				await expect.element(tooltip).toBeVisible();
				const style = getComputedStyle(tooltip.element());
				const snapshot = {
					backgroundColor: style.backgroundColor,
					color: style.color,
					backdropFilter: style.backdropFilter,
					borderRadius: style.borderRadius,
					boxShadow: style.boxShadow,
					fontFamily: style.fontFamily,
					fontSize: style.fontSize,
					lineHeight: style.lineHeight,
					pointerEvents: style.pointerEvents
				};
				expect(snapshot.pointerEvents).toBe('none');
				expect(snapshot.backgroundColor).toBe('rgba(0, 0, 0, 0.65)');
				expect(snapshot.color).toBe('rgb(245, 245, 245)');
				expect(snapshot.backdropFilter).toBe('blur(8px)');
				expect(snapshot.borderRadius).toBe('8px');
				expect(snapshot.fontSize).toBe('13px');
				expect(snapshot.lineHeight).toBe('18px');
				expect(snapshot.fontFamily.toLowerCase()).toContain('dm sans');
				expect(snapshot.boxShadow).not.toBe('none');
				if (!baseline) baseline = snapshot;
				else expect(snapshot, `${theme}/${tone}`).toEqual(baseline);
				await screen.unmount();
				await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
			}
		} finally {
			delete root.dataset.theme;
		}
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
