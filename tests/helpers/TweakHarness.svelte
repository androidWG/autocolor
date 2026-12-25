<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';
	import { DEFAULT_TWEAK, type TweakValues } from '#lib/color/tweak';
	import { tweakPreviewPalette } from '#lib/palette/tweak';
	import type { ContrastSwatchView } from '#lib/palette/contrast';
	import type { ContrastTarget } from '#lib/palette/contrast-selection';

	type Props = {
		hex?: string;
		tweakValues?: TweakValues;
		locked?: boolean;
		disabled?: boolean;
		contrast?: ContrastSwatchView | null;
		contrastDrag?: 'out' | 'in' | null;
		theme?: 'light' | 'dark';
		width?: string;
		height?: string;
		index?: number;
		total?: number;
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
		onCopyText?: (text: string) => void;
	};

	let {
		hex = '2274a5',
		tweakValues = DEFAULT_TWEAK,
		locked = false,
		disabled = false,
		contrast = null,
		contrastDrag = null,
		theme = 'light',
		width = '250px',
		height = '774px',
		index = 0,
		total = 2,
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
		onCopyText = () => {}
	}: Props = $props();

	let toggled = $state<boolean | null>(null);
	let editedHex = $state<string | null>(null);
	let currentHex = $derived(editedHex ?? hex);
	let isLocked = $derived(toggled ?? locked);
	let preview = $derived(tweakPreviewPalette([currentHex], [isLocked], tweakValues)[0]);
</script>

<Tooltip.Provider delayDuration={0}>
	<div class="bg-app-bg p-4" data-theme={theme}>
		<div class="flex" style="width: {width}; height: {height}">
			<SwatchCard
				hex={currentHex}
				{index}
				{total}
				locked={isLocked}
				{disabled}
				{contrast}
				{contrastDrag}
				split={null}
				tweak={preview}
				{onRemove}
				onToggleLock={() => {
					toggled = !isLocked;
					onToggleLock(toggled);
				}}
				{onCopyHex}
				{onAdd}
				{onMove}
				onHexChange={(value: string) => {
					editedHex = value;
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
				{onCopyText}
			/>
		</div>
	</div>
</Tooltip.Provider>
