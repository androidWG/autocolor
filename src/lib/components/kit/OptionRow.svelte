<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import CheckIcon from '@lucide/svelte/icons/check';
	import { optionRowClass } from '#lib/ui';

	type Props = {
		value: string;
		label: string;
	};

	let { value, label }: Props = $props();
</script>

<DropdownMenu.RadioItem {value} class={optionRowClass}>
	{#snippet children({ checked })}
		{#if checked}
			<CheckIcon class="size-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
		{/if}
		<span class="min-w-0 flex-1 whitespace-nowrap">{label}</span>
	{/snippet}
</DropdownMenu.RadioItem>
