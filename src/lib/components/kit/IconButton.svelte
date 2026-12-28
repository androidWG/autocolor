<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import { cn } from '#lib/ui/cn';
	import type { GlassTooltipTether, TooltipSide } from '#lib/ui/tooltip';
	import GlassTooltip from './GlassTooltip.svelte';

	type Props = {
		label: string;
		icon: LucideIcon;
		variant?: 'transparent' | 'glass';
		size?: 'md' | 'sm' | 'xs';
		pressed?: boolean;
		disabled?: boolean;
		tooltipSide?: TooltipSide;
		tooltipTether?: GlassTooltipTether;
		class?: string;
		draggable?: boolean | 'true' | 'false';
		buttonRef?: HTMLButtonElement | null;
		onclick?: (event: MouseEvent) => void;
		ondragstart?: (event: DragEvent) => void;
		ondragend?: (event: DragEvent) => void;
	};

	let {
		label,
		icon: Icon,
		variant = 'transparent',
		size = 'md',
		pressed,
		disabled = false,
		tooltipSide = 'top',
		tooltipTether,
		class: className = '',
		draggable,
		buttonRef = $bindable(null),
		onclick,
		ondragstart,
		ondragend
	}: Props = $props();

	// The design's icon boxes include internal glyph padding; Lucide glyphs fill
	// more of their 24px viewBox, so render them slightly smaller than the box.
	let iconSize = $derived({ md: 24, sm: 18, xs: 12 }[size]);
</script>

<GlassTooltip {label} side={tooltipSide} {disabled} tether={tooltipTether}>
	{#snippet trigger(triggerProps)}
		<button
			{...triggerProps}
			bind:this={buttonRef}
			type="button"
			class={cn(
				'material-icon-button relative grid shrink-0 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent focus-visible:outline-solid',
				className
			)}
			data-variant={variant}
			data-size={size}
			aria-label={label}
			aria-pressed={pressed}
			{disabled}
			{draggable}
			{onclick}
			{ondragstart}
			{ondragend}
		>
			<Icon size={iconSize} strokeWidth={2} aria-hidden="true" />
		</button>
	{/snippet}
</GlassTooltip>
