<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import { untrack } from 'svelte';
	import OptionList from '#lib/components/kit/OptionList.svelte';
	import OptionRow from '#lib/components/kit/OptionRow.svelte';
	import type { OverlayTone } from '#lib/state/overlay';

	let {
		size,
		maxHeight,
		count = 6,
		tone,
		variant = 'glass',
		disabled = [],
		initialValue = 'A'
	}: {
		size: 'sm' | 'md';
		maxHeight: number;
		count?: number;
		tone?: OverlayTone;
		variant?: 'glass' | 'transparent';
		disabled?: readonly string[];
		initialValue?: string;
	} = $props();
	let open = $state(false);
	let selected = $state(untrack(() => initialValue));
	let options = $derived('ABCDEF'.slice(0, Math.max(0, count)));
</script>

<DropdownMenu.Root bind:open>
	<DropdownMenu.Trigger>Choose</DropdownMenu.Trigger>
	<OptionList {size} {maxHeight} {tone} {variant} {open}>
		<DropdownMenu.RadioGroup bind:value={selected}>
			{#each options as option, index (option)}
				<OptionRow
					value={option}
					label={option}
					{size}
					{open}
					{index}
					count={options.length}
					disabled={disabled.includes(option)}
				/>
			{/each}
		</DropdownMenu.RadioGroup>
	</OptionList>
</DropdownMenu.Root>
