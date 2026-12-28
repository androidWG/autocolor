import { expect, test } from './helpers/fixtures';
import type { Page } from '@playwright/test';
import { clickAway, readStored, seedAndReload, splitLabels } from './helpers/state';

const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
const BASE_LOCKS = [true, false, false, false, false];
const TWEAK = { hue: 30, saturation: -20, brightness: 10, temperature: 40 };
const SNAPSHOT = ['123456', '234567', '345678', '456789', '56789a'];

async function seedHistory(page: Page, overrides: Record<string, unknown> = {}) {
	await seedAndReload(page, { colours: BASE_COLOURS, locked: BASE_LOCKS, ...overrides });
}

async function undo(page: Page, chord = 'Control+z') {
	await clickAway(page);
	await page.keyboard.press(chord);
}

async function editHex(page: Page, cardIndex: number, hex: string) {
	const cards = page.locator('#palette [role="listitem"]');
	await page.mouse.move(4, 4);
	await cards.nth(cardIndex).hover();
	await cards.nth(cardIndex).getByRole('button', { name: 'Edit' }).click();
	await page.getByLabel('Hex value').fill(hex);
	await page.keyboard.press('Enter');
	await expect
		.poll(async () => (await readStored(page)).colours[cardIndex])
		.toBe(hex.toLowerCase());
	await cards.nth(cardIndex).getByRole('button', { name: 'Close colour picker' }).click();
	await expect(cards.nth(cardIndex).locator('[data-picker-frame]')).toHaveCount(0);
}

test('undo reverses committed edits, generate, reorder and add while keeping current locks aligned', async ({
	page
}) => {
	await seedHistory(page, { locked: BASE_LOCKS });
	const cards = page.locator('#palette [role="listitem"]');

	// Picker hex edit adds a snapshot.
	await editHex(page, 1, '123456');
	let stored = await readStored(page);
	expect(stored.colours[1]).toBe('123456');
	expect(stored.history).toEqual([BASE_COLOURS]);

	// Lock toggles do not add history and are not reverted by undo.
	await clickAway(page);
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
	await clickAway(page);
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
	await clickAway(page);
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
	await seedHistory(page, { colours, locked: locks });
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
	await seedHistory(page, { tweakActive: true, tweakDraft: TWEAK, locked: BASE_LOCKS });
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
	await clickAway(page);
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
	await seedHistory(page, { tweakActive: true, tweakDraft: TWEAK, locked: BASE_LOCKS });
	const header = page.getByRole('banner');

	const hue = page.getByRole('textbox', { name: 'Edit Hue' });
	await hue.click();
	await hue.fill('45');
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).tweakDraft.hue).toBe(45);
	expect((await readStored(page)).history).toEqual([]);

	await header.getByRole('button', { name: 'Cancel' }).click();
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
	await clickAway(page);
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
	await seedHistory(page, { history: undefined });
	let stored = await readStored(page);
	expect(stored.history).toEqual([]);
	await editHex(page, 1, '123456');
	await expect.poll(async () => (await readStored(page)).history?.length).toBe(1);
	await page.reload();
	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);

	// Corrupt history entries are ignored safely.
	await seedHistory(page, { history: [['not-a-colour'], ['123456', 'abcdef']] });
	stored = await readStored(page);
	expect(stored.history).toEqual([['123456', 'abcdef']]);
	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(['123456', 'abcdef']);

	// History persists across reloads instead of only living in memory.
	await seedHistory(page, { history: [SNAPSHOT] });
	await page.reload();
	await undo(page);
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);

	// Undo while Tweak is active recomputes the preview and keeps the draft/locks.
	await seedHistory(page, {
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

	// Redo restores the committed palette and recomputes the Tweak preview again.
	const redo = header.getByRole('button', { name: 'Redo' });
	await expect(redo).toBeEnabled();
	await redo.click();
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	await expect.poll(async () => (await splitLabels(cards.nth(1)))[0]).toBe('632B30');
	stored = await readStored(page);
	expect(stored.tweakDraft).toEqual(TWEAK);
	expect(stored.tweakActive).toBe(true);
	expect(stored.locked).toEqual(BASE_LOCKS);
	expect(stored.history).toEqual([SNAPSHOT]);
});

test('Meta+z undoes committed colour changes like Control+z', async ({ page }) => {
	await seedHistory(page, { history: [SNAPSHOT] });
	await undo(page, 'Meta+z');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
	expect((await readStored(page)).history).toEqual([]);
});

test('undo/redo shortcuts respect native field and dialog undo, and redo uses Ctrl/Cmd+Shift+Z and Ctrl+Y', async ({
	page
}) => {
	await seedHistory(page, {
		tweakActive: true,
		tweakDraft: TWEAK,
		history: [SNAPSHOT]
	});
	const header = page.getByRole('banner');

	// Typing in a slider field keeps palette history intact for native undo/redo.
	const hue = page.getByRole('textbox', { name: 'Edit Hue' });
	await hue.click();
	await hue.fill('45');
	for (const chord of ['Control+z', 'Control+Shift+z', 'Control+y', 'Meta+Shift+z']) {
		await page.keyboard.press(chord);
	}
	let stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([SNAPSHOT]);
	await page.keyboard.press('Escape');

	// Dialog focus suppresses palette undo and redo.
	await header.getByRole('button', { name: 'Cancel' }).click();
	const dialog = page.getByRole('dialog', { name: 'Confirm' });
	await expect(dialog).toBeVisible();
	for (const chord of ['Control+z', 'Control+Shift+z', 'Control+y', 'Meta+Shift+z']) {
		await page.keyboard.press(chord);
	}
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([SNAPSHOT]);
	await dialog.getByRole('button', { name: 'Cancel' }).click();
	await expect(dialog).not.toBeVisible();

	// Alt/plain variants are ignored; undo and both redo chords operate on palette history.
	await clickAway(page);
	for (const chord of ['Control+Alt+z', 'Meta+Alt+z', 'Control+Alt+y', 'z', 'y', 'Shift+Z']) {
		await page.keyboard.press(chord);
	}
	stored = await readStored(page);
	expect(stored.colours).toEqual(BASE_COLOURS);
	expect(stored.history).toEqual([SNAPSHOT]);

	await page.keyboard.press('Control+z');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
	expect((await readStored(page)).history).toEqual([]);

	// Ctrl+Shift+Z redoes the undone palette.
	await page.keyboard.press('Control+Shift+z');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	expect((await readStored(page)).history).toEqual([SNAPSHOT]);

	// Undo again, then redo with Ctrl+Y.
	await page.keyboard.press('Control+z');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
	await page.keyboard.press('Control+y');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	expect((await readStored(page)).history).toEqual([SNAPSHOT]);

	// Meta+Shift+Z also redoes with the Mac-style chord.
	await page.keyboard.press('Meta+z');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(SNAPSHOT);
	await page.keyboard.press('Meta+Shift+z');
	await expect.poll(async () => (await readStored(page)).colours).toEqual(BASE_COLOURS);
	expect((await readStored(page)).history).toEqual([SNAPSHOT]);
});
