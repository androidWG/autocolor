<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import type { TweakDraft } from '#lib/state/schema';
	import { cn } from '#lib/ui/cn';
	import Slider from './Slider.svelte';

	type Props = {
		value: TweakDraft;
		onValueChange?: (value: TweakDraft) => void;
		class?: string;
	};

	let { value, onValueChange, class: className = '' }: Props = $props();

	function update(key: keyof TweakDraft, next: number): void {
		onValueChange?.({ ...value, [key]: next });
	}
</script>

<div
	role="group"
	aria-label={m.tweak_adjustment_label()}
	class={cn(
		'flex h-[46px] max-w-[900px] min-w-0 flex-1 basis-0 items-center gap-8 rounded-[16px] px-8',
		className
	)}
>
	<Slider
		fluid
		track="hue"
		label={m.slider_hue()}
		value={value.hue}
		onValueChange={(next: number) => update('hue', next)}
	/>
	<Slider
		fluid
		track="saturation"
		label={m.slider_saturation()}
		value={value.saturation}
		onValueChange={(next: number) => update('saturation', next)}
	/>
	<Slider
		fluid
		track="brightness"
		label={m.slider_brightness()}
		value={value.brightness}
		onValueChange={(next: number) => update('brightness', next)}
	/>
	<Slider
		fluid
		track="temperature"
		label={m.slider_temperature()}
		value={value.temperature}
		onValueChange={(next: number) => update('temperature', next)}
	/>
</div>
