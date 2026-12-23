<script lang="ts">
	import { DropdownMenu } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import { overflowFade } from '#lib/ui/dropdown';
	import type { OverlayTone } from '#lib/state/overlay';
	import { getSurfaceContext } from '#lib/state/surface';
	import { cn } from '#lib/ui/cn';

	type Props = {
		children: Snippet;
		size?: 'md' | 'sm';
		tone?: OverlayTone;
		maxHeight?: number;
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
		size = 'md',
		tone,
		maxHeight,
		variant = 'glass',
		align = 'start',
		side = 'bottom',
		sideOffset = 6,
		widthClass,
		open = true,
		class: className = ''
	}: Props = $props();

	const surface = getSurfaceContext();
	let fade = $state({ top: false, bottom: false });

	function observeOverflow(scroller: HTMLElement) {
		const rows = scroller.firstElementChild;
		const content = scroller.parentElement;
		if (!rows || !content || !open || maxHeight === undefined) return;
		const cap = maxHeight;
		const style = getComputedStyle(content);
		const chrome =
			parseFloat(style.paddingTop) +
			parseFloat(style.paddingBottom) +
			parseFloat(style.borderTopWidth) +
			parseFloat(style.borderBottomWidth);
		function update() {
			fade = overflowFade(scroller);
		}
		const observer = new ResizeObserver(() => {
			const height = Math.min(rows.clientHeight + chrome, cap);
			content.style.setProperty('--option-list-height', `${height}px`);
			update();
		});
		observer.observe(rows);
		observer.observe(scroller);
		scroller.addEventListener('scroll', update);
		return () => {
			observer.disconnect();
			scroller.removeEventListener('scroll', update);
		};
	}

	// The dropdown opens by growing from 0 to its natural height. CSS cannot
	// interpolate to `auto`, so expose the measured border-box height as a variable.
	function measureNaturalHeight(contentEl: HTMLElement) {
		if (!open || maxHeight !== undefined) return;
		const style = getComputedStyle(contentEl);
		const height =
			contentEl.scrollHeight +
			parseFloat(style.borderTopWidth || '0') +
			parseFloat(style.borderBottomWidth || '0');
		contentEl.style.setProperty('--option-list-height', `${height}px`);
	}
</script>

<DropdownMenu.Portal>
	<DropdownMenu.Content
		{@attach measureNaturalHeight}
		{side}
		{align}
		{sideOffset}
		avoidCollisions={false}
		updatePositionStrategy="optimized"
		data-theme={tone === undefined ? surface.theme : undefined}
		data-overlay-tone={tone ?? surface.overlayTone}
		data-size={size}
		data-overflow={maxHeight !== undefined || undefined}
		data-fade-top={maxHeight !== undefined ? fade.top : undefined}
		data-fade-bottom={maxHeight !== undefined ? fade.bottom : undefined}
		style={maxHeight !== undefined ? `max-height:${maxHeight}px` : undefined}
		data-variant={variant}
		data-open={open ? 'true' : 'false'}
		class={cn(
			'material-option-list z-50 flex motion-option-list flex-col overflow-hidden outline-none data-[size=md]:rounded-option-list data-[size=md]:p-2',
			widthClass,
			className
		)}
	>
		{#if maxHeight !== undefined}
			<div
				{@attach observeOverflow}
				class="min-h-0 [scrollbar-width:none] overflow-y-auto overscroll-contain"
			>
				<div class="w-max min-w-full">{@render children()}</div>
			</div>
			<span aria-hidden="true" class="material-option-list-fade" data-fade="top"></span>
			<span aria-hidden="true" class="material-option-list-fade" data-fade="bottom"></span>
		{:else}
			{@render children()}
		{/if}
	</DropdownMenu.Content>
</DropdownMenu.Portal>
