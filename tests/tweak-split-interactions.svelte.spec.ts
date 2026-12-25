import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { tweakPreviewPalette } from '#lib/palette/tweak';
import { overlayToneFor } from '#lib/state/overlay';
import TweakHarness from './helpers/TweakHarness.svelte';
import SwatchCardHarness from './helpers/SwatchCardHarness.svelte';
import {
	TWEAK_SPLIT_VALUES,
	cardOf,
	codesOf,
	copyButtonOf,
	partOf,
	partsOf,
	splitPaths,
	tweakSplitPreviewHex
} from './helpers/split';
import '../src/routes/layout.css';

describe('SwatchCard Tweak split interactions', () => {
	it('updates only the preview half when the draft changes and recomputes from a committed hex edit', async () => {
		const onCopyHex = vi.fn();
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK_SPLIT_VALUES,
			onCopyHex
		});
		const card = cardOf(screen.container);
		const originalCode = partOf(card, 'original').querySelector<HTMLElement>(
			'.material-color-code'
		)!;
		const previewCode = partOf(card, 'preview').querySelector<HTMLElement>('.material-color-code')!;
		const originalButton = copyButtonOf(partOf(card, 'original'));
		const previewButton = copyButtonOf(partOf(card, 'preview'));
		const bottomPath = splitPaths(card)[1];
		const nextTweak = { ...TWEAK_SPLIT_VALUES, hue: 120 };
		const nextPreview = tweakSplitPreviewHex('2274a5', false, nextTweak);
		expect(nextPreview).not.toBe(tweakSplitPreviewHex('2274a5'));

		await screen.rerender({
			hex: '2274a5',
			tweakValues: nextTweak,
			onCopyHex
		});
		await expect.poll(() => codesOf(card)).toEqual(['2274A5', nextPreview.toUpperCase()]);
		expect(partOf(card, 'original').querySelector('.material-color-code')).toBe(originalCode);
		expect(partOf(card, 'preview').querySelector('.material-color-code')).toBe(previewCode);
		expect(copyButtonOf(partOf(card, 'original'))).toBe(originalButton);
		expect(copyButtonOf(partOf(card, 'preview'))).toBe(previewButton);
		expect(bottomPath.getAttribute('fill')).toBe(`#${nextPreview}`);
		expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');
		expect(partOf(card, 'preview').dataset.overlayTone).toBe(overlayToneFor(nextPreview));

		const editedPreview = tweakSplitPreviewHex('123456', false, nextTweak);
		await screen.rerender({
			hex: '123456',
			tweakValues: nextTweak,
			onCopyHex
		});
		await expect.poll(() => card.style.backgroundColor).toBe('rgb(18, 52, 86)');
		await expect.poll(() => codesOf(card)).toEqual(['123456', editedPreview.toUpperCase()]);
		expect(partOf(card, 'preview').querySelector('.material-color-code')).toBe(previewCode);
		expect(bottomPath.getAttribute('fill')).toBe(`#${editedPreview}`);

		previewButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith(`#${editedPreview}`);
		originalButton.click();
		expect(onCopyHex).toHaveBeenLastCalledWith('#123456');
	});

	it('keeps locked cards identical top and bottom with the locked preview prefix', async () => {
		const onToggleLock = vi.fn();
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK_SPLIT_VALUES,
			locked: true,
			onToggleLock
		});
		const card = cardOf(screen.container);
		expect(card.dataset.locked).toBe('true');
		expect(codesOf(card)).toEqual(['2274A5', '2274A5']);
		expect(partOf(card, 'preview').querySelector('.sr-only')?.textContent?.trim()).toBe(
			'Preview (locked)'
		);
		expect(
			card.querySelector<HTMLElement>('.material-swatch-controls')!.dataset.controlsState
		).toBe('locked-rest');

		await screen.getByRole('button', { name: 'Unlock' }).click();
		expect(onToggleLock).toHaveBeenLastCalledWith(false);
		const unlockedPreview = tweakSplitPreviewHex('2274a5');
		await expect.poll(() => codesOf(card)).toEqual(['2274A5', unlockedPreview.toUpperCase()]);
		expect(card.dataset.locked).toBe('false');
		expect(partOf(card, 'preview').querySelector('.sr-only')?.textContent?.trim()).toBe('Preview');

		await page.elementLocator(card).hover();
		await screen.getByRole('button', { name: 'Lock' }).click();
		expect(onToggleLock).toHaveBeenLastCalledWith(true);
		await expect.poll(() => codesOf(card)).toEqual(['2274A5', '2274A5']);
		expect(partOf(card, 'preview').querySelector('.sr-only')?.textContent?.trim()).toBe(
			'Preview (locked)'
		);
	});

	it('prefers colorblind split over Tweak when both split models are provided', async () => {
		const tweakModel = tweakPreviewPalette(['2274a5'], [false], TWEAK_SPLIT_VALUES)[0];
		const colorblindModel = {
			originalHex: '2274a5',
			simulatedHex: '5d6fa8',
			mode: 'protanopia'
		} as const;
		const screen = await render(SwatchCardHarness, {
			hex: '2274a5',
			split: colorblindModel,
			tweak: tweakModel
		});
		const card = cardOf(screen.container);
		expect(card.dataset.view).toBe('split');
		expect(partsOf(card).map((part) => part.dataset.splitPart)).toEqual(['original', 'simulated']);
		expect(codesOf(card)).toEqual(['2274A5', '5D6FA8']);
	});
});
