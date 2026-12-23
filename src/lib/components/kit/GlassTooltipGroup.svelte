<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import type { GlassTooltipPayload, GlassTooltipTether } from '#lib/ui/tooltip';
	import GlassTooltipContent from './GlassTooltipContent.svelte';

	type Props = {
		tether: GlassTooltipTether;
	};

	let { tether }: Props = $props();
</script>

<Tooltip.Root {tether} disableHoverableContent>
	{#snippet children({ payload })}
		{#if payload}
			{@const data = payload as GlassTooltipPayload}
			<GlassTooltipContent label={data.label} side={data.side} sideOffset={data.sideOffset} />
		{/if}
	{/snippet}
</Tooltip.Root>
