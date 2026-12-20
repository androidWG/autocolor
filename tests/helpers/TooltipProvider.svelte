<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import IconButton from '#lib/components/kit/IconButton.svelte';
	import SettingsIcon from '@lucide/svelte/icons/settings';

	let { label = 'Settings' } = $props();
</script>

<Tooltip.Provider delayDuration={0}>
	<IconButton {label} icon={SettingsIcon} />
</Tooltip.Provider>
