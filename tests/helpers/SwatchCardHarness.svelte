<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';

	type Props = {
		hex?: string;
		locked?: boolean;
		theme?: 'light' | 'dark';
		pair?: boolean;
		onCopyHex?: (hex: string) => void;
		onToggleLock?: () => void;
		onContrast?: () => void;
	};

	let {
		hex = '2274a5',
		locked = false,
		theme = 'light',
		pair = false,
		onCopyHex = () => {},
		onToggleLock = () => {},
		onContrast = () => {}
	}: Props = $props();
</script>

<Tooltip.Provider delayDuration={0}>
	<div class="flex h-[600px] gap-2 bg-app-bg p-4" data-theme={theme}>
		<SwatchCard
			{hex}
			index={0}
			total={2}
			{locked}
			onRemove={() => {}}
			{onToggleLock}
			{onCopyHex}
			onAdd={() => {}}
			onMove={() => {}}
			onHexChange={() => {}}
			{onContrast}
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
