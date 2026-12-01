<script lang="ts">
	import { onMount } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import { m } from '#lib/paraglide/messages.js';
	import { getLocale } from '#lib/paraglide/runtime.js';
	import './layout.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	onMount(() => {
		document.documentElement.lang = getLocale();
	});
</script>

<svelte:head>
	<title>autocolor</title>
	<meta name="description" content={m.app_description()} />
</svelte:head>

<Tooltip.Provider delayDuration={120}>
	{@render children()}
</Tooltip.Provider>
