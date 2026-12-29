import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import { readStored, seed } from './helpers/state';
import {
	nextFrame,
	rollingReady,
	rollingStateOf,
	settleAnimations,
	settleRolling
} from './helpers/motion';

const SEED_COLOURS = ['1d2b2a', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700'];
const LOCK_FIRST = [false, true, true, true, true];
const SEQUENCE_CAP_MS = 450;

interface RollingTransition {
	state: string;
	at: number;
}

async function seedPage(page: Page, overrides: Record<string, unknown> = {}) {
	await seed(page, { colours: SEED_COLOURS, ...overrides });
	await page.goto('/');
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(
		((overrides.colours as string[] | undefined) ?? SEED_COLOURS).length
	);
	await rollingReady(page);
}

async function observeRolling(root: Locator): Promise<void> {
	await root.evaluate((element) => {
		const record: RollingTransition[] = [];
		(window as unknown as { __rollingTransitions?: RollingTransition[] }).__rollingTransitions =
			record;
		const observer = new MutationObserver(() => {
			if (!element.hasAttribute('data-rolling-state')) return;
			const state = (element as HTMLElement).dataset.rollingState;
			if (state) record.push({ state, at: performance.now() });
		});
		observer.observe(element, {
			attributes: true,
			attributeFilter: ['data-rolling-state']
		});
	});
}

async function transitions(page: Page): Promise<RollingTransition[]> {
	return page.evaluate(
		() =>
			(window as unknown as { __rollingTransitions?: RollingTransition[] }).__rollingTransitions ??
			[]
	);
}

async function transitionStates(page: Page): Promise<string[]> {
	return (await transitions(page)).map((entry) => entry.state);
}

async function clearTransitions(page: Page): Promise<void> {
	await page.evaluate(() => {
		(
			window as unknown as { __rollingTransitions?: RollingTransition[] }
		).__rollingTransitions?.splice(0);
	});
}

async function openPicker(page: Page, card: Locator): Promise<Locator> {
	await card.hover({ position: { x: 20, y: 220 } });
	await card.locator('button[aria-label="Edit"]').click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await settleAnimations(card);
	await rollingReady(page);
	return frame;
}

test('swatch generation rolls the hex code and settles on the stored colour', async ({ page }) => {
	await seedPage(page, { locked: LOCK_FIRST });
	const card = page.locator('#palette [role="listitem"]').first();
	const code = card.locator('.material-color-code');
	const root = card.locator('.material-color-code .rolling-number');
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	await expect(root).toHaveAttribute('data-rolling-mode', 'scramble');
	const before = (await readStored(page)).colours[0];
	await observeRolling(root);

	await page.keyboard.press('Space');
	await expect.poll(async () => (await readStored(page)).colours[0]).not.toBe(before);
	const after = (await readStored(page)).colours[0];
	await expect(code).toHaveText(after.toUpperCase());
	await expect.poll(() => transitionStates(page)).toEqual(['moving', 'resting']);
	const recorded = await transitions(page);
	expect(recorded[1].at - recorded[0].at).toBeLessThanOrEqual(SEQUENCE_CAP_MS);

	await settleRolling(card);
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	await expect(root.locator('canvas')).toBeHidden();
	await expect(root.locator('.rolling-number-text')).toHaveCSS('opacity', '1');
	await expect(code).toHaveText(after.toUpperCase());
	await expect.poll(async () => (await readStored(page)).colours[0]).toBe(after);
});

test('picker pad drag rolls the unfocused hex readout live and settles on the stored colour', async ({
	page
}) => {
	await seedPage(page);
	const card = page.locator('#palette [role="listitem"]').first();
	await openPicker(page, card);
	const picker = card.locator('.material-picker-card');
	const root = picker.locator('.rolling-number');
	const input = page.getByLabel('Hex value');
	const pad = picker.locator('.material-picker-pad');
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	const box = await pad.boundingBox();
	if (!box) throw new Error('missing picker pad box');
	await observeRolling(root);
	const start = (await readStored(page)).colours[0];

	await page.mouse.move(box.x + box.width * 0.2, box.y + box.height * 0.3);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * 0.55, box.y + box.height * 0.4, { steps: 4 });
	await expect.poll(async () => (await readStored(page)).colours[0]).not.toBe(start);
	await expect.poll(() => rollingStateOf(root)).toBe('moving');
	await expect
		.poll(() => input.evaluate((element) => getComputedStyle(element).color))
		.toBe('rgba(0, 0, 0, 0)');
	expect(
		await root.evaluate(
			(element) => getComputedStyle(element.closest('span[aria-hidden="true"]')!).visibility
		)
	).toBe('visible');
	await page.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.25, { steps: 4 });
	await page.mouse.up();

	await expect
		.poll(async () => {
			const stored = (await readStored(page)).colours[0];
			return (await input.inputValue()) === stored.toUpperCase();
		})
		.toBe(true);
	const final = (await readStored(page)).colours[0];
	await expect(input).toHaveValue(final.toUpperCase());
	await expect.poll(async () => (await transitionStates(page))[0]).toBe('moving');
	await settleRolling(card);
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	const states = await transitionStates(page);
	expect(states[0]).toBe('moving');
	expect(states.at(-1)).toBe('resting');
	await expect(input).toHaveValue(final.toUpperCase());
	await expect(input).toHaveCSS('color', 'rgb(245, 245, 245)');
	expect(
		await root.evaluate(
			(element) => getComputedStyle(element.closest('span[aria-hidden="true"]')!).visibility
		)
	).toBe('hidden');
});

test('focused hex input stays plain without rolling, and blur then an external change rolls', async ({
	page
}) => {
	await seedPage(page);
	const card = page.locator('#palette [role="listitem"]').first();
	await openPicker(page, card);
	const picker = card.locator('.material-picker-card');
	const root = picker.locator('.rolling-number');
	const input = page.getByLabel('Hex value');
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	await observeRolling(root);

	await input.click();
	await expect(input).toBeFocused();
	await input.fill('12');
	await expect(input).toHaveAttribute('aria-invalid', 'true');
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	expect(await transitionStates(page)).toEqual([]);
	await expect(input).toHaveCSS('color', 'rgb(245, 245, 245)');

	await input.press('Tab');
	await expect(input).not.toBeFocused();
	await expect(input).toHaveValue('1D2B2A');
	await expect(input).toHaveAttribute('aria-invalid', 'false');
	expect(await transitionStates(page)).toEqual([]);
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');

	await input.click();
	await input.fill('aabbcc');
	await expect.poll(async () => (await readStored(page)).colours[0]).toBe('aabbcc');
	await expect(input).toHaveValue('aabbcc');
	await input.press('Enter');
	await expect(input).toBeFocused();
	await input.press('Tab');
	await expect(input).not.toBeFocused();
	await expect(input).toHaveValue('AABBCC');
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	expect(await transitionStates(page)).toEqual([]);
	await expect(input).toHaveCSS('color', 'rgb(245, 245, 245)');

	const pad = picker.locator('.material-picker-pad');
	const box = await pad.boundingBox();
	if (!box) throw new Error('missing picker pad box');
	await page.mouse.click(box.x + box.width * 0.7, box.y + box.height * 0.3);
	await expect.poll(async () => (await readStored(page)).colours[0]).not.toBe('aabbcc');
	const final = (await readStored(page)).colours[0];
	await expect(input).toHaveValue(final.toUpperCase());
	await expect.poll(() => transitionStates(page)).toEqual(['moving', 'resting']);
	await settleRolling(card);
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	await expect(input).toHaveValue(final.toUpperCase());
	await expect(input).toHaveCSS('color', 'rgb(245, 245, 245)');
	await expect(root.locator('canvas')).toBeHidden();
});

test('OS reduced motion snaps swatch changes without rolling', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedPage(page, { locked: LOCK_FIRST });
	const card = page.locator('#palette [role="listitem"]').first();
	const code = card.locator('.material-color-code');
	const root = card.locator('.material-color-code .rolling-number');
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	await observeRolling(root);
	const before = (await readStored(page)).colours[0];

	await page.keyboard.press('Space');
	await expect.poll(async () => (await readStored(page)).colours[0]).not.toBe(before);
	const after = (await readStored(page)).colours[0];
	await expect(code).toHaveText(after.toUpperCase());
	await nextFrame(page);
	expect(await transitionStates(page)).toEqual([]);
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	await expect(root.locator('canvas')).toBeHidden();
	await expect(root.locator('.rolling-number-text')).toHaveCSS('opacity', '1');
});

test('mid-roll OS reduced motion emulation snaps the roll cleanly', async ({ page }) => {
	await seedPage(page, { locked: LOCK_FIRST });
	const card = page.locator('#palette [role="listitem"]').first();
	const code = card.locator('.material-color-code');
	const root = card.locator('.material-color-code .rolling-number');
	await observeRolling(root);
	const before = (await readStored(page)).colours[0];

	await page.keyboard.press('Space');
	await expect
		.poll(async () => (await transitionStates(page)).includes('moving'), { intervals: [10] })
		.toBe(true);
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await expect.poll(async () => (await readStored(page)).colours[0]).not.toBe(before);
	const after = (await readStored(page)).colours[0];
	await expect(code).toHaveText(after.toUpperCase());
	await expect.poll(() => transitionStates(page)).toEqual(['moving', 'resting']);
	await settleRolling(card);
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	await expect(root.locator('canvas')).toBeHidden();
	await expect(root.locator('.rolling-number-text')).toHaveCSS('opacity', '1');
});

test('mid-roll manual reduce-motion snaps and resumes animating after the attribute clears', async ({
	page
}) => {
	await seedPage(page, { locked: LOCK_FIRST });
	const card = page.locator('#palette [role="listitem"]').first();
	const code = card.locator('.material-color-code');
	const root = card.locator('.material-color-code .rolling-number');
	await root.evaluate((element) => {
		const observer = new MutationObserver(() => {
			if ((element as HTMLElement).dataset.rollingState === 'moving') {
				document.documentElement.dataset.reduceMotion = 'true';
			}
		});
		observer.observe(element, { attributes: true, attributeFilter: ['data-rolling-state'] });
	});
	await observeRolling(root);
	const before = (await readStored(page)).colours[0];

	await page.keyboard.press('Space');
	await expect.poll(async () => (await readStored(page)).colours[0]).not.toBe(before);
	const after = (await readStored(page)).colours[0];
	await expect(code).toHaveText(after.toUpperCase());
	await expect.poll(() => transitionStates(page)).toEqual(['moving', 'resting']);
	await settleRolling(card);
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
	await expect(root.locator('.rolling-number-text')).toHaveCSS('opacity', '1');
	await expect(root.locator('canvas')).toBeHidden();

	await page.evaluate(() => {
		delete document.documentElement.dataset.reduceMotion;
	});
	await clearTransitions(page);
	await page.keyboard.press('Space');
	await expect.poll(async () => (await readStored(page)).colours[0]).not.toBe(after);
	const resumed = (await readStored(page)).colours[0];
	await expect(code).toHaveText(resumed.toUpperCase());
	await expect.poll(() => transitionStates(page)).toEqual(['moving', 'resting']);
	await settleRolling(card);
	await expect(root).toHaveAttribute('data-rolling-state', 'resting');
});

for (const theme of ['light', 'dark'] as const) {
	test(`settled rolling swatch and picker snapshots (${theme})`, async ({ page }) => {
		await seedPage(page, {
			theme,
			colours: SEED_COLOURS,
			history: [['336699', 'aa8844', '66bbaa', 'cc7766', 'ddcc00']]
		});
		const card = page.locator('#palette [role="listitem"]').first();
		const code = card.locator('.material-color-code');
		const chipRoot = card.locator('.material-color-code .rolling-number');
		await expect(code).toHaveText('1D2B2A');
		await observeRolling(chipRoot);

		await page.getByRole('banner').getByRole('button', { name: 'Undo' }).click();
		await expect(code).toHaveText('336699');
		await expect.poll(() => transitionStates(page)).toEqual(['moving', 'resting']);
		await settleRolling(page.locator('#palette'));
		await page.mouse.move(4, 4);
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`rolling-swatch-settled-${theme}.png`, {
			fullPage: true
		});

		const frame = await openPicker(page, card);
		await expect(frame).toBeVisible();
		const picker = card.locator('.material-picker-card');
		const pickerRoot = picker.locator('.rolling-number');
		const input = page.getByLabel('Hex value');
		const pad = picker.locator('.material-picker-pad');
		const box = await pad.boundingBox();
		if (!box) throw new Error('missing picker pad box');
		await observeRolling(pickerRoot);
		const beforePicker = (await readStored(page)).colours[0];
		await page.mouse.click(box.x + box.width * 0.75, box.y + box.height * 0.25);
		await expect.poll(async () => (await readStored(page)).colours[0]).not.toBe(beforePicker);
		const finalColour = (await readStored(page)).colours[0];
		await expect(input).toHaveValue(finalColour.toUpperCase());
		await expect.poll(() => transitionStates(page)).toEqual(['moving', 'resting']);
		await settleRolling(card);
		await expect(pickerRoot).toHaveAttribute('data-rolling-state', 'resting');
		await expect(pickerRoot.locator('canvas')).toBeHidden();
		await expect(input).toHaveCSS('color', 'rgb(245, 245, 245)');
		await page.evaluate(() => document.fonts.ready);
		await expect(page).toHaveScreenshot(`rolling-picker-settled-${theme}.png`, {
			fullPage: true
		});
	});
}
