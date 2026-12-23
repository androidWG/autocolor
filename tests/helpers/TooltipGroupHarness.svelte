<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import LockIcon from '@lucide/svelte/icons/lock';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import GlassTooltipGroup from '#lib/components/kit/GlassTooltipGroup.svelte';
	import IconButton from '#lib/components/kit/IconButton.svelte';
	import type { GlassTooltipPayload } from '#lib/ui/tooltip';

	let { delay = 0 } = $props();
	const tether = Tooltip.createTether<GlassTooltipPayload>();
</script>

<Tooltip.Provider delayDuration={delay}>
	<div class="flex items-center gap-0">
		<IconButton label="First" icon={CopyIcon} tooltipTether={tether} />
		<IconButton label="Second" icon={LockIcon} tooltipTether={tether} />
		<IconButton label="Third" icon={SettingsIcon} tooltipTether={tether} />
	</div>
	<GlassTooltipGroup {tether} />
</Tooltip.Provider>
