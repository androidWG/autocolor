<script lang="ts">
	import type { Component } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import { cn } from '#lib/ui';

	type Props = {
		label: string;
		icon: Component<{ class?: string; size?: number | string; strokeWidth?: number }>;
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
		icon: Icon,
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
</script>

<Tooltip.Root>
	<Tooltip.Trigger
		bind:ref={buttonRef}
		class={cn(
			'relative grid place-items-center rounded-lg text-tool transition-[opacity,background-color,color,box-shadow] duration-150 ease-out hover:bg-ink/8 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent',
			small ? 'size-7' : 'size-[clamp(30px,calc(29px+5.5cqw),46px)]',
			visible
				? 'opacity-100'
				: 'opacity-0 group-focus-within/swatch:opacity-100 group-hover/swatch:opacity-100 max-[720px]:opacity-100',
			variant === 'remove' && 'hover:bg-danger/15 hover:text-danger',
			variant === 'chip' &&
				'bg-white/92 text-ink shadow-[0_0_0_1px_rgba(20,20,28,0.14),0_1px_2px_rgba(16,16,24,0.06)] hover:bg-white',
			extra
		)}
		aria-label={label}
		aria-pressed={pressed}
		{disabled}
		{draggable}
		{ondragstart}
		{ondragend}
		{onclick}
	>
		<Icon class="block size-[52%]" />
	</Tooltip.Trigger>
	<Tooltip.Portal>
		<Tooltip.Content
			{side}
			sideOffset={10}
			class="material-tooltip z-50 inline-flex min-h-7 min-w-[63px] items-center justify-center gap-2.5 overflow-hidden rounded-tooltip px-2.5 py-1 font-sans text-[13px] leading-[18px] font-normal whitespace-nowrap select-none"
		>
			{label}
		</Tooltip.Content>
	</Tooltip.Portal>
</Tooltip.Root>
