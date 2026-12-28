<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import AddColorBubble from '#lib/components/palette/AddColorBubble.svelte';

	type Props = {
		revealed?: boolean;
		theme?: 'light' | 'dark';
		onAdd?: () => void;
	};

	let { revealed = false, theme = 'light', onAdd = () => {} }: Props = $props();
</script>

<Tooltip.Provider delayDuration={0}>
	<div class="flex bg-app-bg p-4" data-theme={theme}>
		<div class="relative h-[400px] w-[120px]" data-add-bubble-host>
			<AddColorBubble {revealed} {onAdd} />
		</div>
	</div>
</Tooltip.Provider>
