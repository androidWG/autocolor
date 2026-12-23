<script lang="ts">
	import { untrack } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import ColorPicker from '#lib/components/kit/ColorPicker.svelte';
	import type { PickerColorFormat } from '#lib/color/color';
	import type { OverlayTone } from '#lib/state/overlay';

	type Props = {
		value?: string;
		format?: PickerColorFormat;
		tone?: OverlayTone;
		theme?: 'light' | 'dark';
		height?: string;
		onchange?: (hex: string) => void;
		onformatchange?: (format: PickerColorFormat) => void;
		oncopy?: (text: string) => void;
	};

	let {
		value: initialValue = '2274a5',
		format: initialFormat = 'hex',
		tone = 'dark',
		theme = 'light',
		height = 'auto',
		onchange = () => {},
		onformatchange = () => {},
		oncopy = () => {}
	}: Props = $props();

	let value = $state(untrack(() => initialValue));
	let format = $state(untrack(() => initialFormat));

	$effect(() => {
		const update = (event: Event) => {
			value = String((event as CustomEvent<string>).detail);
		};
		window.addEventListener('autocolor:test-external', update);
		return () => window.removeEventListener('autocolor:test-external', update);
	});
</script>

<Tooltip.Provider delayDuration={0}>
	<div
		class="flex w-[320px] items-start justify-center p-6"
		style="height: {height}"
		data-theme={theme}
	>
		<ColorPicker
			{value}
			{format}
			{tone}
			onchange={(hex: string) => {
				value = hex;
				onchange(hex);
			}}
			onformatchange={(next: PickerColorFormat) => {
				format = next;
				onformatchange(next);
			}}
			{oncopy}
		/>
	</div>
</Tooltip.Provider>
