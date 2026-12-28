<script lang="ts">
	import Slider from '#lib/components/kit/Slider.svelte';
	import type { SliderTrack } from '#lib/ui/slider';

	type Props = {
		label?: string;
		initial?: number;
		min?: number;
		max?: number;
		step?: number;
		disabled?: boolean;
		track?: SliderTrack;
		onValueChange?: (value: number) => void;
	};

	let {
		label = 'Signed',
		initial = 50,
		min = -100,
		max = 100,
		step = 1,
		disabled = false,
		track = 'hue',
		onValueChange
	}: Props = $props();

	let value = $state(initial);
</script>

<Slider
	{label}
	{value}
	{min}
	{max}
	{step}
	{disabled}
	{track}
	onValueChange={(next: number) => {
		value = next;
		onValueChange?.(next);
	}}
/>
