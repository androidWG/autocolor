<script lang="ts">
	import { untrack } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';
	import type { PickerColorFormat } from '#lib/color';
	import type { PickerVariant } from '#lib/state/schema';

	type Props = {
		hex?: string;
		locked?: boolean;
		theme?: 'light' | 'dark';
		pair?: boolean;
		onCopyHex?: (hex: string) => void;
		onToggleLock?: (locked: boolean) => void;
		onRemove?: () => void;
		onAdd?: () => void;
		onMove?: (from: number, to: number) => void;
		onHexChange?: (hex: string) => void;
		onContrast?: () => void;
		colorFormat?: PickerColorFormat;
		pickerVariant?: PickerVariant;
		onFormatChange?: (format: PickerColorFormat) => void;
		onPickerVariantChange?: (variant: PickerVariant) => void;
		onCopyText?: (text: string) => void;
	};

	let {
		hex = '2274a5',
		locked = false,
		theme = 'light',
		pair = false,
		onCopyHex = () => {},
		onToggleLock = () => {},
		onRemove = () => {},
		onAdd = () => {},
		onMove = () => {},
		onHexChange = () => {},
		onContrast = () => {},
		colorFormat: initialFormat = 'hex',
		pickerVariant: initialVariant = 'sliders',
		onFormatChange = () => {},
		onPickerVariantChange = () => {},
		onCopyText = () => {}
	}: Props = $props();

	let format = $state<PickerColorFormat>(untrack(() => initialFormat));
	let variant = $state<PickerVariant>(untrack(() => initialVariant));

	let toggled = $state<boolean | null>(null);
	let currentHex = $state(untrack(() => hex));
	let isLocked = $derived(toggled ?? locked);
</script>

<Tooltip.Provider delayDuration={0}>
	<div class="flex h-[600px] gap-2 bg-app-bg p-4" data-theme={theme}>
		<SwatchCard
			hex={currentHex}
			index={0}
			total={2}
			locked={isLocked}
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
			{onContrast}
			colorFormat={format}
			pickerVariant={variant}
			onFormatChange={(next: PickerColorFormat) => {
				format = next;
				onFormatChange(next);
			}}
			onPickerVariantChange={(next: PickerVariant) => {
				variant = next;
				onPickerVariantChange(next);
			}}
			{onCopyText}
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
				onContrast={() => {}}
			/>
		{/if}
	</div>
</Tooltip.Provider>
