<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import { glassTooltipClass } from '#lib/ui';

	type Props = {
		label: string;
		trigger: Snippet<[Record<string, unknown>]>;
		side?: 'top' | 'right' | 'bottom' | 'left';
		sideOffset?: number;
		disabled?: boolean;
	};

	let { label, trigger, side = 'top', sideOffset = 8, disabled = false }: Props = $props();
</script>

<Tooltip.Root {disabled}>
	<Tooltip.Trigger>
		{#snippet child({ props })}
			{@render trigger(props)}
		{/snippet}
	</Tooltip.Trigger>
	<Tooltip.Portal>
		<Tooltip.Content {side} {sideOffset} role="tooltip" class={glassTooltipClass}>
			{label}
		</Tooltip.Content>
	</Tooltip.Portal>
</Tooltip.Root>
