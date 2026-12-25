import { describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import TweakHarness from './helpers/TweakHarness.svelte';
import {
	TWEAK_SPLIT_VALUES,
	cardOf,
	copyButtonOf,
	openSplitPicker,
	partOf,
	tweakSplitPreviewHex
} from './helpers/split';
import '../src/routes/layout.css';

describe('SwatchCard Tweak split picker', () => {
	it('updates the committed colour and live preview from picker hex edits while open', async () => {
		const onCopyHex = vi.fn();
		const onHexChange = vi.fn();
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK_SPLIT_VALUES,
			width: '250px',
			height: '774px',
			onCopyHex,
			onHexChange
		});
		const card = cardOf(screen.container);
		await openSplitPicker(card);
		const original = partOf(card, 'original');
		const preview = partOf(card, 'preview');
		expect(getComputedStyle(original).visibility).toBe('hidden');
		expect(getComputedStyle(preview).visibility).toBe('visible');
		const initialPreviewHex = tweakSplitPreviewHex('2274a5');
		copyButtonOf(preview).click();
		expect(onCopyHex).toHaveBeenLastCalledWith(`#${initialPreviewHex}`);

		const hexInput = screen.getByLabelText('Hex value');
		await hexInput.click();
		await hexInput.fill('123456');
		await userEvent.keyboard('{Enter}');
		expect(onHexChange).toHaveBeenLastCalledWith('123456');
		await expect.poll(() => card.style.backgroundColor).toBe('rgb(18, 52, 86)');
		const editedPreview = tweakSplitPreviewHex('123456');
		await expect
			.poll(() => preview.querySelector('.material-color-code')?.textContent?.trim())
			.toBe(editedPreview.toUpperCase());
		const previewButton = copyButtonOf(preview);
		expect(previewButton.getAttribute('aria-label')).toBe(`Copy #${editedPreview}`);
		expect(previewButton.getAttribute('aria-describedby')).toBe(
			preview.querySelector('.sr-only')!.id
		);
		expect(getComputedStyle(original).visibility).toBe('hidden');
		expect(card.querySelectorAll('[title]')).toHaveLength(0);
	});

	it('keeps field Escape inside the Tweak picker, cancelling the draft without closing or leaking', async () => {
		const screen = await render(TweakHarness, {
			hex: '2274a5',
			tweakValues: TWEAK_SPLIT_VALUES
		});
		const card = cardOf(screen.container);
		const escapeBubble = vi.fn();
		function onBubble(event: KeyboardEvent) {
			if (event.key === 'Escape') escapeBubble();
		}
		window.addEventListener('keydown', onBubble);
		try {
			await openSplitPicker(card);
			const hex = screen.getByLabelText('Hex value');
			await hex.fill('123');
			await expect.element(hex).toHaveValue('123');
			await userEvent.keyboard('{Escape}');
			await expect.poll(() => card.querySelector('[data-picker-frame]') !== null).toBe(true);
			await expect.element(hex).toHaveValue('2274A5');
			expect(escapeBubble).not.toHaveBeenCalled();
		} finally {
			window.removeEventListener('keydown', onBubble);
		}
	});
});
