<script lang="ts">
	import { cn } from '#lib/ui/cn';
	import { setContext, untrack } from 'svelte';
	import type { Snippet } from 'svelte';
	import { overlayToneFor } from '#lib/state/overlay';
	import {
		SURFACE_CONTEXT_KEY,
		getSurfaceContext,
		type SurfaceContextState
	} from '#lib/state/surface';

	type Props = {
		hex: string;
		class?: string;
		children?: Snippet;
	};

	let { hex, class: className = '', children }: Props = $props();
	let tone = $derived(overlayToneFor(hex));

	const parent = untrack(() => ({ ...getSurfaceContext() }));
	const surface = $state<SurfaceContextState>(untrack(() => ({ ...parent, overlayTone: tone })));
	$effect(() => {
		surface.overlayTone = tone;
	});
	setContext(SURFACE_CONTEXT_KEY, surface);
</script>

<div data-overlay-tone={tone} class={cn('text-scheme-ink', className)}>
	{@render children?.()}
</div>
