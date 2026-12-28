<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import IconButton from '#lib/components/kit/IconButton.svelte';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import type { OverlayTone } from '#lib/state/overlay';
	import type { AppTheme } from '#lib/state/theme';
	import type { TooltipSide } from '#lib/ui/tooltip';

	type Props = {
		label?: string;
		delay?: number;
		side?: TooltipSide;
		theme?: AppTheme;
		tone?: OverlayTone;
	};

	let { label = 'Settings', delay = 0, side = 'top', theme, tone }: Props = $props();
	let delayDuration = $derived(delay > 0 ? delay : 0);
</script>

<Tooltip.Provider {delayDuration}>
	<div
		class="flex min-h-[420px] w-full items-center justify-center p-24"
		data-theme={theme}
		data-overlay-tone={tone}
	>
		<IconButton {label} icon={SettingsIcon} tooltipSide={side} />
	</div>
</Tooltip.Provider>
