import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import IconButtonHarness from './helpers/IconButtonHarness.svelte';
import '../src/routes/layout.css';

const SIZES = [
	{ size: 'md', box: 46, icon: 24 },
	{ size: 'sm', box: 36, icon: 18 },
	{ size: 'xs', box: 24, icon: 12 }
] as const;

const TONE_CASES = [
	{
		overlayTone: 'dark',
		ink: 'rgb(25, 25, 25)',
		glassFill: 'rgba(255, 255, 255, 0.35)',
		glassHover: 'rgba(255, 255, 255, 0.6)',
		transparentHover: 'rgba(255, 255, 255, 0.15)'
	},
	{
		overlayTone: 'light',
		ink: 'rgb(245, 245, 245)',
		glassFill: 'rgba(0, 0, 0, 0.25)',
		glassHover: 'rgba(0, 0, 0, 0.65)',
		transparentHover: 'rgba(0, 0, 0, 0.25)'
	}
] as const;

describe('IconButton', () => {
	it('renders md/sm/xs boxes with matched Lucide icon sizes', async () => {
		for (const entry of SIZES) {
			const screen = await render(IconButtonHarness, {
				label: `Settings ${entry.size}`,
				size: entry.size
			});
			const button = screen.container.querySelector<HTMLButtonElement>('.material-icon-button')!;
			const rect = button.getBoundingClientRect();
			expect(rect, entry.size).toMatchObject({ width: entry.box, height: entry.box });
			const icon = button.querySelector('svg')!;
			const iconRect = icon.getBoundingClientRect();
			expect(Math.round(iconRect.width), `${entry.size} icon width`).toBe(entry.icon);
			expect(Math.round(iconRect.height), `${entry.size} icon height`).toBe(entry.icon);
			expect(button.getAttribute('aria-label')).toBe(`Settings ${entry.size}`);
			await screen.unmount();
		}
	});

	it('renders glass and transparent variants over both overlay tones', async () => {
		for (const context of TONE_CASES) {
			for (const variant of ['glass', 'transparent'] as const) {
				const screen = await render(IconButtonHarness, {
					label: `${variant} ${context.overlayTone}`,
					variant,
					theme: 'light',
					overlayTone: context.overlayTone
				});
				const button = screen.container.querySelector<HTMLButtonElement>('.material-icon-button')!;
				const label = `${variant}/${context.overlayTone}`;
				const rest = getComputedStyle(button);
				expect(rest.color, label).toBe(context.ink);
				if (variant === 'glass') {
					expect(rest.backgroundColor, label).toBe(context.glassFill);
					expect(rest.backdropFilter, label).toBe('blur(16px)');
					expect(rest.boxShadow, label).not.toBe('none');
					await page.elementLocator(button).hover();
					await expect
						.poll(() => getComputedStyle(button).backgroundColor)
						.toBe(context.glassHover);
				} else {
					expect(rest.backgroundColor, label).toBe('rgba(0, 0, 0, 0)');
					expect(rest.backdropFilter, label).toBe('none');
					expect(rest.boxShadow, label).toBe('none');
					await page.elementLocator(button).hover();
					await expect
						.poll(() => getComputedStyle(button).backgroundColor)
						.toBe(context.transparentHover);
					expect(getComputedStyle(button).boxShadow, label).not.toBe('none');
				}
				await screen.unmount();
				await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
			}
		}
	});

	it('supports pressed state, focus-visible outline and disabled click guard', async () => {
		const pressedScreen = await render(IconButtonHarness, {
			label: 'Locked',
			pressed: true
		});
		const pressed =
			pressedScreen.container.querySelector<HTMLButtonElement>('.material-icon-button')!;
		expect(pressed.getAttribute('aria-pressed')).toBe('true');
		await pressedScreen.unmount();

		const unpressedScreen = await render(IconButtonHarness, { label: 'Unpressed' });
		const unpressed =
			unpressedScreen.container.querySelector<HTMLButtonElement>('.material-icon-button')!;
		expect(unpressed.getAttribute('aria-pressed')).toBeNull();
		await unpressedScreen.unmount();

		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		const focusScreen = await render(IconButtonHarness, { label: 'Focusable', theme: 'light' });
		const focusButton =
			focusScreen.container.querySelector<HTMLButtonElement>('.material-icon-button')!;
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(focusButton);
		const focusStyle = getComputedStyle(focusButton);
		expect(focusStyle.outlineStyle).toBe('solid');
		expect(focusStyle.outlineWidth).toBe('2px');
		expect(focusStyle.outlineOffset).toBe('2px');
		expect(focusStyle.outlineColor).toBe('rgb(75, 83, 243)');
		await focusScreen.unmount();

		const onclick = vi.fn();
		const disabledScreen = await render(IconButtonHarness, {
			label: 'Disabled',
			theme: 'light',
			disabled: true,
			onclick
		});
		const disabled =
			disabledScreen.container.querySelector<HTMLButtonElement>('.material-icon-button')!;
		const style = getComputedStyle(disabled);
		expect(disabled.disabled).toBe(true);
		expect(style.color).toBe('rgb(25, 25, 25)');
		expect(style.opacity).toBe('0.4');
		expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(style.backdropFilter).toBe('none');
		expect(style.boxShadow).toBe('none');
		expect(style.cursor).toBe('not-allowed');
		expect(getComputedStyle(disabled, '::before').backgroundImage).toBe('none');
		await page.elementLocator(disabled).hover();
		expect(getComputedStyle(disabled).color).toBe('rgb(25, 25, 25)');
		expect(getComputedStyle(disabled).backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(getComputedStyle(disabled).boxShadow).toBe('none');
		disabled.click();
		disabled.focus();
		expect(document.activeElement).not.toBe(disabled);
		expect(onclick).not.toHaveBeenCalled();
		await disabledScreen.unmount();
	});

	it('keeps the resting fill at 40% opacity for disabled glass icon buttons without hover feedback', async () => {
		const screen = await render(IconButtonHarness, {
			label: 'Disabled glass',
			variant: 'glass',
			theme: 'light',
			overlayTone: 'dark',
			disabled: true
		});
		const button = screen.container.querySelector<HTMLButtonElement>('.material-icon-button')!;
		const style = getComputedStyle(button);
		expect(style.opacity).toBe('0.4');
		expect(style.color).toBe('rgb(25, 25, 25)');
		expect(style.backgroundColor).toBe('rgba(255, 255, 255, 0.35)');
		expect(style.cursor).toBe('not-allowed');
		await page.elementLocator(button).hover();
		expect(getComputedStyle(button).backgroundColor).toBe('rgba(255, 255, 255, 0.35)');
		expect(getComputedStyle(button).boxShadow).toBe(style.boxShadow);
		await screen.unmount();
	});
});
