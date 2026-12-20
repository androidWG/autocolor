<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import {
		menuTriggerBaseClass,
		menuTriggerGlassClass,
		menuTriggerWidthClass,
		menuTriggerTransparentClass,
		menuChevronClass,
		menuChevronOpenClass,
		menuChevronClosedClass
	} from '#lib/ui';
	import { chooseDropdownSide, dropdownListHeight, type DropdownSide } from '#lib/dropdown';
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
		disabled?: boolean;
		class?: string;
	};

	let {
		value,
		options,
		onValueChange,
		triggerLabel,
		menuWidthClass = menuTriggerWidthClass,
		listWidthClass,
		variant = 'glass',
		align = 'start',
		disabled = false,
		class: className = ''
	}: Props = $props();

	let open = $state(false);
	let triggerEl = $state<HTMLButtonElement | null>(null);
	let side = $state<DropdownSide>('bottom');
	let selectedLabel = $derived(options.find((option) => option.value === value)?.label ?? '');
	let triggerClass = $derived(
		[
			menuTriggerBaseClass,
			menuWidthClass,
			variant === 'transparent' ? menuTriggerTransparentClass : menuTriggerGlassClass,
			className
		]
			.filter(Boolean)
			.join(' ')
	);

	function handleOpenChange(next: boolean): void {
		if (next && triggerEl) {
			const rect = triggerEl.getBoundingClientRect();
			side = chooseDropdownSide({
				triggerTop: rect.top,
				triggerBottom: rect.bottom,
				naturalHeight: dropdownListHeight(options.length),
				viewportHeight: window.innerHeight,
				sideOffset: 6
			});
		}
		open = next;
	}
</script>

<DropdownMenu.Root {open} onOpenChange={handleOpenChange}>
	<DropdownMenu.Trigger
		bind:ref={triggerEl}
		class={triggerClass}
		aria-label={`${triggerLabel} ${selectedLabel}`.trim()}
		{disabled}
	>
		<span class="min-w-0 flex-1 truncate text-center">{selectedLabel}</span>
		<ChevronDownIcon
			class={[menuChevronClass, open ? menuChevronOpenClass : menuChevronClosedClass]
				.filter(Boolean)
				.join(' ')}
			strokeWidth={1.8}
			aria-hidden="true"
		/>
	</DropdownMenu.Trigger>
	<OptionList {side} {align} {variant} widthClass={listWidthClass} {open}>
		<DropdownMenu.RadioGroup {value} onValueChange={(next) => onValueChange(String(next))}>
			{#each options as option, index (option.value)}
				<OptionRow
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
