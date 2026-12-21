<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import IconButton from '#lib/components/kit/IconButton.svelte';
	import SettingsIcon from '@lucide/svelte/icons/settings';

	let { label = 'Settings', delay = 0 }: { label?: string; delay?: number } = $props();
	let delayDuration = $derived(delay > 0 ? delay : 0);
</script>

<Tooltip.Provider {delayDuration}>
	<IconButton {label} icon={SettingsIcon} />
</Tooltip.Provider>
