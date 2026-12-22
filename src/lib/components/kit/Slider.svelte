<script lang="ts">
	import { Slider as BitsSlider } from 'bits-ui';
	import { tick } from 'svelte';
	import { formatNumericInput, parseNumericInput } from '#lib/numeric-input';
	import { m } from '#lib/paraglide/messages.js';
	import { formatSliderValue, sliderRange, type SliderTrack } from '#lib/slider';
	import { cn } from '#lib/ui';

	type Props = {
		label: string;
		value: number;
		track?: SliderTrack;
		size?: 'md' | 'sm';
		editable?: boolean;
		stops?: string[];
		fluid?: boolean;
		min?: number;
		max?: number;
		step?: number;
		disabled?: boolean;
		valueLabel?: string;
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
		onValueChange,
		class: className = ''
	}: Props = $props();

	let range = $derived(sliderRange(track));
	let minValue = $derived(min ?? range.min);
	let maxValue = $derived(max ?? range.max);
	let sliderValue = $derived(step >= 1 ? Math.round(value) : value);
	let signed = $derived(minValue < 0);
	let displayValue = $derived(
		valueLabel ?? (signed ? formatSliderValue(track, value) : String(Math.round(value)))
	);
	const hintId = $props.id();
	let draft = $state<string | null>(null);
	let dirty = false;
	let rejected = false;
	let parsed = $derived(
		draft === null ? null : parseNumericInput(draft, { min: minValue, max: maxValue })
	);

	async function selectDraft(input: HTMLInputElement) {
		await tick();
		if (document.activeElement === input) input.select();
	}

	function commit(keepFocus: boolean) {
		const next = dirty && parsed !== null ? parsed : value;
		dirty = false;
		rejected = false;
		draft = keepFocus ? formatNumericInput(next, signed) : null;
		if (next !== value) onValueChange?.(next);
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
</script>

<div
	data-size={size}
	data-fluid={fluid}
	class={cn(
		'group/slider flex flex-col data-[fluid=false]:w-[130px] data-[fluid=false]:shrink-0 data-[fluid=true]:min-w-0 data-[fluid=true]:flex-1 data-[fluid=true]:basis-0 data-[size=sm]:h-[30px] data-[size=sm]:w-[176px] data-[size=sm]:gap-1',
		className
	)}
>
	<div
		class="flex h-[18px] items-center justify-between gap-2 text-scheme-ink group-data-[size=sm]/slider:h-3"
	>
		<span
			class="font-sans text-[13px] leading-[18px] font-normal group-data-[size=sm]/slider:font-display group-data-[size=sm]/slider:text-[11px] group-data-[size=sm]/slider:leading-3"
		>
			{label}
		</span>
		{#if editable && valueLabel === undefined}
			<input
				type="text"
				class="w-[5ch] min-w-0 bg-transparent text-right font-mono text-[12px] leading-4 tabular-nums outline-none group-data-[size=sm]/slider:text-[10px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
				inputmode="numeric"
				autocomplete="off"
				spellcheck="false"
				{disabled}
				aria-label={m.slider_value_input({ label })}
				aria-describedby={hintId}
				aria-invalid={draft !== null && parsed === null}
				value={draft ?? displayValue}
				onfocus={(event) => {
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
				}}
				onkeydown={keydown}
				onblur={() => commit(false)}
			/>
			<span class="sr-only" id={hintId}>
				{m.slider_value_invalid({ min: minValue, max: maxValue })}
			</span>
		{:else}
			<span
				class="font-mono text-[12px] leading-4 tabular-nums group-data-[size=sm]/slider:text-[10px]"
			>
				{displayValue}
			</span>
		{/if}
	</div>
	<BitsSlider.Root
		type="single"
		value={sliderValue}
		min={minValue}
		max={maxValue}
		{step}
		{disabled}
		aria-label={label}
		onValueChange={(next) => {
			if (next !== sliderValue) onValueChange?.(next);
		}}
		class="relative flex h-5 w-full touch-none items-center select-none group-data-[size=sm]/slider:-mt-1 group-data-[size=sm]/slider:h-[18px]"
	>
		<div
			data-track={track}
			data-variant={stops ? 'picker' : undefined}
			style:--slider-stops={stops?.join(', ')}
			class="material-slider-track pointer-events-none absolute inset-x-0 top-[5px] h-2.5 rounded-[16px] shadow-track group-data-[size=sm]/slider:top-1"
			aria-hidden="true"
		></div>
		<span
			class="pointer-events-none absolute top-1/2 left-1/2 size-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-light group-data-[size=sm]/slider:hidden"
			aria-hidden="true"
		></span>
		<BitsSlider.Thumb
			index={0}
			aria-label={label}
			class="material-slider-thumb block size-4 rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
		/>
	</BitsSlider.Root>
</div>
