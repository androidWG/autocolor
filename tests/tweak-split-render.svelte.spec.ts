import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { overlayToneFor } from '#lib/state/overlay';
import TweakHarness from './helpers/TweakHarness.svelte';
import {
	TWEAK_SPLIT_VALUES,
	cardOf,
	codesOf,
	partOf,
	partsOf,
	splitPaths,
	tweakSplitPreviewHex
} from './helpers/split';
import '../src/routes/layout.css';

describe('SwatchCard Tweak split render', () => {
	it('renders committed original and live preview halves derived from tweak values', async () => {
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK_SPLIT_VALUES
		});
		const card = cardOf(screen.container);
		const previewHex = tweakSplitPreviewHex('2274a5');
		expect(previewHex).not.toBe('2274a5');
		expect(card.dataset.view).toBe('split');
		expect(card.style.backgroundColor).toBe('rgb(34, 116, 165)');
		expect(card.querySelector('[data-split-part="simulated"]')).toBeNull();

		const paths = splitPaths(card);
		expect(paths).toHaveLength(2);
		expect(paths[0].getAttribute('fill')).toBe('#2274a5');
		expect(paths[1].getAttribute('fill')).toBe(`#${previewHex}`);
		expect(codesOf(card)).toEqual(['2274A5', previewHex.toUpperCase()]);
		expect(partsOf(card).map((part) => part.dataset.splitPart)).toEqual(['original', 'preview']);

		const original = partOf(card, 'original');
		const preview = partOf(card, 'preview');
		expect(original.querySelector('.sr-only')?.textContent?.trim()).toBe('Original');
		expect(preview.querySelector('.sr-only')?.textContent?.trim()).toBe('Preview');
		expect(card.querySelector<HTMLElement>('[data-overlay-tone]')!.dataset.overlayTone).toBe(
			overlayToneFor('2274a5')
		);
		expect(preview.dataset.overlayTone).toBe(overlayToneFor(previewHex));
	});

	it('animates the preview row in and keeps split fills transition-ready', async () => {
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK_SPLIT_VALUES
		});
		const card = cardOf(screen.container);
		const preview = partOf(card, 'preview');
		const wrapper = preview.closest<HTMLElement>('.motion-tweak-preview')!;
		expect(wrapper).not.toBeNull();
		expect(getComputedStyle(wrapper).animationName).not.toBe('none');
		for (const path of splitPaths(card)) {
			expect(getComputedStyle(path).transitionProperty).toContain('fill');
		}
		expect(preview.querySelector('.material-color-code')?.textContent?.trim()).toBe(
			tweakSplitPreviewHex('2274a5').toUpperCase()
		);
	});
});
