<script lang="ts">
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
		value = '2274a5',
		format = 'hex',
		tone = 'dark',
		theme = 'light',
		height = 'auto',
		onchange = () => {},
		onformatchange = () => {},
		oncopy = () => {}
	}: Props = $props();

	let currentValue = $derived(value);
	let currentFormat = $derived(format);
</script>

<Tooltip.Provider delayDuration={0}>
	<div
		class="flex w-[320px] items-start justify-center p-6"
		style="height: {height}"
		data-theme={theme}
	>
		<ColorPicker
			value={currentValue}
			format={currentFormat}
			{tone}
			onchange={(hex: string) => {
				currentValue = hex;
				onchange(hex);
			}}
			onformatchange={(next: PickerColorFormat) => {
				currentFormat = next;
				onformatchange(next);
			}}
			{oncopy}
		/>
	</div>
</Tooltip.Provider>
