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
	let overflowing = $state(false);
	let settled = $state(false);

	function observeOverflow(scroller: HTMLElement) {
		const rows = scroller.firstElementChild;
		const content = scroller.parentElement;
		if (!rows || !content || !open || maxHeight === undefined) return;
		const cap = maxHeight;
		const rowList = rows;
		const style = getComputedStyle(content);
		const chrome =
			parseFloat(style.paddingTop) +
			parseFloat(style.paddingBottom) +
			parseFloat(style.borderTopWidth) +
			parseFloat(style.borderBottomWidth);
		function update() {
			const doesOverflow = rowList.clientHeight + chrome > cap + 0.5;
			overflowing = doesOverflow;
			fade = doesOverflow ? overflowFade(scroller) : { top: false, bottom: false };
		}
		const observer = new ResizeObserver(() => {
			const height = Math.min(rowList.clientHeight + chrome, cap);
			content.style.setProperty('--option-list-height', `${height}px`);
			update();
		});
		observer.observe(rowList);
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

	// Keep clipping while the list grows or shrinks, then let row shadows bleed
	// past the frame once the open motion has settled.
	function observeContent(contentEl: HTMLElement) {
		settled = false;
		if (!open) return;
		measureNaturalHeight(contentEl);
		const heightAnimation = contentEl
			.getAnimations()
			.find(
				(animation) => (animation as CSSAnimation).animationName === 'motion-option-list-in-height'
			);
		if (!heightAnimation || heightAnimation.playState === 'finished') {
			settled = true;
			return;
		}
		const finish = () => {
			settled = true;
		};
		heightAnimation.addEventListener('finish', finish);
		return () => heightAnimation.removeEventListener('finish', finish);
	}
</script>

<DropdownMenu.Portal>
	<DropdownMenu.Content
		{@attach observeContent}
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
		data-settled={settled ? 'true' : 'false'}
		class={cn(
			'material-option-list z-50 flex motion-option-list flex-col outline-none data-[size=md]:rounded-option-list data-[size=md]:p-2',
			widthClass,
			className
		)}
	>
		{#if maxHeight !== undefined}
			<div
				{@attach observeOverflow}
				data-overflowing={overflowing ? 'true' : 'false'}
				class="material-option-list-scroller min-h-0 [scrollbar-width:none] overscroll-contain"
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
