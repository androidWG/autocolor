<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import SwatchSurface from '#lib/components/palette/SwatchSurface.svelte';
	import { SWATCH_NOTCH_WIDTH } from '#lib/ui/notch';

	const WIDTHS = [
		{ value: SWATCH_NOTCH_WIDTH.narrow, label: m.notch_demo_narrow },
		{ value: SWATCH_NOTCH_WIDTH.medium, label: m.notch_demo_medium },
		{ value: SWATCH_NOTCH_WIDTH.wide, label: m.notch_demo_wide }
	] as const;
	const buttonClass =
		'inline-flex items-center justify-center gap-2 rounded-panel border border-line-strong bg-panel px-3 py-1.5 text-xs text-ink shadow-sm transition-colors duration-[var(--motion-duration-fast)] ease-[var(--motion-ease-out)] hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent aria-pressed:border-accent aria-pressed:bg-accent aria-pressed:text-white';

	let open = $state(false);
	let widthChoice = $state<number>(SWATCH_NOTCH_WIDTH.medium);
</script>

<svelte:head>
	<title>{m.notch_demo_title()}</title>
</svelte:head>

<main class="flex min-h-screen flex-col items-center justify-center gap-8 bg-bg p-6 text-ink">
	<h1 class="text-2xl font-semibold tracking-tight">{m.notch_demo_title()}</h1>

	<SwatchSurface
		hex="e7eb90"
		notchOpen={open}
		notchWidth={widthChoice}
		class="h-[min(62vh,620px)] w-[280px] max-w-full"
	/>

	<div class="flex flex-wrap items-center justify-center gap-2">
		<button type="button" class={buttonClass} aria-pressed={open} onclick={() => (open = true)}>
			{m.notch_demo_in()}
		</button>
		<button type="button" class={buttonClass} aria-pressed={!open} onclick={() => (open = false)}>
			{m.notch_demo_out()}
		</button>
		<span class="mx-1 h-6 w-px bg-line" aria-hidden="true"></span>
		{#each WIDTHS as widthOption (widthOption.value)}
			<button
				type="button"
				class={buttonClass}
				aria-pressed={widthChoice === widthOption.value}
				onclick={() => (widthChoice = widthOption.value)}
			>
				{widthOption.label()}
			</button>
		{/each}
	</div>
</main>
