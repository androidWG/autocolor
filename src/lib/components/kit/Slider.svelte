<script lang="ts">
	import { Slider as BitsSlider } from 'bits-ui';
	import { tick, untrack } from 'svelte';
	import { formatNumericInput, parseNumericInput } from '#lib/ui/numeric-input';
	import { m } from '#lib/paraglide/messages.js';
	import {
		centerSnapPoint,
		formatSliderValue,
		middleClickResetValue,
		sliderRange,
		snapSliderDragValue,
		type SliderTrack
	} from '#lib/ui/slider';
	import { cn } from '#lib/ui/cn';

	type Props = {
		label: string;
		value: number;
		track?: SliderTrack;
		size?: 'md' | 'picker';
		editable?: boolean;
		stops?: string[];
		fluid?: boolean;
		min?: number;
		max?: number;
		step?: number;
		disabled?: boolean;
		valueLabel?: string;
		inputPolicy?: 'commit' | 'live';
		draftResetKey?: unknown;
		onValueChange?: (value: number) => void;
		class?: string;
	};

	let {
		label,
		value,
		track = 'hue',
		size = 'md',
		editable = true,
		stops,
		fluid = false,
		min,
		max,
		step = 1,
		disabled = false,
		valueLabel,
		inputPolicy = 'commit',
		draftResetKey,
		onValueChange,
		class: className = ''
	}: Props = $props();

	let range = $derived(sliderRange(track));
	let minValue = $derived(min ?? range.min);
	let maxValue = $derived(max ?? range.max);
	let sliderValue = $derived(step >= 1 ? Math.round(value) : value);
	let signed = $derived(minValue < 0);
	let center = $derived(centerSnapPoint(minValue, maxValue));
	let displayValue = $derived(
		valueLabel ?? (signed ? formatSliderValue(track, value) : String(Math.round(value)))
	);
	const hintId = $props.id();
	let draft = $state<string | null>(null);
	let dirty = false;
	let rejected = false;
	let latestApplied = untrack(() => value);
	let previousResetKey = untrack(() => draftResetKey);
	let pointerActive = false;
	let centerLatched = false;
	let middleResetPending = false;
	let internalValue = $derived(sliderValue);
	let parsed = $derived(
		draft === null ? null : parseNumericInput(draft, { min: minValue, max: maxValue })
	);

	$effect(() => {
		const key = draftResetKey;
		if (key !== previousResetKey) {
			previousResetKey = key;
			untrack(() => {
				dirty = false;
				rejected = false;
				latestApplied = value;
				draft = draft === null ? null : formatNumericInput(value, signed);
			});
		}
	});

	async function selectDraft(input: HTMLInputElement) {
		await tick();
		if (document.activeElement === input) input.select();
	}

	function commit(keepFocus: boolean) {
		const current = inputPolicy === 'live' ? latestApplied : value;
		const next = dirty && parsed !== null ? parsed : current;
		dirty = false;
		rejected = false;
		draft = keepFocus ? formatNumericInput(next, signed) : null;
		if (next !== current) {
			latestApplied = next;
			onValueChange?.(next);
		}
	}

	function keydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (
			event.key === 'Backspace' ||
			event.key === 'Delete' ||
			((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'a')
		) {
			rejected = false;
		}
		if (event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
		event.preventDefault();
		event.stopPropagation();
		if (event.key === 'Escape') {
			dirty = false;
			event.currentTarget.blur();
		} else {
			commit(true);
			void selectDraft(event.currentTarget);
		}
	}

	function endPointerDrag() {
		pointerActive = false;
		centerLatched = false;
	}

	function resetToCenter() {
		dirty = false;
		rejected = false;
		draft = null;
		latestApplied = 0;
		if (sliderValue !== 0) onValueChange?.(0);
	}

	function blurActiveEditable() {
		const active = document.activeElement;
		if (
			active instanceof HTMLInputElement ||
			active instanceof HTMLTextAreaElement ||
			(active instanceof HTMLElement && active.isContentEditable)
		) {
			active.blur();
		}
	}

	function handlePointerDown(event: PointerEvent) {
		if (event.button === 1) {
			const reset = middleClickResetValue(event.button, minValue, maxValue, disabled);
			if (reset === null) return;
			event.preventDefault();
			blurActiveEditable();
			middleResetPending = true;
			resetToCenter();
			return;
		}
		middleResetPending = false;
		if (disabled || event.button !== 0) return;
		pointerActive = true;
		centerLatched = center !== null && sliderValue === center;
	}

	function handleAuxClick(event: MouseEvent) {
		if (event.button !== 1) return;
		const reset = middleClickResetValue(event.button, minValue, maxValue, disabled);
		if (reset === null) return;
		event.preventDefault();
		if (middleResetPending) {
			middleResetPending = false;
			return;
		}
		resetToCenter();
	}

	function handleValueChange(next: number) {
		let candidate = next;
		if (pointerActive) {
			const snapped = snapSliderDragValue(next, minValue, maxValue, centerLatched);
			centerLatched = snapped.snapped;
			candidate = snapped.value;
		}
		internalValue = candidate;
		if (candidate !== sliderValue) onValueChange?.(candidate);
	}
</script>

<svelte:window onpointerup={endPointerDrag} onpointercancel={endPointerDrag} />

<div
	data-size={size}
	data-fluid={fluid}
	class={cn(
		'group/slider flex h-[31px] flex-col gap-1 data-[fluid=false]:w-[130px] data-[fluid=false]:shrink-0 data-[fluid=true]:min-w-0 data-[fluid=true]:flex-1 data-[fluid=true]:basis-0 data-[size=picker]:w-[176px] data-[size=picker]:shrink-0',
		className
	)}
>
	<div class="flex h-[9px] items-center justify-between gap-2 text-scheme-ink">
		<span class="font-sans text-[13px] leading-[18px] font-normal">
			{label}
		</span>
		{#if editable && valueLabel === undefined}
			<input
				type="text"
				class="w-[5ch] min-w-0 bg-transparent text-right font-mono text-[12px] leading-4 tabular-nums outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
				inputmode="numeric"
				autocomplete="off"
				spellcheck="false"
				{disabled}
				aria-label={m.slider_value_input({ label })}
				aria-describedby={hintId}
				aria-invalid={draft !== null && parsed === null}
				value={draft ?? displayValue}
				onfocus={(event) => {
					latestApplied = value;
					draft = formatNumericInput(value, signed);
					void selectDraft(event.currentTarget);
				}}
				oninput={(event) => {
					const input = event.currentTarget;
					const replacement =
						event instanceof InputEvent &&
						(event.inputType === 'insertFromPaste' || event.inputType === 'insertReplacementText');
					// Reject the suffix too: typing 3.7 must not commit 7 after the dot clears the field.
					const valid = (signed ? /^-?\d*$/ : /^\d*$/).test(input.value);
					rejected = !valid || (rejected && !replacement);
					if (rejected) input.value = '';
					draft = input.value;
					dirty = true;
					if (inputPolicy === 'live' && parsed !== null) {
						const number = Number(input.value);
						if (number >= minValue && number <= maxValue && number !== latestApplied) {
							latestApplied = number;
							onValueChange?.(number);
						}
					}
				}}
				onkeydown={keydown}
				onblur={() => commit(false)}
			/>
			<span class="sr-only" id={hintId}>
				{m.slider_value_invalid({ min: minValue, max: maxValue })}
			</span>
		{:else}
			<span class="font-mono text-[12px] leading-4 tabular-nums">
				{displayValue}
			</span>
		{/if}
	</div>
	<BitsSlider.Root
		type="single"
		bind:value={internalValue}
		min={minValue}
		max={maxValue}
		{step}
		{disabled}
		aria-label={label}
		onpointerdown={handlePointerDown}
		onauxclick={handleAuxClick}
		onValueCommit={endPointerDrag}
		onValueChange={handleValueChange}
		class="relative flex h-[18px] w-full touch-none items-center select-none"
	>
		<div
			data-track={track}
			data-variant={stops ? 'picker' : undefined}
			style:--slider-stops={stops?.join(', ')}
			class="material-slider-track pointer-events-none absolute inset-x-0 top-1 h-2.5 rounded-[16px] shadow-track group-data-[size=picker]/slider:top-1"
			aria-hidden="true"
		></div>
		{#if center !== null}
			<span
				data-center-marker
				class="pointer-events-none absolute top-1/2 left-1/2 size-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-light"
				aria-hidden="true"
			></span>
		{/if}
		<BitsSlider.Thumb
			index={0}
			aria-label={label}
			class="material-slider-thumb block size-4 rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
		/>
	</BitsSlider.Root>
</div>
