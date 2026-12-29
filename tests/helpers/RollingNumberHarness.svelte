<script lang="ts">
	import RollingNumber from '#lib/components/kit/RollingNumber.svelte';
	import type { RollingAlign } from '#lib/ui/rolling-number';

	type Props = {
		value?: string | number;
		speed?: number;
		duration?: number;
		bounce?: number;
		stagger?: number;
		motionBlur?: boolean;
		blurAmount?: number;
		edgeFade?: number;
		preservesTypedPrefix?: boolean;
		animated?: boolean;
		align?: RollingAlign;
		size?: number;
		lineHeight?: number;
		color?: string;
		fontFamily?: string;
		fontWeight?: number | string;
		scramble?: string;
		locale?: string;
		class?: string;
		wrapClass?: string;
		wrapStyle?: string;
		theme?: 'light' | 'dark';
		overlayTone?: 'light' | 'dark';
		onRollingChange?: (moving: boolean) => void;
	};

	let {
		value = '2274A5',
		speed = undefined,
		duration = undefined,
		bounce = undefined,
		stagger = undefined,
		motionBlur = undefined,
		blurAmount = undefined,
		edgeFade = undefined,
		preservesTypedPrefix = undefined,
		animated = undefined,
		align = undefined,
		size = undefined,
		lineHeight = undefined,
		color = undefined,
		fontFamily = undefined,
		fontWeight = undefined,
		scramble = undefined,
		locale = undefined,
		class: className = undefined,
		wrapClass = 'text-scheme-ink font-mono text-[24px] leading-[28px] font-bold uppercase',
		wrapStyle = undefined,
		theme = undefined,
		overlayTone = undefined,
		onRollingChange = undefined
	}: Props = $props();
</script>

<div data-theme={theme} data-overlay-tone={overlayTone} class={wrapClass} style={wrapStyle}>
	<RollingNumber
		{value}
		{speed}
		{duration}
		{bounce}
		{stagger}
		{motionBlur}
		{blurAmount}
		{edgeFade}
		{preservesTypedPrefix}
		{animated}
		{align}
		{size}
		{lineHeight}
		{color}
		{fontFamily}
		{fontWeight}
		{scramble}
		{locale}
		class={className}
		{onRollingChange}
	/>
</div>
