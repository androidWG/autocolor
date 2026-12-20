<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import CheckIcon from '@lucide/svelte/icons/check';
	import { dropdownRowCloseDelay, dropdownRowDelay } from '#lib/motion';
	import { optionRowClass, optionRowInMotionClass, optionRowOutMotionClass } from '#lib/ui';

	type Props = {
		value: string;
		label: string;
		index?: number;
		count?: number;
		open?: boolean;
	};

	let { value, label, index = 0, count = 1, open = true }: Props = $props();
	let motionClass = $derived(open ? optionRowInMotionClass : optionRowOutMotionClass);
	let motionStyle = $derived(
		`--option-row-open-delay:${dropdownRowDelay(index, count)}ms;--option-row-close-delay:${dropdownRowCloseDelay(index, count)}ms`
	);
</script>

<DropdownMenu.RadioItem {value} class={[optionRowClass, motionClass].join(' ')} style={motionStyle}>
	{#snippet children({ checked })}
		{#if checked}
			<CheckIcon class="size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
		{/if}
		<span class="min-w-0 flex-1 whitespace-nowrap">{label}</span>
	{/snippet}
</DropdownMenu.RadioItem>
