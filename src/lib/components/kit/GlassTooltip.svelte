<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import type { GlassTooltipTether, TooltipSide } from '#lib/ui/tooltip';
	import GlassTooltipContent from './GlassTooltipContent.svelte';

	type Props = {
		label: string;
		trigger: Snippet<[Record<string, unknown>]>;
		side?: TooltipSide;
		sideOffset?: number;
		disabled?: boolean;
		tether?: GlassTooltipTether;
	};

	let { label, trigger, side = 'top', sideOffset = 8, disabled = false, tether }: Props = $props();

	let payload = $derived({ label, side, sideOffset });
</script>

{#if tether}
	<Tooltip.Trigger {tether} {payload} {disabled}>
		{#snippet child({ props })}
			{@render trigger(props)}
		{/snippet}
	</Tooltip.Trigger>
{:else}
	<Tooltip.Root {disabled} disableHoverableContent>
		<Tooltip.Trigger {disabled}>
			{#snippet child({ props })}
				{@render trigger(props)}
			{/snippet}
		</Tooltip.Trigger>
		<GlassTooltipContent {label} {side} {sideOffset} />
	</Tooltip.Root>
{/if}
