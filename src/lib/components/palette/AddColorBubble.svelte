<script lang="ts">
	import { untrack } from 'svelte';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import { m } from '#lib/paraglide/messages.js';
	import { cn } from '#lib/ui/cn';
	import { prefersReducedMotion } from '#lib/ui/motion';
	import GlassTooltip from '#lib/components/kit/GlassTooltip.svelte';

	type Props = {
		revealed: boolean;
		onAdd: () => void;
		class?: string;
	};

	let { revealed, onAdd, class: className = '' }: Props = $props();

	let buttonEl = $state<HTMLButtonElement | null>(null);
	let focusVisible = $state(false);
	let mountedReady = $state(untrack(() => prefersReducedMotion()));

	let active = $derived(mountedReady && (revealed || focusVisible));

	$effect(() => {
		if (mountedReady) return;
		const frame = requestAnimationFrame(() => {
			mountedReady = true;
		});
		return () => cancelAnimationFrame(frame);
	});

	function handleFocusIn() {
		focusVisible = true;
	}

	function handleFocusOut() {
		focusVisible = false;
	}
</script>

<div
	class={cn(
		'material-add-bubble absolute top-1/2 right-0 z-30 h-[112.16px] w-[68px] translate-x-1/2 -translate-y-1/2',
		className
	)}
	data-add-state={active ? 'open' : 'closed'}
>
	<svg
		class="material-add-bubble-vector pointer-events-none absolute top-0 left-[6.5px] h-9 w-[55px]"
		viewBox="0 0 55 36"
		width="55"
		height="36"
		aria-hidden="true"
		focusable="false"
	>
		<path d="M23.5 0C23.5 18 37.5 26 55 36H0C17.5 26 31.5 18 31.5 0Z" />
	</svg>
	<svg
		class="material-add-bubble-vector pointer-events-none absolute top-[76.16px] left-[6.5px] h-9 w-[55px]"
		viewBox="0 0 55 36"
		width="55"
		height="36"
		aria-hidden="true"
		focusable="false"
	>
		<path d="M23.5 36C23.5 18 37.5 10 55 0H0C17.5 10 31.5 18 31.5 36Z" />
	</svg>
	<span
		class="material-add-bubble-disc pointer-events-none absolute top-1/2 left-1/2 size-[68px] -translate-x-1/2 -translate-y-1/2 rounded-full"
		aria-hidden="true"
	></span>
	<GlassTooltip label={m.tool_add()}>
		{#snippet trigger(props)}
			<button
				{...props}
				bind:this={buttonEl}
				type="button"
				class="material-add-bubble-button absolute top-1/2 left-1/2 grid size-[68px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
				aria-label={m.tool_add()}
				onclick={onAdd}
				onfocusin={handleFocusIn}
				onfocusout={handleFocusOut}
			>
				<span
					class="material-add-bubble-plus pointer-events-none relative grid size-14 place-items-center"
				>
					<PlusIcon size={32} strokeWidth={2} aria-hidden="true" />
				</span>
			</button>
		{/snippet}
	</GlassTooltip>
</div>
