import { expect, test, type Locator, type Page } from '@playwright/test';

const STORAGE_KEY = 'autocolor.state.v2';
const BASE_COLOURS = ['2274a5', 'e7eb90', '632b30'];
const BASE_LOCKS = [true, false, false];
const EMPTY_TWEAK = { hue: 0, saturation: 0, brightness: 0, temperature: 0 };
const TWEAK = { hue: 30, saturation: -20, brightness: 10, temperature: 40 };

type StoredState = {
	colours: string[];
	locked: boolean[];
	tweakDraft: { hue: number; saturation: number; brightness: number; temperature: number };
};

const DETERMINISTIC_STATE = {
	version: 2,
	colours: BASE_COLOURS,
	locked: BASE_LOCKS,
	method: 'AUTO',
	theme: 'light',
	activeView: 'default',
	colorblindType: 'protanopia',
	colorFormat: 'hex',
	tweakActive: true,
	contrastPair: [0, 1] as [number, number],
	tweakDraft: EMPTY_TWEAK,
	history: []
};

async function readStored(page: Page): Promise<StoredState> {
	const raw: unknown = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
	return JSON.parse(typeof raw === 'string' ? raw : '{}') as StoredState;
}

async function seedAndReload(page: Page, overrides: Record<string, unknown> = {}) {
	await page.addInitScript(
		({ key, state }) => {
			localStorage.setItem(key, JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', 'en');
		},
		{ key: STORAGE_KEY, state: { ...DETERMINISTIC_STATE, ...overrides } }
	);
	await page.goto('./');
	await expect(page.getByRole('banner')).toHaveAttribute('data-mode', 'tweak');
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(
		((overrides.colours as string[] | undefined) ?? BASE_COLOURS).length
	);
	await page.evaluate(() => document.fonts.ready);
}

async function nextFrame(page: Page) {
	await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(null))));
}

async function pauseAnimationsAt(page: Page, selector: string, time: number) {
	await page.evaluate(
		({ selector, at }) => {
			const animations = new Set<Animation>();
			for (const element of document.querySelectorAll(selector)) {
				for (const animation of element.getAnimations({ subtree: true })) animations.add(animation);
			}
			for (const animation of animations) {
				animation.pause();
				animation.currentTime = at;
			}
		},
		{ selector, at: time }
	);
}

async function resumeAnimations(page: Page, selector: string) {
	await page.evaluate((selector) => {
		const animations = new Set<Animation>();
		for (const element of document.querySelectorAll(selector)) {
			for (const animation of element.getAnimations({ subtree: true })) animations.add(animation);
		}
		for (const animation of animations) animation.play();
	}, selector);
}

async function allMotionAnimationCount(page: Page): Promise<number> {
	return page.evaluate(() =>
		Array.from(
			document.querySelectorAll<HTMLElement | SVGElement>(
				'.motion-tweak-preview, .motion-split-fill, .motion-split-label, .material-slider-thumb, .material-icon-button, .material-button'
			)
		).reduce((count, element) => count + element.getAnimations().length, 0)
	);
}

async function sliderBox(page: Page, label: string) {
	const thumb = page.getByRole('slider', { name: label });
	const box = await thumb.evaluate((element) => {
		const rect = element.parentElement!.getBoundingClientRect();
		return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
	});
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
	await seedAndReload(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(1);
	const previewWrapper = card.locator('[data-split-part="preview"]').locator('..');
	const previewCode = card.locator('[data-split-part="preview"] .material-color-code');
	const bottomPath = card.locator('.motion-split-fill').nth(1);
	const previewHandle = await previewCode.elementHandle();

	const entry = await previewWrapper.evaluate((element) => {
		const style = getComputedStyle(element);
		return { name: style.animationName, duration: style.animationDuration };
	});
	expect(entry).toEqual({ name: 'motion-tweak-preview-in', duration: '0.3s' });
	const pathStyle = await bottomPath.evaluate((element) => {
		const style = getComputedStyle(element);
		return { property: style.transitionProperty, duration: style.transitionDuration };
	});
	expect(pathStyle).toEqual({ property: 'fill', duration: '0.3s' });
	await expect.poll(() => allMotionAnimationCount(page)).toBe(0);

	const hue = await sliderBox(page, 'Hue');
	await page.mouse.move(hue.centerX + hue.width * 0.2, hue.centerY);
	await page.mouse.down();
	await expect(card.locator('[data-split-part="preview"] .material-color-code')).not.toHaveText(
		'E7EB90'
	);
	await nextFrame(page);
	await pauseAnimationsAt(page, '.motion-split-fill', 80);
	const firstLabel = (await previewCode.textContent())?.trim() ?? '';
	const firstMidFill = await bottomPath.evaluate((element) => getComputedStyle(element).fill);
	expect(firstMidFill).not.toBe('rgb(231, 235, 144)');
	await resumeAnimations(page, '.motion-split-fill');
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
	await pauseAnimationsAt(page, '.motion-split-fill', 80);
	const secondLabel = (await previewCode.textContent())?.trim() ?? '';
	const secondMidFill = await bottomPath.evaluate((element) => getComputedStyle(element).fill);
	expect(secondMidFill).not.toBe(firstSettledFill);
	await resumeAnimations(page, '.motion-split-fill');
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
	expect(previewCode).not.toBeNull();

	// Dragging within the small centre threshold snaps Hue to zero; leaving releases it.
	await page.mouse.move(hue.centerX + 1, hue.centerY, { steps: 2 });
	await expect.poll(async () => (await readStored(page)).tweakDraft.hue).toBe(0);
	await expect(previewCode).toHaveText('E7EB90');
	await page.mouse.move(hue.centerX + hue.width * 0.18, hue.centerY, { steps: 3 });
	await expect.poll(async () => (await readStored(page)).tweakDraft.hue).toBeGreaterThan(10);
	await page.mouse.up();
	await expect.poll(() => allMotionAnimationCount(page)).toBe(0);
});

test('centre snapping applies to every Tweak slider while keyboard and numeric entry stay exact', async ({
	page
}) => {
	await seedAndReload(page);
	for (const label of ['Hue', 'Saturation', 'Brightness', 'Temperature']) {
		const field = page.getByRole('textbox', { name: `Edit ${label}` });
		await field.click();
		await field.fill('30');
		await page.keyboard.press('Enter');
		await page.locator('h1').click();
		await expect(field).toHaveValue('+30');

		const box = await sliderBox(page, label);
		await page.mouse.move(box.centerX + 1, box.centerY);
		await page.mouse.down();
		await expect(field).toHaveValue('0');
		await page.mouse.up();
		await expect
			.poll(async () => (await readStored(page)).tweakDraft)
			.toMatchObject({
				[label === 'Hue'
					? 'hue'
					: label === 'Saturation'
						? 'saturation'
						: label === 'Brightness'
							? 'brightness'
							: 'temperature']: 0
			});
		const thumb = page.getByRole('slider', { name: label });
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
	await seedAndReload(page);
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
	await seedAndReload(page, { tweakDraft: TWEAK });
	const card = page.locator('#palette [role="listitem"]').nth(1);
	const wrapper = card.locator('[data-split-part="preview"]').locator('..');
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
	await seedAndReload(page, { tweakDraft: TWEAK });
	await page.evaluate(() => {
		document.documentElement.dataset.reduceMotion = 'true';
	});
	const card = page.locator('#palette [role="listitem"]').nth(1);
	const wrapper = card.locator('[data-split-part="preview"]').locator('..');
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
