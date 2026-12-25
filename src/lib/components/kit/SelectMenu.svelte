<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import {
		chooseDropdownSide,
		dropdownListHeight,
		visibleDropdownOptions,
		type DropdownSide
	} from '#lib/ui/dropdown';
	import { cn } from '#lib/ui/cn';
	import OptionList from './OptionList.svelte';
	import OptionRow from './OptionRow.svelte';

	export type SelectOption = {
		value: string;
		label: string;
	};

	type Props = {
		value: string;
		options: readonly SelectOption[];
		onValueChange: (value: string) => void;
		triggerLabel: string;
		menuWidthClass?: string;
		listWidthClass?: string;
		variant?: 'glass' | 'transparent';
		align?: 'start' | 'center' | 'end';
		sideOffset?: number;
		disabled?: boolean;
		showSelected?: boolean;
		class?: string;
	};

	let {
		value,
		options,
		onValueChange,
		triggerLabel,
		menuWidthClass,
		listWidthClass,
		variant = 'glass',
		align = 'start',
		sideOffset = 6,
		disabled = false,
		showSelected = true,
		class: className = ''
	}: Props = $props();

	let open = $state(false);
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let side = $state<DropdownSide>('bottom');
	let selectedLabel = $derived(options.find((option) => option.value === value)?.label ?? '');
	let visibleOptions = $derived(visibleDropdownOptions(options, value, showSelected));

	function handleOpenChange(next: boolean): void {
		if (next && triggerEl) {
			const rect = triggerEl.getBoundingClientRect();
			side = chooseDropdownSide({
				triggerTop: rect.top,
				triggerBottom: rect.bottom,
				naturalHeight: dropdownListHeight(visibleOptions.length),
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
			'material-trigger group flex h-[46px] shrink-0 items-center gap-2 rounded-trigger py-2.5 pr-3 pl-3.5 font-sans text-[14px] leading-[16px] font-normal outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent focus-visible:outline-solid',
			menuWidthClass,
			className
		)}
		data-variant={variant}
		aria-label={`${triggerLabel} ${selectedLabel}`.trim()}
		{disabled}
	>
		<span class="min-w-0 flex-1 truncate text-center">{selectedLabel}</span>
		<ChevronDownIcon
			class="size-6 shrink-0 menu-chevron"
			data-open={open ? 'true' : 'false'}
			strokeWidth={1.8}
			aria-hidden="true"
		/>
	</DropdownMenu.Trigger>
	<OptionList {side} {align} {variant} {sideOffset} widthClass={listWidthClass} {open}>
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
