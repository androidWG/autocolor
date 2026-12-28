<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import IconButton from '#lib/components/kit/IconButton.svelte';
	import type { OverlayTone } from '#lib/state/overlay';
	import type { AppTheme } from '#lib/state/theme';

	type Props = {
		label?: string;
		variant?: 'transparent' | 'glass';
		size?: 'md' | 'sm' | 'xs';
		pressed?: boolean;
		disabled?: boolean;
		theme?: AppTheme;
		overlayTone?: OverlayTone;
		onclick?: (event: MouseEvent) => void;
	};

	let {
		label = 'Settings',
		variant = 'transparent',
		size = 'md',
		pressed,
		disabled = false,
		theme,
		overlayTone,
		onclick
	}: Props = $props();
</script>

<Tooltip.Provider delayDuration={0}>
	<div data-theme={theme} class="inline-flex bg-app-bg p-6">
		<div data-overlay-tone={overlayTone} class="inline-flex items-center justify-center">
			<IconButton {label} icon={SettingsIcon} {variant} {size} {pressed} {disabled} {onclick} />
		</div>
	</div>
</Tooltip.Provider>
