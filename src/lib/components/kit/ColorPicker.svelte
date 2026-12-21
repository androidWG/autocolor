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
		padHandlePosition,
		padSvFromKey,
		padSvFromPoint,
		pickerHueHex,
		type PickerVariant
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
		variant?: PickerVariant;
		tone?: OverlayTone;
		oncopy?: (text: string) => void;
		class?: string;
	};

	let {
		value,
		onchange,
		format = 'hex',
		onformatchange,
		variant = 'sliders',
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
	let formatOptions = $derived(
		COLOR_FORMATS.map((option) => ({ value: option, label: formatLabels[option]() }))
	);
	let selectedFormatLabel = $derived(formatLabels[format]());

	const initialHex = untrack(() => formatHex(value).slice(1));
	const initial = untrack(() => hexToHsv(initialHex));
	let current = $state(initialHex);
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
		const hsv = hexToHsv(lower);
		h = hsv.h;
		s = hsv.s;
		v = hsv.v;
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

	function setHue(next: number) {
		if (Math.abs(next - h) < 1e-6) return;
		h = next;
		emit();
	}

	function setSaturation(next: number) {
		if (Math.abs(next - s) < 1e-6) return;
		s = next;
		emit();
	}

	function setBrightness(next: number) {
		if (Math.abs(next - v) < 1e-6) return;
		v = next;
		emit();
	}
</script>

<div
	class={cn('material-picker-card flex flex-col items-center gap-2', className)}
	data-variant={variant}
	data-overlay-tone="light"
	role="group"
	aria-label={m.picker_title()}
>
	<div class="flex w-full flex-col gap-2">
		<div
			class="material-picker-pad relative h-[130px] w-full cursor-crosshair touch-none overflow-hidden"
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
		<div class="flex h-6 w-full items-center gap-1.5 px-3">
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
	{#if variant === 'sliders'}
		<div class="flex w-full flex-col gap-1 px-3">
			<Slider
				size="sm"
				label={m.slider_hue()}
				value={h}
				min={0}
				max={360}
				track="hue"
				onValueChange={setHue}
			/>
			<Slider
				size="sm"
				label={m.slider_saturation()}
				value={s}
				min={0}
				max={100}
				track="saturation"
				{hueHex}
				onValueChange={setSaturation}
			/>
			<Slider
				size="sm"
				label={m.slider_brightness()}
				value={v}
				min={0}
				max={100}
				track="brightness"
				{hueHex}
				onValueChange={setBrightness}
			/>
		</div>
	{/if}
</div>
