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

	let focusVisible = $state(false);
	let pointerFocus = false;
	let mountedReady = $state(untrack(() => prefersReducedMotion()));

	let active = $derived(mountedReady && (revealed || focusVisible));

	$effect(() => {
		if (mountedReady) return;
		const frame = requestAnimationFrame(() => {
			mountedReady = true;
		});
		return () => cancelAnimationFrame(frame);
	});

	function handlePointerDown() {
		pointerFocus = true;
	}

	function handlePointerEnd() {
		pointerFocus = false;
	}

	function handleFocusIn() {
		// Pointer activation sets pointerFocus; keyboard Tab and scripted focus do not.
		// Chromium resolves :focus-visible asynchronously after scripted focus, so pointer
		// origin is the reliable signal for keeping pointer-click focus from persisting.
		const fromPointer = pointerFocus;
		pointerFocus = false;
		focusVisible = !fromPointer;
	}

	function handleFocusOut() {
		pointerFocus = false;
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
		<path
			d="M0 36H55C47.1091 25.5652 47.6308 29.3221 40 22C32.3692 14.6779 32 0 32 0H24C24 0 22.7557 15.0953 15 22C7.24425 28.9047 9.22706 25.2522 0 36Z"
		/>
	</svg>
	<svg
		class="material-add-bubble-vector pointer-events-none absolute top-[76.16px] left-[6.5px] h-9 w-[55px]"
		viewBox="0 0 55 36"
		width="55"
		height="36"
		aria-hidden="true"
		focusable="false"
	>
		<path
			d="M0 0H55C47.1091 10.4348 47.6308 6.67787 40 14C32.3692 21.3221 32 36 32 36H24C24 36 22.7557 20.9047 15 14C7.24425 7.09531 9.22706 10.7478 0 0Z"
		/>
	</svg>
	<span
		class="material-add-bubble-disc pointer-events-none absolute top-1/2 left-1/2 size-[68px] -translate-x-1/2 -translate-y-1/2 rounded-full"
		aria-hidden="true"
	></span>
	<GlassTooltip label={m.tool_add()}>
		{#snippet trigger(props)}
			<button
				{...props}
				type="button"
				class="material-add-bubble-button absolute top-1/2 left-1/2 grid size-[68px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-transparent p-0 outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
				aria-label={m.tool_add()}
				onclick={onAdd}
				onpointerdown={handlePointerDown}
				onpointerup={handlePointerEnd}
				onpointercancel={handlePointerEnd}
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
