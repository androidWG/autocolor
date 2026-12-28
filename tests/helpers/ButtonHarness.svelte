<script lang="ts">
	import Button from '#lib/components/kit/Button.svelte';
	import type { OverlayTone } from '#lib/state/overlay';
	import type { AppTheme } from '#lib/state/theme';

	type Props = {
		label?: string;
		variant?: 'filled' | 'clear';
		tone?: 'neutral' | 'danger';
		disabled?: boolean;
		theme?: AppTheme;
		overlayTone?: OverlayTone;
		onclick?: (event: MouseEvent) => void;
	};

	let {
		label = 'Action',
		variant = 'filled',
		tone = 'neutral',
		disabled = false,
		theme,
		overlayTone,
		onclick
	}: Props = $props();
</script>

<div data-theme={theme} class="inline-flex bg-app-bg p-6">
	<div data-overlay-tone={overlayTone} class="inline-flex items-center justify-center">
		<Button {variant} {tone} {disabled} {onclick}>{label}</Button>
	</div>
</div>
