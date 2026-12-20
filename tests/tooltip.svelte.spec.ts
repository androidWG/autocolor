import { describe, expect, it } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import TooltipProvider from './helpers/TooltipProvider.svelte';
import '../src/routes/layout.css';

describe('GlassTooltip via IconButton', () => {
	it('shows the custom tooltip on hover and uses no native title', async () => {
		await render(TooltipProvider, { label: 'Settings' });
		const button = page.getByRole('button', { name: 'Settings' });
		await expect.element(button).toBeVisible();
		expect(button.element().getAttribute('title')).toBeNull();

		await button.hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Settings');
	});

	it('hides the tooltip when the pointer leaves', async () => {
		await render(TooltipProvider, { label: 'Settings' });
		const button = page.getByRole('button', { name: 'Settings' });
		await button.hover();
		await expect.element(page.getByRole('tooltip')).toBeVisible();
		await page.getByRole('button', { name: 'Settings' }).unhover?.();
		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		await expect.element(page.getByRole('tooltip')).not.toBeInTheDocument();
	});
});
