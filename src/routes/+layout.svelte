<script lang="ts">
	import { onMount } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import { loadPersistedState } from '#lib/state';
	import { initAppTheme } from '#lib/state/theme';
	import { TOOLTIP_DELAY_MS } from '#lib/ui/tooltip';
	import './layout.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		document.documentElement.lang = getLocale();
		const stored = loadPersistedState().state;
		return initAppTheme(stored?.theme ?? 'system');
	});
</script>

<svelte:head>
	<title>autocolor</title>
	<meta name="description" content={m.app_description()} />
</svelte:head>

<Tooltip.Provider delayDuration={TOOLTIP_DELAY_MS} disableHoverableContent>
	{@render children()}
</Tooltip.Provider>
