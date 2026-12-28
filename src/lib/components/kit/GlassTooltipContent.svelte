<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import type { TooltipSide } from '#lib/ui/tooltip';

	type Props = {
		label: string;
		side?: TooltipSide;
		sideOffset?: number;
	};

	let { label, side = 'top', sideOffset = 8 }: Props = $props();
</script>

<Tooltip.Portal>
	<Tooltip.Content
		{side}
		{sideOffset}
		role="tooltip"
		class="material-tooltip pointer-events-none z-50 inline-flex h-[23px] min-w-[63px] items-center justify-center gap-2.5 overflow-hidden rounded-tooltip px-2.5 py-1.5 font-sans text-[13px] leading-[18px] font-normal whitespace-nowrap select-none"
	>
		{label}
	</Tooltip.Content>
</Tooltip.Portal>
