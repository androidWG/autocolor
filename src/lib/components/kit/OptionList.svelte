<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import { getSurfaceContext } from '#lib/surface';
	import { optionListGlassClass, optionListTransparentClass, optionListWidthClass } from '#lib/ui';

	type Props = {
		children: Snippet;
		variant?: 'glass' | 'transparent';
		align?: 'start' | 'center' | 'end';
		side?: 'top' | 'bottom';
		sideOffset?: number;
		widthClass?: string;
		open?: boolean;
		class?: string;
	};

	let {
		children,
		variant = 'glass',
		align = 'start',
		side = 'bottom',
		sideOffset = 6,
		widthClass = optionListWidthClass,
		open = true,
		class: className = ''
	}: Props = $props();

	const surface = getSurfaceContext();
	let contentEl = $state<HTMLElement | null>(null);

	// The dropdown opens by growing from 0 to its natural height. CSS cannot
	// interpolate to `auto`, so expose the measured border-box height as a variable.
	$effect(() => {
		if (!contentEl || !open) return;
		const style = getComputedStyle(contentEl);
		const height =
			contentEl.scrollHeight +
			parseFloat(style.borderTopWidth || '0') +
			parseFloat(style.borderBottomWidth || '0');
		contentEl.style.setProperty('--option-list-height', `${height}px`);
	});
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
		bind:ref={contentEl}
		{side}
		{align}
		{sideOffset}
		avoidCollisions={false}
		updatePositionStrategy="optimized"
		data-theme={surface.theme}
		data-overlay-tone={surface.overlayTone}
		class={classes}
	>
		{@render children()}
	</DropdownMenu.Content>
</DropdownMenu.Portal>
