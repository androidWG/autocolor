<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import CheckIcon from '@lucide/svelte/icons/check';
	import { dropdownRowCloseDelay, dropdownRowDelay } from '#lib/ui/motion';
	import { cn } from '#lib/ui/cn';

	type Props = {
		value: string;
		label: string;
		index?: number;
		count?: number;
		open?: boolean;
		size?: 'md' | 'sm';
		disabled?: boolean;
	};

	let {
		value,
		label,
		index = 0,
		count = 1,
		open = true,
		size = 'md',
		disabled = false
	}: Props = $props();
	let motionStyle = $derived(
		`--option-row-open-delay:${dropdownRowDelay(index, count)}ms;--option-row-close-delay:${dropdownRowCloseDelay(index, count)}ms`
	);
</script>

<DropdownMenu.RadioItem {value} {disabled}>
	{#snippet child({ props, checked })}
		<div
			{...props}
			data-size={size}
			data-open={open ? 'true' : 'false'}
			class={cn(
				'material-option-row flex h-[34px] w-full motion-option-row items-center justify-end gap-2 rounded-control px-3 py-2 text-left font-sans text-[13px] leading-[18px] font-normal outline-none select-none',
				'data-[size=sm]:h-[26px] data-[size=sm]:px-2 data-[size=sm]:py-1 data-[size=sm]:font-display data-[size=sm]:text-[11px] data-[size=sm]:leading-3 data-[size=sm]:[&>svg]:size-3.5'
			)}
			style={motionStyle}
		>
			{#if checked}
				<CheckIcon class="size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
			{/if}
			<span class="min-w-0 flex-1 whitespace-nowrap data-[size=sm]:min-w-max" data-size={size}>
				{label}
			</span>
		</div>
	{/snippet}
</DropdownMenu.RadioItem>
