<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import type { ComponentProps } from 'svelte';
	import Navigation from '#lib/components/shell/Navigation.svelte';

	let props: ComponentProps<typeof Navigation> = $props();
</script>

<Tooltip.Provider delayDuration={0}>
	<Navigation {...props} />
</Tooltip.Provider>
