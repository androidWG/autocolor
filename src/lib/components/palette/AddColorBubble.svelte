<script lang="ts">
	import { untrack } from 'svelte';
	import { Tween, prefersReducedMotion as mediaPrefersReducedMotion } from 'svelte/motion';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import { m } from '#lib/paraglide/messages.js';
	import { cn } from '#lib/ui/cn';
	import {
		cubicBezierEasing,
		MOTION_DURATION,
		MOTION_EASE,
		prefersReducedMotion,
		reducedMotionActive
	} from '#lib/ui/motion';
	import { ADD_COLOR_HEIGHT, ADD_COLOR_WIDTH, addColorPath } from '#lib/ui/add-color';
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

	const morphIn = cubicBezierEasing(MOTION_EASE.addVectorIn);
	const morphOut = cubicBezierEasing(MOTION_EASE.addVectorOut);
	const shape = new Tween(untrack(() => (active ? 1 : 0)));
	let initialised = false;

	$effect(() => {
		const target = active ? 1 : 0;
		if (!initialised) {
			initialised = true;
			void shape.set(target, { duration: 0 });
			return;
		}
		const instant = reducedMotionActive(mediaPrefersReducedMotion.current);
		void shape.set(target, {
			duration: instant ? 0 : MOTION_DURATION.addVector,
			easing: target === 1 ? morphIn : morphOut
		});
	});

	let shapePath = $derived(addColorPath({ progress: shape.current }));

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
		'material-add-bubble absolute top-1/2 right-[-4px] z-30 h-[112.16px] w-[68px] translate-x-1/2 -translate-y-1/2',
		className
	)}
	data-add-state={active ? 'open' : 'closed'}
>
	<svg
		class="material-add-bubble-shape pointer-events-none absolute inset-0 size-full overflow-visible"
		viewBox="0 0 {ADD_COLOR_WIDTH} {ADD_COLOR_HEIGHT}"
		width={ADD_COLOR_WIDTH}
		height={ADD_COLOR_HEIGHT}
		aria-hidden="true"
		focusable="false"
	>
		<path class="material-add-bubble-path" d={shapePath} />
	</svg>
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
