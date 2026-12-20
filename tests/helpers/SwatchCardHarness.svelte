<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';

	type Props = {
		hex?: string;
		locked?: boolean;
		onCopyHex?: (hex: string) => void;
		onToggleLock?: () => void;
	};

	let {
		hex = '2274a5',
		locked = false,
		onCopyHex = () => {},
		onToggleLock = () => {}
	}: Props = $props();
</script>

<Tooltip.Provider delayDuration={0}>
	<div class="flex h-[600px] gap-2 bg-app-bg p-4">
		<SwatchCard
			{hex}
			index={0}
			total={2}
			{locked}
			dragging={false}
			onRemove={() => {}}
			{onToggleLock}
			{onCopyHex}
			onAdd={() => {}}
			onMove={() => {}}
			onHexChange={() => {}}
			onContrast={() => {}}
			onDragStateChange={() => {}}
		/>
	</div>
</Tooltip.Provider>
