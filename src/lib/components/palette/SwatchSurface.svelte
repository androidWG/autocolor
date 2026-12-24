<script lang="ts">
	import { cn } from '#lib/ui/cn';
	import { untrack } from 'svelte';
	import { Spring, prefersReducedMotion as mediaPrefersReducedMotion } from 'svelte/motion';
	import { formatHex } from '#lib/color/color';
	import { forcedReducedMotion, springOptions } from '#lib/ui/motion';
	import {
		SWATCH_BOTTOM_RADIUS,
		SWATCH_NOTCH_DEPTH,
		SWATCH_NOTCH_RADIUS,
		SWATCH_NOTCH_WIDTH,
		SWATCH_TOP_RADIUS,
		swatchPath
	} from '#lib/ui/notch';
	import type { Snippet } from 'svelte';

	type Props = {
		hex: string;
		notchOpen?: boolean;
		notchWidth?: number;
		notchDepth?: number;
		notchRadius?: number;
		topRadius?: number;
		bottomRadius?: number;
		class?: string;
		surfaceClass?: string;
		children?: Snippet;
	};

	let {
		hex,
		notchOpen = false,
		notchWidth = SWATCH_NOTCH_WIDTH.medium,
		notchDepth = SWATCH_NOTCH_DEPTH,
		notchRadius = SWATCH_NOTCH_RADIUS,
		topRadius = SWATCH_TOP_RADIUS,
		bottomRadius = SWATCH_BOTTOM_RADIUS,
		class: className = '',
		surfaceClass = '',
		children
	}: Props = $props();

	let boxWidth = $state(0);
	let boxHeight = $state(0);

	const options = springOptions('notch');
	const depthSpring = new Spring(
		untrack(() => (notchOpen ? notchDepth : 0)),
		options
	);
	const widthSpring = new Spring(
		untrack(() => notchWidth),
		options
	);

	let initialised = false;
	$effect(() => {
		const targetDepth = notchOpen ? notchDepth : 0;
		const targetWidth = notchWidth;
		if (!initialised) {
			initialised = true;
			void depthSpring.set(targetDepth, { instant: true });
			void widthSpring.set(targetWidth, { instant: true });
			return;
		}
		const instant = mediaPrefersReducedMotion.current || forcedReducedMotion();
		void depthSpring.set(targetDepth, { instant });
		void widthSpring.set(targetWidth, { instant });
	});

	let fill = $derived(formatHex(hex));
	let path = $derived(
		swatchPath({
			width: boxWidth,
			height: boxHeight,
			topRadius,
			bottomRadius,
			notchWidth: widthSpring.current,
			notchDepth: depthSpring.current,
			notchRadius
		})
	);
	let rootClass = $derived(cn('relative', className));
</script>

<div bind:clientWidth={boxWidth} bind:clientHeight={boxHeight} class={rootClass}>
	<svg
		class={cn('pointer-events-none absolute inset-0 size-full', surfaceClass)}
		viewBox="0 0 {Math.max(boxWidth, 1)} {Math.max(boxHeight, 1)}"
		aria-hidden="true"
		focusable="false"
	>
		<path d={path} {fill} />
	</svg>
	{#if children}
		<div class="relative z-10 size-full">
			{@render children()}
		</div>
	{/if}
</div>
