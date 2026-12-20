<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import Navigation from '#lib/components/shell/Navigation.svelte';

	let {
		mode = 'default' as 'default' | 'contrast' | 'colorblind' | 'tweak',
		onColorblindTypeChange = undefined as ((type: string) => void) | undefined
	} = $props();
</script>

<Tooltip.Provider delayDuration={0}>
	<Navigation {mode} {onColorblindTypeChange} />
</Tooltip.Provider>
