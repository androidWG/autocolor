<script lang="ts">
	import { untrack } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';
	import type { PickerColorFormat } from '#lib/color/color';
	import type { ContrastSwatchView } from '#lib/palette/contrast';
	import type { ContrastTarget } from '#lib/palette/contrast-selection';
	import type { ColorblindSplitView } from '#lib/palette/colorblind';
	import type { TweakPreviewView } from '#lib/palette/tweak';

	type Props = {
		hex?: string;
		locked?: boolean;
		disabled?: boolean;
		contrast?: ContrastSwatchView | null;
		contrastDrag?: 'out' | 'in' | null;
		contrastHint?: string | null;
		split?: ColorblindSplitView | null;
		tweak?: TweakPreviewView | null;
		contrastTargetDisabled?: boolean;
		theme?: 'light' | 'dark';
		pair?: boolean;
		height?: string;
		onCopyHex?: (hex: string) => void;
		onToggleLock?: (locked: boolean) => void;
		onRemove?: () => void;
		onAdd?: () => void;
		onMove?: (from: number, to: number) => void;
		onHexChange?: (hex: string) => void;
		onContrastSelect?: () => void;
		onContrastDragStart?: () => void;
		onContrastDragEnd?: () => void;
		onContrastTarget?: (target: ContrastTarget) => void;
		onContrastDragOver?: () => void;
		onContrastDragLeave?: () => void;
		onContrastDrop?: () => void;
		onContrastCancel?: () => void;
		colorFormat?: PickerColorFormat;
		onFormatChange?: (format: PickerColorFormat) => void;
		onCopyText?: (text: string) => void;
		shadeAnchor?: string | null;
		onShadeSelect?: (hex: string) => void;
	};

	let {
		hex = '2274a5',
		locked = false,
		disabled = false,
		contrast = null,
		contrastDrag = null,
		contrastHint = null,
		split = null,
		tweak = null,
		contrastTargetDisabled = false,
		theme = 'light',
		pair = false,
		height = '600px',
		onCopyHex = () => {},
		onToggleLock = () => {},
		onRemove = () => {},
		onAdd = () => {},
		onMove = () => {},
		onHexChange = () => {},
		onContrastSelect = () => {},
		onContrastDragStart = () => {},
		onContrastDragEnd = () => {},
		onContrastTarget = () => {},
		onContrastDragOver = () => {},
		onContrastDragLeave = () => {},
		onContrastDrop = () => {},
		onContrastCancel = () => {},
		colorFormat: initialFormat = 'hex',
		onFormatChange = () => {},
		onCopyText = () => {},
		shadeAnchor = null,
		onShadeSelect = () => {}
	}: Props = $props();

	let format = $state<PickerColorFormat>(untrack(() => initialFormat));
	let toggled = $state<boolean | null>(null);
	let currentHex = $state(untrack(() => hex));
	let isLocked = $derived(toggled ?? locked);
</script>

<Tooltip.Provider delayDuration={0}>
	<div class="flex gap-2 bg-app-bg p-4" style="height: {height}" data-theme={theme}>
		<SwatchCard
			hex={currentHex}
			index={0}
			total={2}
			locked={isLocked}
			{disabled}
			{contrast}
			{contrastDrag}
			{contrastHint}
			{split}
			{tweak}
			{contrastTargetDisabled}
			{onRemove}
			onToggleLock={() => {
				toggled = !isLocked;
				onToggleLock(toggled);
			}}
			{onCopyHex}
			{onAdd}
			{onMove}
			onHexChange={(value: string) => {
				currentHex = value;
				onHexChange(value);
			}}
			{onContrastSelect}
			{onContrastDragStart}
			{onContrastDragEnd}
			{onContrastTarget}
			{onContrastDragOver}
			{onContrastDragLeave}
			{onContrastDrop}
			{onContrastCancel}
			colorFormat={format}
			onFormatChange={(next: PickerColorFormat) => {
				format = next;
				onFormatChange(next);
			}}
			{onCopyText}
			{shadeAnchor}
			onShadeSelect={(value: string) => {
				currentHex = value;
				onShadeSelect(value);
			}}
		/>
		{#if pair}
			<SwatchCard
				hex="e7eb90"
				index={1}
				total={2}
				locked={false}
				onRemove={() => {}}
				onToggleLock={() => {}}
				onCopyHex={() => {}}
				onAdd={() => {}}
				onMove={() => {}}
				onHexChange={() => {}}
			/>
		{/if}
	</div>
</Tooltip.Provider>
