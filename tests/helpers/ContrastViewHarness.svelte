<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import ContrastView from '#lib/components/palette/ContrastView.svelte';
	import SwatchOverlay from '#lib/components/kit/SwatchOverlay.svelte';
	import SwatchSurface from '#lib/components/palette/SwatchSurface.svelte';
	import type { ContrastSwatchView } from '#lib/palette/contrast';

	type Props = {
		model: ContrastSwatchView;
		hex?: string;
		colourName?: string;
		theme?: 'light' | 'dark';
		onCopyHex?: (hex: string) => void;
	};

	let {
		model,
		hex = model.backgroundHex,
		colourName = 'Colour name',
		theme = 'light',
		onCopyHex = () => {}
	}: Props = $props();
</script>

<Tooltip.Provider delayDuration={0}>
	<div class="bg-app-bg p-4" data-theme={theme}>
		<div class="h-[774px] w-[250px]">
			<SwatchSurface hex={model.backgroundHex} class="size-full">
				<SwatchOverlay hex={model.backgroundHex} class="size-full">
					<ContrastView {model} {hex} {colourName} {onCopyHex} />
				</SwatchOverlay>
			</SwatchSurface>
		</div>
	</div>
</Tooltip.Provider>
