<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import CheckIcon from '@lucide/svelte/icons/check';
	import { dropdownRowCloseDelay, dropdownRowDelay } from '#lib/motion';
	import { cn } from '#lib/ui';

	type Props = {
		value: string;
		label: string;
		index?: number;
		count?: number;
		open?: boolean;
	};

	let { value, label, index = 0, count = 1, open = true }: Props = $props();
	let motionStyle = $derived(
		`--option-row-open-delay:${dropdownRowDelay(index, count)}ms;--option-row-close-delay:${dropdownRowCloseDelay(index, count)}ms`
	);
</script>

<DropdownMenu.RadioItem {value}>
	{#snippet child({ props, checked })}
		<div
			{...props}
			data-state={open ? 'open' : 'closed'}
			data-checked={checked ? 'true' : 'false'}
			class={cn(
				'material-option-row flex h-[34px] w-full motion-option-row cursor-default items-center justify-end gap-2 rounded-control px-3 py-2 text-left font-sans text-[13px] leading-[18px] font-normal outline-none select-none'
			)}
			style={motionStyle}
		>
			{#if checked}
				<CheckIcon class="size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
			{/if}
			<span class="min-w-0 flex-1 whitespace-nowrap">{label}</span>
		</div>
	{/snippet}
</DropdownMenu.RadioItem>
