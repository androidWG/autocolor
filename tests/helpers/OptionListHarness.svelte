<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import OptionList from '#lib/components/kit/OptionList.svelte';
	import OptionRow from '#lib/components/kit/OptionRow.svelte';

	let {
		size,
		maxHeight,
		count = 6
	}: { size: 'sm' | 'md'; maxHeight: number; count?: number } = $props();
	let open = $state(false);
	let selected = $state('A');
	let options = $derived('ABCDEF'.slice(0, Math.max(0, count)));
</script>

<DropdownMenu.Root bind:open>
	<DropdownMenu.Trigger>Choose</DropdownMenu.Trigger>
	<OptionList {size} {maxHeight} {open}>
		<DropdownMenu.RadioGroup bind:value={selected}>
			{#each options as option, index (option)}
				<OptionRow value={option} label={option} {size} {open} {index} count={options.length} />
			{/each}
		</DropdownMenu.RadioGroup>
	</OptionList>
</DropdownMenu.Root>
