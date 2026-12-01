<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import Icon from './Icon.svelte';
	import type { IconName } from '../icons';
	import {
		toolBaseClass,
		toolLabelClass,
		toolRevealClass,
		toolSizeClass,
		toolSmallSizeClass,
		toolVisibleClass
	} from '../ui';

	type Props = {
		label: string;
		icon: IconName;
		side?: 'left' | 'right';
		class?: string;
		visible?: boolean;
		pressed?: boolean;
		variant?: 'default' | 'remove' | 'chip';
		small?: boolean;
		disabled?: boolean;
		draggable?: boolean | 'true' | 'false';
		ondragstart?: (event: DragEvent) => void;
		ondragend?: (event: DragEvent) => void;
		onclick?: (event: MouseEvent) => void;
		buttonRef?: HTMLButtonElement | null;
	};

	let {
		label,
		icon,
		side = 'right',
		class: extra = '',
		visible = false,
		pressed,
		variant = 'default',
		small = false,
		disabled,
		draggable,
		ondragstart,
		ondragend,
		onclick,
		buttonRef = $bindable(null)
	}: Props = $props();

	let classes = $derived(
		[
			toolBaseClass,
			small ? toolSmallSizeClass : toolSizeClass,
			visible ? toolVisibleClass : toolRevealClass,
			variant === 'remove' ? 'hover:bg-danger/15 hover:text-danger' : '',
			variant === 'chip'
				? 'bg-white/92 text-ink shadow-[0_0_0_1px_rgba(20,20,28,0.14),0_1px_2px_rgba(16,16,24,0.06)] hover:bg-white'
				: '',
			extra
		]
			.filter(Boolean)
			.join(' ')
	);
</script>

<Tooltip.Root>
	<Tooltip.Trigger
		bind:ref={buttonRef}
		class={classes}
		aria-label={label}
		aria-pressed={pressed}
		{disabled}
		{draggable}
		{ondragstart}
		{ondragend}
		{onclick}
	>
		<Icon name={icon} class="block size-[52%]" />
	</Tooltip.Trigger>
	<Tooltip.Portal>
		<Tooltip.Content {side} sideOffset={10} class={toolLabelClass}>
			{label}
		</Tooltip.Content>
	</Tooltip.Portal>
</Tooltip.Root>
