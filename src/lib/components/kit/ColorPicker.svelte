<script lang="ts">
	import { untrack } from 'svelte';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import { m } from '#lib/paraglide/messages.js';
	import {
		COLOR_FORMATS,
		formatHex,
		formatPickerColor,
		hexToHsv,
		hsvToHex,
		normaliseHexInput,
		type PickerColorFormat
	} from '#lib/color';
	import { overlayToneFor, type OverlayTone } from '#lib/overlay';
	import {
		channelTrackStops,
		hexToPickerChannels,
		padHandlePosition,
		padSvFromKey,
		padSvFromPoint,
		pickerChannels,
		pickerChannelsToHex,
		pickerHueHex,
		type PickerChannelId
	} from '#lib/picker';
	import { cn } from '#lib/ui';
	import DropdownSmall from './DropdownSmall.svelte';
	import IconButton from './IconButton.svelte';
	import Slider from './Slider.svelte';

	type Props = {
		value: string;
		onchange?: (hex: string) => void;
		format?: PickerColorFormat;
		onformatchange?: (format: PickerColorFormat) => void;
		tone?: OverlayTone;
		oncopy?: (text: string) => void;
		class?: string;
	};

	let {
		value,
		onchange,
		format = 'hex',
		onformatchange,
		tone,
		oncopy,
		class: className = ''
	}: Props = $props();

	const formatLabels = {
		hex: m.picker_format_hex,
		hsb: m.picker_format_hsb,
		hsl: m.picker_format_hsl,
		rgb: m.picker_format_rgb,
		cmyk: m.picker_format_cmyk,
		lab: m.picker_format_lab
	};
	const labelFor = {
		slider_hue: m.slider_hue,
		slider_saturation: m.slider_saturation,
		slider_brightness: m.slider_brightness,
		slider_lightness: m.slider_lightness,
		slider_red: m.slider_red,
		slider_green: m.slider_green,
		slider_blue: m.slider_blue,
		slider_cyan: m.slider_cyan,
		slider_magenta: m.slider_magenta,
		slider_yellow: m.slider_yellow,
		slider_black: m.slider_black,
		slider_lab_l: m.slider_lab_l,
		slider_lab_a: m.slider_lab_a,
		slider_lab_b: m.slider_lab_b
	};
	let formatOptions = $derived(
		COLOR_FORMATS.map((option) => ({ value: option, label: formatLabels[option]() }))
	);
	let selectedFormatLabel = $derived(formatLabels[format]());

	const initialHex = untrack(() => formatHex(value).slice(1));
	const initial = untrack(() => hexToHsv(initialHex));
	let current = $state(initialHex);
	let channels = $derived(pickerChannels(format));
	let channelValues = $derived(hexToPickerChannels(current, format));
	let h = $state(initial.h);
	let s = $state(initial.s);
	let v = $state(initial.v);
	let hueHex = $derived(pickerHueHex({ h, s, v }));
	let effectiveTone = $derived(tone ?? overlayToneFor(value));
	let hexDraft = $state<string | null>(null);
	let svActive = $state(false);
	const hintId = $props.id();
	let parsedDraft = $derived(hexDraft === null ? null : normaliseHexInput(hexDraft));
	let displayHex = $derived(hexDraft ?? current.toUpperCase());

	$effect(() => {
		const incoming = formatHex(value).slice(1);
		untrack(() => {
			if (incoming === current) return;
			current = incoming;
			const hsv = hexToHsv(incoming);
			h = hsv.h;
			s = hsv.s;
			v = hsv.v;
		});
	});

	function syncHsv(hex: string, keepHue = true) {
		const hsv = hexToHsv(hex);
		h = keepHue && hsv.s === 0 ? h : hsv.h;
		s = hsv.s;
		v = hsv.v;
	}

	function emit() {
		const next = hsvToHex({ h, s, v });
		if (next === current) return;
		current = next;
		if (next !== formatHex(value).slice(1)) onchange?.(next);
	}

	function setSv(next: { s: number; v: number }) {
		s = next.s;
		v = next.v;
		emit();
	}

	function padPoint(event: PointerEvent) {
		const box = event.currentTarget as HTMLElement;
		setSv(padSvFromPoint({ x: event.clientX, y: event.clientY }, box.getBoundingClientRect()));
	}

	function startSv(event: PointerEvent) {
		event.preventDefault();
		svActive = true;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		padPoint(event);
	}

	function moveSv(event: PointerEvent) {
		if (svActive) padPoint(event);
	}

	function padKeys(event: KeyboardEvent) {
		const next = padSvFromKey({ s, v }, event.key, event.shiftKey);
		if (!next) return;
		event.preventDefault();
		setSv(next);
	}

	function applyHex(next: string) {
		const lower = next.toLowerCase();
		current = lower;
		syncHsv(lower);
		if (lower !== formatHex(value).slice(1)) onchange?.(lower);
	}

	function typeHex(event: Event & { currentTarget: HTMLInputElement }) {
		const raw = event.currentTarget.value.replace(/^#/, '');
		hexDraft = raw;
		const next = normaliseHexInput(raw);
		if (next) applyHex(next);
	}

	function commitHex() {
		const next = hexDraft === null ? null : normaliseHexInput(hexDraft);
		if (next) {
			hexDraft = next;
			applyHex(next);
		} else {
			hexDraft = null;
		}
	}

	function hexKeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
		event.preventDefault();
		event.stopPropagation();
		if (event.key === 'Escape') {
			hexDraft = null;
			event.currentTarget.blur();
		} else {
			commitHex();
			event.currentTarget.select();
		}
	}

	function setChannel(id: PickerChannelId, next: number) {
		if (channelValues[id] === next) return;
		const hex = pickerChannelsToHex(format, { ...channelValues, [id]: next });
		if (hex === current) return;
		current = hex;
		syncHsv(hex);
		if (hex !== formatHex(value).slice(1)) onchange?.(hex);
	}
</script>

<div
	class={cn(
		'material-picker-card flex max-h-full min-h-0 w-[200px] flex-col items-center gap-2 pb-3',
		className
	)}
	data-overlay-tone="light"
	role="group"
	aria-label={m.picker_title()}
>
	<div class="flex w-full shrink-0 flex-col gap-2">
		<div
			class="material-picker-pad relative h-[130px] w-full shrink-0 cursor-crosshair touch-none overflow-hidden"
			style="background-color: {hueHex}"
			role="slider"
			tabindex="0"
			aria-label={m.picker_pad_label()}
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(v)}
			aria-valuetext={m.picker_pad_value({ saturation: Math.round(s), brightness: Math.round(v) })}
			onkeydown={padKeys}
			onpointerdown={startSv}
			onpointermove={moveSv}
			onpointerup={() => (svActive = false)}
			onpointercancel={() => (svActive = false)}
		>
			<span
				class="material-picker-handle pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full"
				style:left={padHandlePosition({ s, v }).left}
				style:top={padHandlePosition({ s, v }).top}
				aria-hidden="true"
			></span>
		</div>
		<div class="flex h-6 w-full shrink-0 items-center gap-1.5 px-3">
			<span class="text-ink-disabled-light font-mono text-[12px] leading-4" aria-hidden="true">
				#
			</span>
			<input
				type="text"
				class="min-w-0 flex-1 border-0 bg-transparent font-mono text-[12px] leading-4 tracking-[0.02em] text-ink-light uppercase outline-none focus-visible:underline focus-visible:decoration-ink-light focus-visible:underline-offset-2"
				inputmode="text"
				maxlength="9"
				autocomplete="off"
				spellcheck="false"
				aria-label={m.picker_hex_label()}
				aria-invalid={hexDraft !== null && parsedDraft === null}
				aria-describedby={hintId}
				value={displayHex}
				onfocus={() => {
					hexDraft = current.toUpperCase();
				}}
				oninput={typeHex}
				onkeydown={hexKeydown}
				onblur={commitHex}
			/>
			<span class="sr-only" id={hintId}>{m.picker_hex_invalid()}</span>
			<DropdownSmall
				value={format}
				options={formatOptions}
				tone={effectiveTone}
				triggerLabel={m.picker_format_label()}
				onValueChange={(next: string) => onformatchange?.(next as PickerColorFormat)}
			/>
			<IconButton
				icon={CopyIcon}
				size="xs"
				label={m.picker_copy_format({ format: selectedFormatLabel })}
				onclick={() => oncopy?.(formatPickerColor(current, format))}
			/>
		</div>
	</div>
	{#if channels.length > 0}
		<div class="material-picker-sliders flex min-h-0 w-full flex-col gap-1 overflow-y-auto px-3">
			{#each channels as channel (channel.id)}
				<Slider
					size="sm"
					label={labelFor[channel.labelKey]()}
					value={channelValues[channel.id] ?? channel.min}
					min={channel.min}
					max={channel.max}
					step={channel.step}
					track="hue"
					stops={channelTrackStops(current, format, channel.id)}
					onValueChange={(next: number) => setChannel(channel.id, next)}
				/>
			{/each}
		</div>
	{/if}
</div>
