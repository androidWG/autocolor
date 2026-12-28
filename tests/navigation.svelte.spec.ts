import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import NavigationHarness from './helpers/NavigationHarness.svelte';
import '../src/routes/layout.css';

async function withViewport(width: number, height: number, run: () => Promise<void>) {
	const { innerWidth, innerHeight } = window;
	await page.viewport(width, height);
	try {
		await run();
	} finally {
		await page.viewport(innerWidth, innerHeight);
	}
}

function headerFrom(container: HTMLElement): HTMLElement {
	return container.querySelector<HTMLElement>('header')!;
}

function buttonLabels(header: HTMLElement): string[] {
	return Array.from(header.querySelectorAll('button')).map(
		(button) => button.getAttribute('aria-label') ?? ''
	);
}

describe('Navigation', () => {
	it('shows the mode label in interface style with no logo or method dropdown in contrast mode', async () => {
		const screen = await render(NavigationHarness, { mode: 'contrast' });
		const label = screen.getByText('Contrast Check');
		await expect.element(label).toBeVisible();
		const style = getComputedStyle(label.element());
		expect(style.fontFamily.toLowerCase()).toContain('dm sans');
		expect(style.fontSize).toBe('14px');
		expect(style.fontWeight).toBe('400');
		const header = headerFrom(screen.container);
		expect(header.querySelector('h1')).toBeNull();
		expect(header.querySelectorAll('[aria-haspopup="menu"]')).toHaveLength(0);
		expect(buttonLabels(header)).toEqual(['Cancel', 'Undo', 'Redo', 'Settings']);
		await screen.unmount();
	});

	it('shows bare colorblind option names', async () => {
		const screen = await render(NavigationHarness, {
			mode: 'colorblind',
			onColorblindTypeChange: vi.fn()
		});
		const trigger = screen.container.querySelector('header [aria-haspopup="menu"]') as HTMLElement;
		trigger.click();
		const menu = page.getByRole('menu');
		await expect.element(menu).toBeVisible();
		for (const name of ['Protanopia', 'Deuteranopia', 'Tritanopia', 'Achromatopsia']) {
			await expect.element(page.getByRole('menuitemradio', { name, exact: true })).toBeVisible();
		}
		expect(menu.element().textContent).not.toContain('Color blindness type');
		await screen.unmount();
	});

	it('renders the default header actions in order with a centered method dropdown and 8px section gaps', async () => {
		await withViewport(1448, 400, async () => {
			const onColorblind = vi.fn();
			const onTweak = vi.fn();
			const onUndo = vi.fn();
			const onRedo = vi.fn();
			const onSettings = vi.fn();
			const screen = await render(NavigationHarness, {
				mode: 'default',
				canUndo: true,
				canRedo: true,
				onColorblind,
				onTweak,
				onUndo,
				onRedo,
				onSettings
			});
			const header = headerFrom(screen.container);
			const headerBox = header.getBoundingClientRect();
			expect(headerBox.width).toBeCloseTo(1448, 0);
			expect(headerBox.height).toBe(62);
			expect(getComputedStyle(header).paddingLeft).toBe('42px');
			expect(getComputedStyle(header).paddingRight).toBe('42px');

			const logo = header.querySelector('h1')!;
			expect(logo).not.toBeNull();
			expect(logo.textContent?.replace(/\s+/g, '')).toBe('autocolor');
			expect(logo.getBoundingClientRect().left).toBeCloseTo(42, 0);

			const trigger = header.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')!;
			expect(trigger.getAttribute('aria-label')).toBe('Generate method Automatic');
			const triggerBox = trigger.getBoundingClientRect();
			expect(triggerBox.width).toBeCloseTo(180, 0);
			expect(triggerBox.left + triggerBox.width / 2).toBeCloseTo(headerBox.width / 2, 0);

			expect(buttonLabels(header)).toEqual([
				'Generate method Automatic',
				'Color blindness',
				'Tweak palette',
				'Undo',
				'Redo',
				'Settings'
			]);
			const rightButtons = ['Color blindness', 'Tweak palette', 'Undo', 'Redo', 'Settings'].map(
				(name) => header.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!
			);
			const boxes = rightButtons.map((button) => button.getBoundingClientRect());
			for (const [index, box] of boxes.entries()) {
				expect(box.width, `button ${index}`).toBeCloseTo(46, 0);
				expect(box.height, `button ${index}`).toBeCloseTo(46, 0);
				expect(box.top).toBeCloseTo(8, 0);
			}
			expect(boxes[1].left - boxes[0].right).toBeCloseTo(8, 1);
			expect(boxes[2].left - boxes[1].right).toBeCloseTo(16, 1);
			expect(boxes[3].left - boxes[2].right).toBeCloseTo(8, 1);
			expect(boxes[4].left - boxes[3].right).toBeCloseTo(8, 1);
			expect(boxes[4].right).toBeCloseTo(1448 - 42, 0);

			const separator = header.querySelector<HTMLElement>('span[aria-hidden="true"]')!;
			expect(separator).not.toBeNull();
			const separatorBox = separator.getBoundingClientRect();
			expect(separatorBox.height).toBe(24);
			expect(separatorBox.width).toBeCloseTo(1, 1);
			expect(separatorBox.left).toBeGreaterThan(boxes[1].right);
			expect(separatorBox.right).toBeLessThan(boxes[2].left);
			expect(header.querySelectorAll('[title]')).toHaveLength(0);

			rightButtons[0].click();
			rightButtons[1].click();
			rightButtons[2].click();
			rightButtons[3].click();
			rightButtons[4].click();
			expect(onColorblind).toHaveBeenCalledOnce();
			expect(onTweak).toHaveBeenCalledOnce();
			expect(onUndo).toHaveBeenCalledOnce();
			expect(onRedo).toHaveBeenCalledOnce();
			expect(onSettings).toHaveBeenCalledOnce();
			await screen.unmount();
		});
	});

	it('places Cancel on the left in every mode and keeps Confirm only in Tweak', async () => {
		const cases = [
			{ mode: 'contrast', expected: ['Cancel', 'Undo', 'Redo', 'Settings'] },
			{
				mode: 'colorblind',
				expected: ['Cancel', 'Color blindness type Protanopia', 'Undo', 'Redo', 'Settings']
			},
			{ mode: 'tweak', expected: ['Cancel', 'Confirm', 'Undo', 'Redo', 'Settings'] }
		] as const;
		for (const { mode, expected } of cases) {
			const onCancel = vi.fn();
			const onTweakConfirm = vi.fn();
			const onUndo = vi.fn();
			const onRedo = vi.fn();
			const onSettings = vi.fn();
			const screen = await render(NavigationHarness, {
				mode,
				canUndo: true,
				canRedo: true,
				onCancel,
				onTweakConfirm,
				onUndo,
				onRedo,
				onSettings
			});
			const header = headerFrom(screen.container);
			expect(header.querySelector('h1'), mode).toBeNull();
			expect(buttonLabels(header), mode).toEqual([...expected]);
			expect(header.querySelectorAll('[title]'), mode).toHaveLength(0);

			const cancel = header.querySelector<HTMLButtonElement>('button[aria-label="Cancel"]')!;
			const undo = header.querySelector<HTMLButtonElement>('button[aria-label="Undo"]')!;
			const confirm = header.querySelector<HTMLButtonElement>('button[aria-label="Confirm"]');
			const headerWidth = header.getBoundingClientRect().width;
			expect(cancel.getBoundingClientRect().left, mode).toBeLessThan(headerWidth / 2);
			expect(undo.getBoundingClientRect().left, mode).toBeGreaterThan(headerWidth / 2);
			if (mode === 'tweak') {
				expect(confirm).not.toBeNull();
				expect(confirm!.getBoundingClientRect().left, mode).toBeGreaterThan(
					cancel.getBoundingClientRect().right
				);
				expect(confirm!.getBoundingClientRect().right, mode).toBeLessThan(
					undo.getBoundingClientRect().left
				);
				confirm!.click();
				expect(onTweakConfirm).toHaveBeenCalledOnce();
			} else {
				expect(confirm).toBeNull();
			}

			cancel.click();
			undo.click();
			const redo = header.querySelector<HTMLButtonElement>('button[aria-label="Redo"]')!;
			redo.click();
			header.querySelector<HTMLButtonElement>('button[aria-label="Settings"]')!.click();
			expect(onCancel).toHaveBeenCalledOnce();
			expect(onUndo).toHaveBeenCalledOnce();
			expect(onRedo).toHaveBeenCalledOnce();
			expect(onSettings).toHaveBeenCalledOnce();
			await screen.unmount();
		}
	});

	it('disables Undo and Redo from stack availability with 40% resting opacity and no hover feedback', async () => {
		const onUndo = vi.fn();
		const onRedo = vi.fn();
		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
		const screen = await render(NavigationHarness, {
			mode: 'default',
			canUndo: false,
			canRedo: false,
			onUndo,
			onRedo
		});
		const header = headerFrom(screen.container);
		for (const label of ['Undo', 'Redo']) {
			const button = header.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
			expect(button.disabled, label).toBe(true);
			expect(button.getAttribute('aria-label'), label).toBe(label);
			expect(button.getAttribute('title'), label).toBeNull();
			const rest = getComputedStyle(button);
			expect(rest.opacity, label).toBe('0.4');
			expect(rest.backgroundColor, label).toBe('rgba(0, 0, 0, 0)');
			expect(rest.cursor, label).toBe('not-allowed');
			await page.elementLocator(button).hover();
			expect(getComputedStyle(button).backgroundColor, label).toBe('rgba(0, 0, 0, 0)');
			expect(getComputedStyle(button).boxShadow, label).toBe('none');
			button.click();
		}
		expect(onUndo).not.toHaveBeenCalled();
		expect(onRedo).not.toHaveBeenCalled();
		await screen.unmount();
		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });
	});

	it('caps the Tweak Palette Adjustment at 900px and lets it shrink at narrower widths', async () => {
		await withViewport(1448, 400, async () => {
			const screen = await render(NavigationHarness, { mode: 'tweak' });
			const adjustment = screen
				.getByRole('group', { name: 'Palette adjustment' })
				.element() as HTMLElement;
			expect(getComputedStyle(adjustment).maxWidth).toBe('900px');
			expect(adjustment.getBoundingClientRect().width).toBeCloseTo(900, 0);
			await screen.unmount();
		});
		await withViewport(1200, 400, async () => {
			const screen = await render(NavigationHarness, { mode: 'tweak' });
			const header = headerFrom(screen.container);
			const adjustment = screen
				.getByRole('group', { name: 'Palette adjustment' })
				.element() as HTMLElement;
			const adjustmentBox = adjustment.getBoundingClientRect();
			expect(adjustmentBox.width).toBeLessThan(900);
			expect(adjustmentBox.width).toBeGreaterThan(600);
			const headerBox = header.getBoundingClientRect();
			expect(adjustmentBox.left).toBeGreaterThanOrEqual(headerBox.left + 42);
			expect(adjustmentBox.right).toBeLessThanOrEqual(headerBox.right - 42);
			await screen.unmount();
		});
	});

	it('lets the tweak palette sliders fill the available width', async () => {
		const { innerWidth, innerHeight } = window;
		await page.viewport(1200, 400);
		try {
			const screen = await render(NavigationHarness, { mode: 'tweak' });
			const header = screen.container.querySelector<HTMLElement>('header')!;
			const adjustment = screen.getByRole('group', { name: 'Palette adjustment' }).element();
			expect(adjustment.getBoundingClientRect().width).toBeGreaterThan(600);
			expect(header.querySelectorAll('[role="slider"]')).toHaveLength(4);
			const sliders = Array.from(header.querySelectorAll<HTMLElement>('[data-fluid="true"]'));
			expect(sliders).toHaveLength(4);
			for (const slider of sliders) {
				expect(slider.getBoundingClientRect().width).toBeGreaterThan(100);
			}
			expect(header.querySelectorAll('input[inputmode="numeric"]')).toHaveLength(4);
			const hue = screen.getByRole('textbox', { name: 'Edit Hue' });
			await hue.fill('-200');
			await userEvent.keyboard('{Enter}');
			await expect.element(hue).toHaveValue('-180');
			await screen.unmount();
		} finally {
			await page.viewport(innerWidth, innerHeight);
		}
	});
});
