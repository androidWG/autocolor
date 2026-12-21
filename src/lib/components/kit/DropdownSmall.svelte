<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import { chooseDropdownSide, dropdownSmallListHeight, type DropdownSide } from '#lib/dropdown';
	import type { OverlayTone } from '#lib/overlay';
	import { getSurfaceContext } from '#lib/surface';
	import { cn } from '#lib/ui';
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
		class?: string;
	};

	let {
		value,
		options,
		onValueChange,
		triggerLabel,
		tone,
		disabled = false,
		align = 'start',
		sideOffset = 6,
		listWidthClass = 'min-w-[57px]',
		class: className
	}: Props = $props();

	const surface = getSurfaceContext();
	let open = $state(false);
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let side = $state<DropdownSide>('bottom');
	let selectedLabel = $derived(options.find((option) => option.value === value)?.label ?? '');

	function handleOpenChange(next: boolean) {
		if (next && triggerEl) {
			const rect = triggerEl.getBoundingClientRect();
			side = chooseDropdownSide({
				triggerTop: rect.top,
				triggerBottom: rect.bottom,
				naturalHeight: dropdownSmallListHeight(options.length),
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
			'material-dropdown-small-trigger flex min-w-[52px] shrink-0 items-center font-display text-[11px] leading-3 font-bold outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent',
			className
		)}
		data-overlay-tone={tone ?? surface.overlayTone}
		aria-label={`${triggerLabel} ${selectedLabel}`.trim()}
		{disabled}
	>
		<span class="flex-1 whitespace-nowrap">{selectedLabel}</span>
		<ChevronDownIcon
			class="shrink-0 menu-chevron"
			size={14}
			data-open={open}
			strokeWidth={2}
			aria-hidden="true"
		/>
	</DropdownMenu.Trigger>
	<OptionList
		size="sm"
		{tone}
		{side}
		{align}
		{sideOffset}
		{open}
		maxHeight={dropdownSmallListHeight(5)}
		widthClass={listWidthClass}
	>
		<DropdownMenu.RadioGroup {value} onValueChange={(next) => onValueChange(String(next))}>
			{#each options as option, index (option.value)}
				<OptionRow
					size="sm"
					value={option.value}
					label={option.label}
					{index}
					count={options.length}
					{open}
				/>
			{/each}
		</DropdownMenu.RadioGroup>
	</OptionList>
</DropdownMenu.Root>
