import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import ButtonHarness from './helpers/ButtonHarness.svelte';
import '../src/routes/layout.css';

type ButtonMatrixCase = {
	variant: 'filled' | 'clear';
	tone: 'neutral' | 'danger';
	restFill: string;
	hoverFill: string;
	ink: string;
};

const LIGHT_CASES: readonly ButtonMatrixCase[] = [
	{
		variant: 'filled',
		tone: 'neutral',
		restFill: 'rgba(255, 255, 255, 0.35)',
		hoverFill: 'rgba(255, 255, 255, 0.15)',
		ink: 'rgb(25, 25, 25)'
	},
	{
		variant: 'clear',
		tone: 'neutral',
		restFill: 'rgba(0, 0, 0, 0)',
		hoverFill: 'rgba(255, 255, 255, 0.35)',
		ink: 'rgb(25, 25, 25)'
	},
	{
		variant: 'filled',
		tone: 'danger',
		restFill: 'rgba(198, 54, 47, 0.75)',
		hoverFill: 'rgb(198, 54, 47)',
		ink: 'rgb(245, 245, 245)'
	},
	{
		variant: 'clear',
		tone: 'danger',
		restFill: 'rgba(0, 0, 0, 0)',
		hoverFill: 'rgba(255, 255, 255, 0.35)',
		ink: 'rgb(198, 54, 47)'
	}
];

const CLEAR_DANGER_CONTEXTS = [
	{
		theme: 'light',
		overlayTone: undefined,
		ink: 'rgb(198, 54, 47)',
		hoverFill: 'rgba(255, 255, 255, 0.35)'
	},
	{
		theme: 'light',
		overlayTone: 'dark',
		ink: 'rgb(198, 54, 47)',
		hoverFill: 'rgba(255, 255, 255, 0.35)'
	},
	{
		theme: 'light',
		overlayTone: 'light',
		ink: 'rgb(245, 245, 245)',
		hoverFill: 'rgba(198, 54, 47, 0.75)'
	},
	{
		theme: 'dark',
		overlayTone: undefined,
		ink: 'rgb(245, 245, 245)',
		hoverFill: 'rgba(198, 54, 47, 0.75)'
	},
	{
		theme: 'dark',
		overlayTone: 'light',
		ink: 'rgb(245, 245, 245)',
		hoverFill: 'rgba(198, 54, 47, 0.75)'
	},
	{
		theme: 'dark',
		overlayTone: 'dark',
		ink: 'rgb(198, 54, 47)',
		hoverFill: 'rgba(255, 255, 255, 0.35)'
	}
] as const;

describe('Button', () => {
	it('renders filled/clear neutral/danger rest and hover states', async () => {
		for (const entry of LIGHT_CASES) {
			const screen = await render(ButtonHarness, {
				label: `${entry.variant} ${entry.tone}`,
				variant: entry.variant,
				tone: entry.tone,
				theme: 'light'
			});
			const button = screen.container.querySelector<HTMLButtonElement>('.material-button')!;
			const rest = getComputedStyle(button);
			expect(rest.backgroundColor, `${entry.variant}/${entry.tone}`).toBe(entry.restFill);
			expect(rest.color, `${entry.variant}/${entry.tone}`).toBe(entry.ink);
			expect(rest.borderRadius).toBe('24px');
			expect(rest.height).toBe('32px');
			const restShadow = rest.boxShadow;

			await page.elementLocator(button).hover();
			await expect.poll(() => getComputedStyle(button).backgroundColor).toBe(entry.hoverFill);
			await expect.poll(() => getComputedStyle(button).boxShadow).not.toBe(restShadow);
			expect(getComputedStyle(button).boxShadow).not.toBe('none');
			await screen.unmount();
			await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		}
	});

	it('skips disabled buttons and blocks their click handler', async () => {
		for (const entry of LIGHT_CASES) {
			const onclick = vi.fn();
			const screen = await render(ButtonHarness, {
				label: `${entry.variant} ${entry.tone}`,
				variant: entry.variant,
				tone: entry.tone,
				theme: 'light',
				disabled: true,
				onclick
			});
			const button = screen.container.querySelector<HTMLButtonElement>('.material-button')!;
			const style = getComputedStyle(button);
			expect(button.disabled, `${entry.variant}/${entry.tone}`).toBe(true);
			expect(style.opacity).toBe('0.4');
			expect(style.cursor).toBe('not-allowed');
			expect(style.color).toBe(entry.ink);
			expect(style.backgroundColor).toBe(entry.restFill);
			button.click();
			button.focus();
			expect(document.activeElement).not.toBe(button);
			await page.elementLocator(button).hover();
			expect(getComputedStyle(button).backgroundColor).toBe(entry.restFill);
			expect(onclick).not.toHaveBeenCalled();
			await screen.unmount();
			await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		}
	});

	it('keeps a visible app-accent focus-visible ring on every neutral/danger variant', async () => {
		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		for (const entry of LIGHT_CASES) {
			const screen = await render(ButtonHarness, {
				label: `${entry.variant} ${entry.tone}`,
				variant: entry.variant,
				tone: entry.tone,
				theme: 'light'
			});
			const button = screen.container.querySelector<HTMLButtonElement>('.material-button')!;
			await userEvent.keyboard('{Tab}');
			expect(document.activeElement).toBe(button);
			const style = getComputedStyle(button);
			expect(style.outlineStyle, `${entry.variant}/${entry.tone}`).toBe('solid');
			expect(style.outlineWidth).toBe('2px');
			expect(style.outlineOffset).toBe('2px');
			expect(style.outlineColor).toBe('rgb(75, 83, 243)');
			await screen.unmount();
		}

		const darkScreen = await render(ButtonHarness, {
			label: 'Dark accent',
			theme: 'dark'
		});
		const darkButton = darkScreen.container.querySelector<HTMLButtonElement>('.material-button')!;
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(darkButton);
		expect(getComputedStyle(darkButton).outlineColor).toBe('rgb(123, 130, 255)');
	});

	it('derives clear-danger ink and hover fill from the active light or dark surface scheme', async () => {
		for (const context of CLEAR_DANGER_CONTEXTS) {
			const screen = await render(ButtonHarness, {
				label: 'Clear danger',
				variant: 'clear',
				tone: 'danger',
				theme: context.theme,
				overlayTone: context.overlayTone
			});
			const button = screen.container.querySelector<HTMLButtonElement>('.material-button')!;
			const label = `${context.theme}/${context.overlayTone ?? 'none'}`;
			const rest = getComputedStyle(button);
			expect(rest.color, label).toBe(context.ink);
			expect(rest.backgroundColor, label).toBe('rgba(0, 0, 0, 0)');
			expect(rest.boxShadow).toBe('none');
			await page.elementLocator(button).hover();
			await expect.poll(() => getComputedStyle(button).backgroundColor).toBe(context.hoverFill);
			expect(getComputedStyle(button).color, label).toBe(context.ink);
			expect(getComputedStyle(button).boxShadow).not.toBe('none');
			await screen.unmount();
			await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		}
	});

	it('keeps disabled clear danger readable with opacity, cursor and click guard intact', async () => {
		const onclick = vi.fn();
		const screen = await render(ButtonHarness, {
			label: 'Disabled clear danger',
			variant: 'clear',
			tone: 'danger',
			theme: 'light',
			disabled: true,
			onclick
		});
		const button = screen.container.querySelector<HTMLButtonElement>('.material-button')!;
		const style = getComputedStyle(button);
		expect(button.disabled).toBe(true);
		expect(style.color).toBe('rgb(198, 54, 47)');
		expect(style.opacity).toBe('0.4');
		expect(style.cursor).toBe('not-allowed');
		button.click();
		expect(onclick).not.toHaveBeenCalled();
	});
});
