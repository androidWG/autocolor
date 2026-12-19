<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import {
		iconButtonBaseClass,
		iconButtonGlassClass,
		iconButtonMdClass,
		iconButtonSmClass,
		iconButtonTransparentClass
	} from '#lib/ui';
	import GlassTooltip from './GlassTooltip.svelte';

	type Props = {
		label: string;
		icon: LucideIcon;
		variant?: 'transparent' | 'glass';
		size?: 'md' | 'sm';
		pressed?: boolean;
		disabled?: boolean;
		tooltipSide?: 'top' | 'right' | 'bottom' | 'left';
		class?: string;
		onclick?: (event: MouseEvent) => void;
	};

	let {
		label,
		icon: Icon,
		variant = 'transparent',
		size = 'md',
		pressed,
		disabled = false,
		tooltipSide = 'top',
		class: className = '',
		onclick
	}: Props = $props();

	let classes = $derived(
		[
			iconButtonBaseClass,
			variant === 'glass' ? iconButtonGlassClass : iconButtonTransparentClass,
			size === 'sm' ? iconButtonSmClass : iconButtonMdClass,
			className
		]
			.filter(Boolean)
			.join(' ')
	);
	// The design's 26/20px icon boxes include internal glyph padding (the drawn glyph
	// is ~22/17px). Lucide glyphs fill more of their 24px viewBox, so render them at
	// 24/18px to keep the same visual inset inside the 46/36px button.
	let iconSize = $derived(size === 'sm' ? 18 : 24);
</script>

<GlassTooltip {label} side={tooltipSide} {disabled}>
	{#snippet trigger(triggerProps)}
		<button
			{...triggerProps}
			type="button"
			class={classes}
			aria-label={label}
			aria-pressed={pressed}
			{disabled}
			{onclick}
		>
			<Icon size={iconSize} strokeWidth={2} aria-hidden="true" />
		</button>
	{/snippet}
</GlassTooltip>
