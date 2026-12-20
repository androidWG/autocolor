<script lang="ts">
	import { Slider as BitsSlider } from 'bits-ui';
	import { formatSliderValue, sliderRange, type SliderTrack } from '#lib/slider';
	import { cn } from '#lib/ui';

	type Props = {
		label: string;
		value: number;
		track?: SliderTrack;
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
	let displayValue = $derived(valueLabel ?? formatSliderValue(track, value));
</script>

<div
	class={cn(
		fluid ? 'flex min-w-0 flex-1 basis-0 flex-col' : 'flex w-[130px] shrink-0 flex-col',
		className
	)}
>
	<div class="flex h-[18px] items-center justify-between gap-2">
		<span class="font-sans text-[13px] leading-[18px] font-normal text-scheme-ink">{label}</span>
		<span class="font-mono text-[12px] leading-[16px] text-scheme-ink tabular-nums">
			{displayValue}
		</span>
	</div>
	<BitsSlider.Root
		type="single"
		{value}
		min={minValue}
		max={maxValue}
		{step}
		{disabled}
		aria-label={label}
		onValueChange={(next) => onValueChange?.(next)}
		class="relative flex h-5 w-full touch-none items-center select-none"
	>
		<div
			data-track={track}
			class="material-slider-track pointer-events-none absolute inset-x-0 top-[5px] h-2.5 rounded-[16px] shadow-track"
			aria-hidden="true"
		></div>
		<span
			class="pointer-events-none absolute top-1/2 left-1/2 size-[3px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-ink-light"
			aria-hidden="true"
		></span>
		<BitsSlider.Thumb
			index={0}
			aria-label={label}
			class="material-slider-thumb block size-4 rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
		/>
	</BitsSlider.Root>
</div>
