<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import {
		menuTriggerBaseClass,
		menuTriggerGlassClass,
		menuTriggerWidthClass,
		menuTriggerTransparentClass
	} from '#lib/ui';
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
</script>

<DropdownMenu.Root bind:open>
	<DropdownMenu.Trigger
		class={triggerClass}
		aria-label={`${triggerLabel} ${selectedLabel}`.trim()}
		{disabled}
	>
		<span class="min-w-0 flex-1 truncate text-center">{selectedLabel}</span>
		<ChevronDownIcon
			class={[
				'size-6 shrink-0 transition-transform duration-150 ease-out',
				open ? 'rotate-180' : ''
			]
				.filter(Boolean)
				.join(' ')}
			strokeWidth={1.8}
			aria-hidden="true"
		/>
	</DropdownMenu.Trigger>
	<OptionList {align} {variant} widthClass={listWidthClass}>
		<DropdownMenu.RadioGroup {value} onValueChange={(next) => onValueChange(String(next))}>
			{#each options as option (option.value)}
				<OptionRow value={option.value} label={option.label} />
			{/each}
		</DropdownMenu.RadioGroup>
	</OptionList>
</DropdownMenu.Root>
