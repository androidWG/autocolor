<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import {
		chooseDropdownSide,
		dropdownSmallListHeight,
		visibleDropdownOptions,
		type DropdownSide
	} from '#lib/ui/dropdown';
	import type { OverlayTone } from '#lib/state/overlay';
	import { cn } from '#lib/ui/cn';
	import OptionList from './OptionList.svelte';
	import OptionRow from './OptionRow.svelte';

	type Props = {
		value: string;
		options: readonly { value: string; label: string }[];
		onValueChange: (value: string) => void;
		triggerLabel: string;
		tone?: OverlayTone;
		disabled?: boolean;
		align?: 'start' | 'center' | 'end';
		sideOffset?: number;
		listWidthClass?: string;
		showSelected?: boolean;
		class?: string;
	};

	let {
		value,
		options,
		onValueChange,
		triggerLabel,
		tone,
		disabled = false,
		align = 'center',
		sideOffset = 6,
		listWidthClass = 'min-w-[96px]',
		showSelected = true,
		class: className
	}: Props = $props();

	let open = $state(false);
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let side = $state<DropdownSide>('bottom');
	let selectedLabel = $derived(options.find((option) => option.value === value)?.label ?? '');
	let visibleOptions = $derived(visibleDropdownOptions(options, value, showSelected));

	function handleOpenChange(next: boolean) {
		if (next && triggerEl) {
			const rect = triggerEl.getBoundingClientRect();
			side = chooseDropdownSide({
				triggerTop: rect.top,
				triggerBottom: rect.bottom,
				naturalHeight: dropdownSmallListHeight(visibleOptions.length),
				viewportHeight: window.innerHeight,
				sideOffset
			});
		}
		open = next;
	}
</script>

<DropdownMenu.Root {open} onOpenChange={handleOpenChange}>
	<DropdownMenu.Trigger
		bind:ref={triggerEl}
		class={cn(
			'material-dropdown-small-trigger flex min-w-[67px] shrink-0 items-center font-sans text-[13px] leading-[18px] font-normal outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent focus-visible:outline-solid',
			className
		)}
		aria-label={`${triggerLabel} ${selectedLabel}`.trim()}
		{disabled}
	>
		<span class="flex-1 whitespace-nowrap">{selectedLabel}</span>
		<ChevronDownIcon
			class="shrink-0 menu-chevron"
			size={16}
			data-open={open}
			strokeWidth={2}
			aria-hidden="true"
		/>
	</DropdownMenu.Trigger>
	<OptionList
		{tone}
		{side}
		{align}
		{sideOffset}
		{open}
		maxHeight={dropdownSmallListHeight(5)}
		widthClass={listWidthClass}
	>
		<DropdownMenu.RadioGroup {value} onValueChange={(next) => onValueChange(String(next))}>
			{#each visibleOptions as option, index (option.value)}
				<OptionRow
					value={option.value}
					label={option.label}
					{index}
					count={visibleOptions.length}
					{open}
				/>
			{/each}
		</DropdownMenu.RadioGroup>
	</OptionList>
</DropdownMenu.Root>
