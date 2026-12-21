<script lang="ts">
	import { untrack } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import ColorPicker from '#lib/components/kit/ColorPicker.svelte';
	import type { PickerColorFormat } from '#lib/color';
	import type { OverlayTone } from '#lib/overlay';
	import type { PickerVariant } from '#lib/picker';

	type Props = {
		value?: string;
		format?: PickerColorFormat;
		variant?: PickerVariant;
		tone?: OverlayTone;
		theme?: 'light' | 'dark';
		onchange?: (hex: string) => void;
		onformatchange?: (format: PickerColorFormat) => void;
		oncopy?: (text: string) => void;
	};

	let {
		value: initialValue = '2274a5',
		format: initialFormat = 'hex',
		variant = 'hex',
		tone = 'dark',
		theme = 'light',
		onchange = () => {},
		onformatchange = () => {},
		oncopy = () => {}
	}: Props = $props();

	let value = $state(untrack(() => initialValue));
	let format = $state(untrack(() => initialFormat));
</script>

<Tooltip.Provider delayDuration={0}>
	<div class="flex h-[380px] w-[320px] items-start justify-center p-6" data-theme={theme}>
		<ColorPicker
			{value}
			{format}
			{variant}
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
