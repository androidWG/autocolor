<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import type { Snippet } from 'svelte';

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
		<Tooltip.Content
			{side}
			{sideOffset}
			role="tooltip"
			class="material-tooltip z-50 inline-flex min-h-7 min-w-[63px] items-center justify-center gap-2.5 overflow-hidden rounded-tooltip px-2.5 py-1 font-sans text-[13px] leading-[18px] font-normal whitespace-nowrap select-none"
		>
			{label}
		</Tooltip.Content>
	</Tooltip.Portal>
</Tooltip.Root>
