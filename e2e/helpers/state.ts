import { expect, type Locator, type Page } from '@playwright/test';

export const STORAGE_KEY = 'autocolor.state.v2';
export const LEGACY_STORAGE_KEY = 'autocolor.state.v1';
export const LOCALE_KEY = 'PARAGLIDE_LOCALE';

export interface StoredState {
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
	history: string[][];
	shadeAnchors: (string | null)[];
}

export type StateOverrides = Partial<Record<keyof StoredState, unknown>> & Record<string, unknown>;

export const DETERMINISTIC_STATE: StoredState = {
	version: 2,
	colours: ['1d2b2a', '2f6f6a', '8fd0c0', 'c16a48', 'ceb700'],
	locked: [false, false, false, false, false],
	method: 'AUTO',
	theme: 'light',
	activeView: 'default',
	colorblindType: 'protanopia',
	colorFormat: 'hex',
	contrastPair: [0, 1],
	tweakActive: false,
	tweakDraft: { hue: 0, saturation: 0, brightness: 0, temperature: 0 },
	history: [],
	shadeAnchors: [null, null, null, null, null]
};

export function stateWith(overrides: StateOverrides = {}): StoredState {
	const colours = (overrides.colours as string[] | undefined) ?? DETERMINISTIC_STATE.colours;
	const locked =
		'locked' in overrides
			? overrides.locked
			: overrides.colours
				? colours.map(() => false)
				: DETERMINISTIC_STATE.locked;
	const shadeAnchors =
		'shadeAnchors' in overrides ? overrides.shadeAnchors : colours.map(() => null);
	return { ...DETERMINISTIC_STATE, ...overrides, colours, locked, shadeAnchors } as StoredState;
}

export async function seed(page: Page, overrides: StateOverrides = {}): Promise<void> {
	const state = stateWith(overrides);
	await page.addInitScript(
		({ key, localeKey, state }) => {
			if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(state));
			localStorage.setItem(localeKey, 'en');
		},
		{ key: STORAGE_KEY, localeKey: LOCALE_KEY, state }
	);
}

export async function seedAndReload(page: Page, overrides: StateOverrides = {}): Promise<void> {
	await page.goto('./');
	await page.evaluate(
		({ key, localeKey, state }) => {
			localStorage.setItem(key, JSON.stringify(state));
			localStorage.setItem(localeKey, 'en');
		},
		{ key: STORAGE_KEY, localeKey: LOCALE_KEY, state: stateWith(overrides) }
	);
	await page.reload();
	const colours = (overrides.colours as string[] | undefined) ?? DETERMINISTIC_STATE.colours;
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(colours.length);
}

export async function readStored(page: Page): Promise<StoredState> {
	const raw: unknown = await page.evaluate((key) => localStorage.getItem(key), STORAGE_KEY);
	return JSON.parse(typeof raw === 'string' ? raw : '{}') as StoredState;
}

export async function moveOutside(page: Page): Promise<void> {
	await page.mouse.move(4, 4);
}

export async function splitLabels(card: Locator): Promise<[string, string]> {
	const texts = await card.locator('[data-split-part] .material-color-code').allTextContents();
	return [texts[0]?.trim() ?? '', texts[1]?.trim() ?? ''];
}

export async function expectAttributeAbsent(locator: Locator, name: string): Promise<void> {
	await expect(locator).not.toHaveAttribute(name, /.*/);
}
