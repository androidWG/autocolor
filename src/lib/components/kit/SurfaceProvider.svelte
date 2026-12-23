<script lang="ts">
	import { setContext, untrack } from 'svelte';
	import type { Snippet } from 'svelte';
	import type { OverlayTone } from '#lib/state/overlay';
	import { SURFACE_CONTEXT_KEY, type SurfaceContextState } from '#lib/state/surface';
	import type { AppTheme } from '#lib/state/theme';

	type Props = {
		theme?: AppTheme;
		overlayTone?: OverlayTone;
		class?: string;
		children: Snippet;
	};

	let { theme, overlayTone, class: className = '', children }: Props = $props();

	const surface = $state<SurfaceContextState>(untrack(() => ({ theme, overlayTone })));
	$effect(() => {
		surface.theme = theme;
		surface.overlayTone = overlayTone;
	});
	setContext(SURFACE_CONTEXT_KEY, surface);
</script>

<div data-theme={theme} data-overlay-tone={overlayTone} class={className}>
	{@render children()}
</div>
