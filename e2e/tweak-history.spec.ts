import { expect, test, type Locator, type Page } from '@playwright/test';

const STORAGE_KEY = 'autocolor.state.v2';
const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
const BASE_LOCKS = [true, false, false, false, false];
const TWEAK = { hue: 30, saturation: -20, brightness: 10, temperature: 40 };
const EMPTY_TWEAK = { hue: 0, saturation: 0, brightness: 0, temperature: 0 };
const SNAPSHOT = ['123456', '234567', '345678', '456789', '56789a'];

type StoredState = {
	version: number;
	colours: string[];
	locked: boolean[];
	method: string;
	theme: string;
	activeView: string;
	colorblindType: string;
	colorFormat: string;
	contrastPair: [number, number];
	tweakActive: boolean;
	tweakDraft: { hue: number; saturation: number; brightness: number; temperature: number };
	history?: string[][];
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
	tweakActive: false,
	contrastPair: [0, 1] as [number, number],
	tweakDraft: EMPTY_TWEAK,
	history: []
};

async function readStored(page: Page): Promise<StoredState> {
	const raw: unknown = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
	return JSON.parse(typeof raw === 'string' ? raw : '{}') as StoredState;
}

async function seedAndReload(page: Page, overrides: Record<string, unknown> = {}) {
	await page.goto('./');
	await page.evaluate(
		({ key, state }) => {
			localStorage.setItem(key, JSON.stringify(state));
			localStorage.setItem('PARAGLIDE_LOCALE', 'en');
		},
		{ key: STORAGE_KEY, state: { ...DETERMINISTIC_STATE, ...overrides } }
	);
	await page.reload();
	const colours = (overrides.colours as string[] | undefined) ?? BASE_COLOURS;
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(colours.length);
}

async function undo(page: Page) {
	await page.locator('h1').click();
	await page.keyboard.press('Control+z');
}

async function editHex(page: Page, cardIndex: number, hex: string) {
	const cards = page.locator('#palette [role="listitem"]');
	await page.mouse.move(4, 4);
	await cards.nth(cardIndex).hover();
	await cards.nth(cardIndex).getByRole('button', { name: 'Edit' }).click();
	await page.getByLabel('Hex value').fill(hex);
	await page.keyboard.press('Enter');
	await cards.nth(cardIndex).getByRole('button', { name: 'Close colour picker' }).click();
	await expect(cards.nth(cardIndex).locator('[data-picker-frame]')).toHaveCount(0);
}

async function splitLabels(card: Locator): Promise<[string, string]> {
	const texts = await card.locator('[data-split-part] .material-color-code').allTextContents();
	return [texts[0]?.trim() ?? '', texts[1]?.trim() ?? ''];
}

test('undo reverses committed edits, generate, reorder and add while keeping current locks aligned', async ({
	page
}) => {
	await seedAndReload(page, { locked: BASE_LOCKS });
	const cards = page.locator('#palette [role="listitem"]');

	// Picker hex edit adds a snapshot.
	await editHex(page, 1, '123456');
	let stored = await readStored(page);
	expect(stored.colours[1]).toBe('123456');
	expect(stored.history).toEqual([BASE_COLOURS]);

	// Lock toggles do not add history and are not reverted by undo.
	await page.locator('h1').click();
	await page.keyboard.press('2');
	await expect.poll(async () => (await readStored(page)).locked[1]).toBe(true);
	expect((await readStored(page)).history).toHaveLength(1);
	const lockedAfterToggle = (await readStored(page)).locked;

	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	stored = await readStored(page);
	expect(stored.locked).toEqual(lockedAfterToggle);
	expect(stored.history).toEqual([]);

	// Second undo with an empty stack is a no-op.
	await undo(page);
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([]);

	// Space generation records the previous palette.
	await page.locator('h1').click();
	await page.keyboard.press('Space');
	await expect.poll(async () => (await readStored(page)).history?.length).toBe(1);
	const generated = await readStored(page);
	expect(generated.colours).not.toEqual(BASE_COLOURS);
	expect(generated.history?.[0]).toEqual(BASE_COLOURS);
	expect(generated.locked).toEqual(lockedAfterToggle);

	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	expect((await readStored(page)).locked).toEqual(lockedAfterToggle);

	// Reorder records a snapshot; undo restores the previous order.
	await page.mouse.move(4, 4);
	await cards.nth(0).hover();
	await cards.nth(0).getByRole('button', { name: 'Drag' }).focus();
	await page.keyboard.press('ArrowRight');
	await expect.poll(async () => (await readStored(page)).colours[1]).toBe('e7eb90');
	const reordered = await readStored(page);
	expect(reordered.locked).toEqual(lockedAfterToggle);
	expect(reordered.history?.[0]).toEqual(BASE_COLOURS);

	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	stored = await readStored(page);
	expect(stored.locked).toEqual(lockedAfterToggle);
	expect(stored.history).toEqual([]);

	// Add midpoint records a snapshot too; undo keeps current positional locks aligned.
	await page.mouse.move(4, 4);
	await cards.nth(0).hover();
	await cards.nth(0).getByRole('button', { name: 'Add colour between these two colours' }).click();
	await expect(cards).toHaveCount(6);
	let added = await readStored(page);
	expect(added.history?.[0]).toEqual(BASE_COLOURS);
	expect(added.locked).toEqual([true, false, true, false, false, false]);

	// A lock toggle after add is current lock state, not history; undo must truncate it.
	await page.locator('h1').click();
	await page.keyboard.press('2');
	await expect.poll(async () => (await readStored(page)).locked[1]).toBe(true);
	added = await readStored(page);
	expect(added.locked).toEqual([true, true, true, false, false, false]);

	await undo(page);
	await expect(cards).toHaveCount(5);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	stored = await readStored(page);
	expect(stored.locked).toHaveLength(stored.colours.length);
	expect(stored.locked).toEqual([true, true, true, false, false]);
	expect(stored.locked).not.toEqual(lockedAfterToggle);
	expect(stored.history).toEqual([]);
});

test('undo after remove pads locks to the restored length without restoring old snapshots', async ({
	page
}) => {
	const colours = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
	const locks = [true, false, false, true, true];
	await seedAndReload(page, { colours, locked: locks });
	const cards = page.locator('#palette [role="listitem"]');

	await page.mouse.move(4, 4);
	await cards.nth(1).hover();
	await cards.nth(1).getByRole('button', { name: 'Remove' }).click();
	await expect(cards).toHaveCount(4);
	let stored = await readStored(page);
	expect(stored.colours).toEqual(['e7eb90', '8fd0c0', 'c16a48', 'ceb700']);
	expect(stored.locked).toEqual([true, false, true, true]);
	expect(stored.history?.[0]).toEqual(colours);

	await undo(page);
	await expect(cards).toHaveCount(5);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(colours);
	stored = await readStored(page);
	expect(stored.locked).toHaveLength(stored.colours.length);
	expect(stored.locked).toEqual([true, false, true, true, false]);
	expect(stored.locked).not.toEqual(locks);
	expect(stored.history).toEqual([]);
});

test('Tweak Confirm undo restores the pre-Confirm explicit edit and another undo reverts it', async ({
	page
}) => {
	await seedAndReload(page, { tweakActive: true, tweakDraft: TWEAK, locked: BASE_LOCKS });
	const header = page.getByRole('banner');

	await editHex(page, 3, '123456');
	const preConfirm = (await readStored(page)).colours;
	expect(preConfirm).toEqual(['e7eb90', '632b30', '8fd0c0', '123456', 'ceb700']);
	expect((await readStored(page)).history).toEqual([BASE_COLOURS]);

	await header.getByRole('button', { name: 'Confirm' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	let stored = await readStored(page);
	const confirmed = stored.colours;
	expect(confirmed).not.toEqual(preConfirm);
	expect(confirmed[0]).toBe('e7eb90');
	expect(stored.history).toEqual([BASE_COLOURS, preConfirm]);
	expect(stored.locked).toEqual(BASE_LOCKS);

	// A lock toggle after Confirm is not part of history and survives undo.
	await page.locator('h1').click();
	await page.keyboard.press('2');
	await expect.poll(async () => (await readStored(page)).locked[1]).toBe(true);
	const currentLocks = (await readStored(page)).locked;

	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(preConfirm);
	stored = await readStored(page);
	expect(stored.locked).toEqual(currentLocks);
	expect(stored.history).toEqual([BASE_COLOURS]);

	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	stored = await readStored(page);
	expect(stored.locked).toEqual(currentLocks);
	expect(stored.history).toEqual([]);
});

test('Tweak draft movement, cancel/discard and no-op confirms do not add history', async ({
	page
}) => {
	await seedAndReload(page, { tweakActive: true, tweakDraft: TWEAK, locked: BASE_LOCKS });
	const header = page.getByRole('banner');

	const hue = page.getByRole('textbox', { name: 'Edit Hue' });
	await hue.click();
	await hue.fill('45');
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).tweakDraft.hue).toBe(45);
	expect((await readStored(page)).history).toEqual([]);

	await header.getByRole('button', { name: 'Back' }).click();
	const dialog = page.getByRole('dialog', { name: 'Confirm' });
	await expect(dialog).toBeVisible();
	await dialog.getByRole('button', { name: 'Discard' }).click();
	await expect(header).toHaveAttribute('data-mode', 'default');
	let stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.locked).toEqual(BASE_LOCKS);
	expect(stored.history).toEqual([]);

	// Neutral Confirm is a no-op for history.
	await header.getByRole('button', { name: 'Tweak palette' }).click();
	await header.getByRole('button', { name: 'Confirm' }).click();
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([]);

	// Non-neutral Confirm with every slot locked leaves colours unchanged.
	await header.getByRole('button', { name: 'Tweak palette' }).click();
	await page.locator('h1').click();
	await page.keyboard.press('l');
	const allLocked = Array.from({ length: BASE_COLOURS.length }, () => true);
	await expect.poll(async () => (await readStored(page)).locked).toEqual(allLocked);
	await page.getByRole('textbox', { name: 'Edit Hue' }).click();
	await page.getByRole('textbox', { name: 'Edit Hue' }).fill('30');
	await page.keyboard.press('Enter');
	await header.getByRole('button', { name: 'Confirm' }).click();
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.locked).toEqual(allLocked);
	expect(stored.history).toEqual([]);
});

test('history persists across reload, recovers from older/corrupt data and recomputes Tweak preview on undo', async ({
	page
}) => {
	// Older state without history loads with an empty stack and saves one.
	await seedAndReload(page, { history: undefined });
	let stored = await readStored(page);
	expect(stored.history).toEqual([]);
	await editHex(page, 1, '123456');
	await expect.poll(async () => (await readStored(page)).history?.length).toBe(1);
	await page.reload();
	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);

	// Corrupt history entries are ignored safely.
	await seedAndReload(page, { history: [['not-a-colour'], ['123456', 'abcdef']] });
	stored = await readStored(page);
	expect(stored.history).toEqual([['123456', 'abcdef']]);
	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(['123456', 'abcdef']);

	// History persists across reloads instead of only living in memory.
	await seedAndReload(page, { history: [SNAPSHOT] });
	await page.reload();
	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);

	// Undo while Tweak is active recomputes the preview and keeps the draft/locks.
	await seedAndReload(page, {
		tweakActive: true,
		tweakDraft: TWEAK,
		locked: BASE_LOCKS,
		history: [SNAPSHOT]
	});
	const header = page.getByRole('banner');
	const cards = page.locator('#palette [role="listitem"]');
	await expect(header).toHaveAttribute('data-mode', 'tweak');
	const beforeLabels = await splitLabels(cards.nth(1));
	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
	await expect.poll(async () => (await splitLabels(cards.nth(1)))[0]).toBe('234567');
	expect(await splitLabels(cards.nth(1))).not.toEqual(beforeLabels);
	stored = await readStored(page);
	expect(stored.tweakDraft).toEqual(TWEAK);
	expect(stored.tweakActive).toBe(true);
	expect(stored.locked).toEqual(BASE_LOCKS);
	expect(stored.history).toEqual([]);
});

test('Ctrl+Z respects native input undo, dialog focus and rejects shifted or alternate chords', async ({
	page
}) => {
	await seedAndReload(page, {
		tweakActive: true,
		tweakDraft: TWEAK,
		history: [SNAPSHOT]
	});
	const header = page.getByRole('banner');

	// Typing in a slider field keeps palette history intact for native undo.
	const hue = page.getByRole('textbox', { name: 'Edit Hue' });
	await hue.click();
	await hue.fill('45');
	await page.keyboard.press('Control+z');
	let stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([SNAPSHOT]);
	await page.keyboard.press('Escape');

	// Dialog focus suppresses palette undo.
	await header.getByRole('button', { name: 'Back' }).click();
	const dialog = page.getByRole('dialog', { name: 'Confirm' });
	await expect(dialog).toBeVisible();
	await page.keyboard.press('Control+z');
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([SNAPSHOT]);
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog).not.toBeVisible();

	// Shift/Alt variants are ignored; Ctrl+Z outside inputs still undoes.
	await page.locator('h1').click();
	await page.keyboard.press('Control+Shift+z');
	await page.keyboard.press('Control+Alt+z');
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([SNAPSHOT]);
	await page.keyboard.press('Control+z');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
	expect((await readStored(page)).history).toEqual([]);
});
