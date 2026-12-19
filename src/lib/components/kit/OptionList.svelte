<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import { getSurfaceContext } from '#lib/surface';
	import { optionListGlassClass, optionListTransparentClass, optionListWidthClass } from '#lib/ui';

	type Props = {
		children: Snippet;
		variant?: 'glass' | 'transparent';
		align?: 'start' | 'center' | 'end';
		sideOffset?: number;
		widthClass?: string;
		class?: string;
	};

	let {
		children,
		variant = 'glass',
		align = 'start',
		sideOffset = 6,
		widthClass = optionListWidthClass,
		class: className = ''
	}: Props = $props();

	const surface = getSurfaceContext();
	let classes = $derived(
		[
			variant === 'transparent' ? optionListTransparentClass : optionListGlassClass,
			widthClass,
			className
		]
			.filter(Boolean)
			.join(' ')
	);
</script>

<DropdownMenu.Portal>
	<DropdownMenu.Content
		{align}
		{sideOffset}
		data-theme={surface.theme}
		data-overlay-tone={surface.overlayTone}
		class={classes}
	>
		{@render children()}
	</DropdownMenu.Content>
</DropdownMenu.Portal>
