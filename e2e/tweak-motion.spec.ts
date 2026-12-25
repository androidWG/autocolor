import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import { readStored, seed } from './helpers/state';
import {
	MOTION_TIMINGS,
	countAnimations,
	nextFrame,
	pauseAnimationsAt,
	resumeAnimations
} from './helpers/motion';

const BASE_COLOURS = ['2274a5', 'e7eb90', '632b30'];
const BASE_LOCKS = [true, false, false];
const TWEAK = { hue: 30, saturation: -20, brightness: 10, temperature: 40 };
const SLIDER_TRACKS = {
	Hue: 'hue',
	Saturation: 'saturation',
	Brightness: 'brightness',
	Temperature: 'temperature'
} as const;

async function seedTweak(page: Page, overrides: Record<string, unknown> = {}) {
	await seed(page, {
		colours: BASE_COLOURS,
		locked: BASE_LOCKS,
		tweakActive: true,
		...overrides
	});
	await page.goto('./');
	await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'tweak');
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(
		((overrides.colours as string[] | undefined) ?? BASE_COLOURS).length
	);
	await page.evaluate(() => document.fonts.ready);
}

function allMotionAnimationCount(page: Page): Promise<number> {
	return countAnimations(
		page.locator(
			'.motion-tweak-preview, .motion-split-fill, .motion-split-label, .material-slider-thumb, .material-icon-button, .material-button'
		)
	);
}

async function sliderBox(page: Page, label: keyof typeof SLIDER_TRACKS) {
	const box = await page.locator(`[data-track="${SLIDER_TRACKS[label]}"]`).boundingBox();
	if (!box) throw new Error(`missing ${label} slider track`);
	return { ...box, centerX: box.x + box.width / 2, centerY: box.y + box.height / 2 };
}

async function pressAndCheckScale(page: Page, button: Locator) {
	await button.hover();
	const box = await button.boundingBox();
	if (!box) throw new Error('missing button box');
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await expect
		.poll(() => button.evaluate((element) => getComputedStyle(element).scale))
		.toBe('0.94');
	await page.mouse.up();
}

test('Tweak preview animates in, updates fills with interruption-safe retargeting and snaps while dragging', async ({
	page
}) => {
	await seedTweak(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(1);
	const previewWrapper = card.locator('.motion-tweak-preview');
	const previewCode = card.locator('[data-split-part="preview"] .material-color-code');
	const bottomPath = card.locator('.motion-split-fill').nth(1);
	const previewHandle = await previewCode.elementHandle();

	const entry = await previewWrapper.evaluate((element) => {
		const style = getComputedStyle(element);
		return { animationName: style.animationName, duration: style.animationDuration };
	});
	expect(entry).toEqual(MOTION_TIMINGS.tweakPreview);
	const pathStyle = await bottomPath.evaluate((element) => {
		const style = getComputedStyle(element);
		return { property: style.transitionProperty, duration: style.transitionDuration };
	});
	expect(pathStyle).toEqual(MOTION_TIMINGS.fill);
	await expect.poll(() => allMotionAnimationCount(page)).toBe(0);

	const hue = await sliderBox(page, 'Hue');
	await page.mouse.move(hue.centerX + hue.width * 0.2, hue.centerY);
	await page.mouse.down();
	await expect(card.locator('[data-split-part="preview"] .material-color-code')).not.toHaveText(
		'E7EB90'
	);
	await nextFrame(page);
	await pauseAnimationsAt(card.locator('.motion-split-fill'), 80);
	const firstLabel = (await previewCode.textContent())?.trim() ?? '';
	const firstMidFill = await bottomPath.evaluate((element) => getComputedStyle(element).fill);
	expect(firstMidFill).not.toBe('rgb(231, 235, 144)');
	await resumeAnimations(card.locator('.motion-split-fill'));
	await expect
		.poll(() => bottomPath.evaluate((element) => getComputedStyle(element).fill))
		.toBe(
			await page.evaluate((hex) => {
				const probe = document.createElement('span');
				probe.style.color = `#${hex}`;
				document.body.append(probe);
				const color = getComputedStyle(probe).color;
				probe.remove();
				return color;
			}, firstLabel.toLowerCase())
		);

	const firstSettledFill = await bottomPath.evaluate((element) => getComputedStyle(element).fill);
	await page.mouse.move(hue.centerX + hue.width * 0.08, hue.centerY, { steps: 4 });
	await expect(card.locator('[data-split-part="preview"] .material-color-code')).not.toHaveText(
		firstLabel
	);
	await nextFrame(page);
	await pauseAnimationsAt(card.locator('.motion-split-fill'), 80);
	const secondLabel = (await previewCode.textContent())?.trim() ?? '';
	const secondMidFill = await bottomPath.evaluate((element) => getComputedStyle(element).fill);
	expect(secondMidFill).not.toBe(firstSettledFill);
	await resumeAnimations(card.locator('.motion-split-fill'));
	await expect
		.poll(() => bottomPath.evaluate((element) => getComputedStyle(element).fill))
		.toBe(
			await page.evaluate((hex) => {
				const probe = document.createElement('span');
				probe.style.color = `#${hex}`;
				document.body.append(probe);
				const color = getComputedStyle(probe).color;
				probe.remove();
				return color;
			}, secondLabel.toLowerCase())
		);
	expect(await previewHandle.evaluate((element) => element.isConnected)).toBe(true);

	// Dragging within the small centre threshold snaps Hue to zero; leaving releases it.
	await page.mouse.move(hue.centerX + 1, hue.centerY, { steps: 2 });
	await expect.poll(async () => (await readStored(page)).tweakDraft.hue).toBe(0);
	await expect(previewCode).toHaveText('E7EB90');
	await page.mouse.move(hue.centerX + hue.width * 0.18, hue.centerY, { steps: 3 });
	await expect.poll(async () => (await readStored(page)).tweakDraft.hue).toBeGreaterThan(10);
	await page.mouse.up();
	await expect.poll(() => allMotionAnimationCount(page)).toBe(0);
});

test('centre snapping preserves exact keyboard and numeric entry', async ({ page }) => {
	await seedTweak(page);
	{
		const field = page.getByRole('textbox', { name: 'Edit Hue' });
		await field.click();
		await field.fill('30');
		await page.keyboard.press('Enter');
		await page.locator('h1').click();
		await expect(field).toHaveValue('+30');

		const box = await sliderBox(page, 'Hue');
		await page.mouse.move(box.centerX + 1, box.centerY);
		await page.mouse.down();
		await expect(field).toHaveValue('0');
		await page.mouse.up();
		await expect.poll(async () => (await readStored(page)).tweakDraft).toMatchObject({ hue: 0 });
		const thumb = page.getByRole('slider', { name: 'Hue' });
		await thumb.focus();
		await page.keyboard.press('ArrowRight');
		await expect(field).toHaveValue('+1');

		await field.click();
		await field.fill('2');
		await page.keyboard.press('Enter');
		await page.locator('h1').click();
		await expect(field).toHaveValue('+2');
	}
});

test('slider thumbs and apply/cancel/discard buttons animate press feedback', async ({ page }) => {
	await seedTweak(page);
	const header = page.getByRole('banner');
	const thumb = page.getByRole('slider', { name: 'Hue' });

	await thumb.hover();
	await expect
		.poll(() => thumb.evaluate((element) => getComputedStyle(element).scale))
		.toBe('1.08');
	const thumbBox = await thumb.boundingBox();
	if (!thumbBox) throw new Error('missing thumb box');
	await page.mouse.move(thumbBox.x + thumbBox.width / 2, thumbBox.y + thumbBox.height / 2);
	await page.mouse.down();
	await expect.poll(() => thumb.getAttribute('data-active')).not.toBeNull();
	await expect
		.poll(() => thumb.evaluate((element) => getComputedStyle(element).scale))
		.toBe('0.94');
	await page.mouse.up();
	await page.mouse.move(4, 4);
	await expect.poll(() => thumb.evaluate((element) => getComputedStyle(element).scale)).toBe('1');

	// Apply feedback: Confirm press scales and still commits/exits.
	const confirm = header.getByRole('button', { name: 'Confirm' });
	expect(
		await confirm.evaluate((element) => getComputedStyle(element).transitionProperty)
	).toContain('scale');
	await pressAndCheckScale(page, confirm);
	await expect(header).toHaveAttribute('data-mode', 'default');

	// Cancel feedback: clean Back press scales and exits.
	await header.getByRole('button', { name: 'Tweak palette' }).click();
	const back = header.getByRole('button', { name: 'Back' });
	await pressAndCheckScale(page, back);
	await expect(header).toHaveAttribute('data-mode', 'default');

	// Discard feedback: opening the dialog, Cancel and Discard press states.
	await header.getByRole('button', { name: 'Tweak palette' }).click();
	const hueField = page.getByRole('textbox', { name: 'Edit Hue' });
	await hueField.click();
	await hueField.fill('20');
	await page.keyboard.press('Enter');
	await page.locator('h1').click();
	await header.getByRole('button', { name: 'Back' }).click();
	let dialog = page.getByRole('dialog', { name: 'Confirm' });
	await expect(dialog).toBeVisible();
	await pressAndCheckScale(page, dialog.getByRole('button', { name: 'Cancel' }));
	await expect(dialog).not.toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'tweak');

	await header.getByRole('button', { name: 'Back' }).click();
	dialog = page.getByRole('dialog', { name: 'Confirm' });
	await expect(dialog).toBeVisible();
	await pressAndCheckScale(page, dialog.getByRole('button', { name: 'Discard' }));
	await expect(dialog).not.toBeVisible();
	await expect(header).toHaveAttribute('data-mode', 'default');
});

test('OS reduced motion snaps Tweak preview, thumb and action feedback without animations', async ({
	page
}) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedTweak(page, { tweakDraft: TWEAK });
	const card = page.locator('#palette [role="listitem"]').nth(1);
	const wrapper = card.locator('.motion-tweak-preview');
	expect(await wrapper.evaluate((element) => getComputedStyle(element).animationName)).toBe('none');

	const bottomPath = card.locator('.motion-split-fill').nth(1);
	expect(
		await bottomPath.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	const thumb = page.getByRole('slider', { name: 'Hue' });
	expect(
		await thumb.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	await thumb.hover();
	expect(await thumb.evaluate((element) => getComputedStyle(element).scale)).toBe('1.08');
	const confirm = page.getByRole('banner').getByRole('button', { name: 'Confirm' });
	expect(
		await confirm.evaluate((element) =>
			getComputedStyle(element)
				.transitionDuration.split(',')
				.every((part) => part.trim() === '0s')
		)
	).toBe(true);
	await expect.poll(() => allMotionAnimationCount(page)).toBe(0);
});

test('manual reduce-motion attribute snaps Tweak preview and feedback without animations', async ({
	page
}) => {
	await seedTweak(page, { tweakDraft: TWEAK });
	await page.evaluate(() => {
		document.documentElement.dataset.reduceMotion = 'true';
	});
	const card = page.locator('#palette [role="listitem"]').nth(1);
	const wrapper = card.locator('.motion-tweak-preview');
	expect(await wrapper.evaluate((element) => getComputedStyle(element).animationName)).toBe('none');
	const bottomPath = card.locator('.motion-split-fill').nth(1);
	expect(await bottomPath.evaluate((element) => getComputedStyle(element).transitionDuration)).toBe(
		'0s'
	);
	const thumb = page.getByRole('slider', { name: 'Hue' });
	await thumb.hover();
	expect(await thumb.evaluate((element) => getComputedStyle(element).scale)).toBe('1.08');
	expect(await thumb.evaluate((element) => getComputedStyle(element).transitionDuration)).toBe(
		'0s'
	);
	await expect.poll(() => allMotionAnimationCount(page)).toBe(0);
});
