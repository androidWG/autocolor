<script lang="ts">
	import ColorCode from '#lib/components/kit/ColorCode.svelte';
	import type { OverlayTone } from '#lib/state/overlay';
	import type { AppTheme } from '#lib/state/theme';

	type Props = {
		hex?: string;
		variant?: 'glass' | 'transparent';
		theme?: AppTheme;
		overlayTone?: OverlayTone;
	};

	let { hex = '2274a5', variant = 'glass', theme, overlayTone }: Props = $props();
</script>

<div data-theme={theme} class="inline-flex bg-app-bg p-6">
	<div data-overlay-tone={overlayTone} class="inline-flex items-center justify-center">
		<ColorCode {hex} {variant} />
	</div>
</div>
