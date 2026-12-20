<script lang="ts">
	import { untrack } from 'svelte';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import { m } from '#lib/paraglide/messages.js';
	import { formatHex, hexToRgb, hsvToRgb, isHex, rgbToHex, rgbToHsv } from '#lib/color';
	import ToolButton from './ToolButton.svelte';

	let {
		hex,
		onChange,
		onCopy,
		onClose
	}: {
		hex: string;
		onChange: (hex: string) => void;
		onCopy: (hex: string) => void;
		onClose: () => void;
	} = $props();

	const initial = untrack(() => rgbToHsv(hexToRgb(hex)));
	let h = $state(initial.h);
	let s = $state(initial.s);
	let v = $state(initial.v);
	let hexInput = $state(untrack(() => formatHex(hex)));
	let input = $state<HTMLInputElement | null>(null);

	let current = $derived(rgbToHex(hsvToRgb({ h, s, v })));
	let hue = $derived(rgbToHex(hsvToRgb({ h, s: 100, v: 100 })));

	let svActive = $state(false);
	let hueActive = $state(false);

	const clamp01 = (value: number) => Math.max(0, Math.min(1, value));

	$effect(() => {
		const incoming = formatHex(hex);
		untrack(() => {
			if (incoming === current) return;
			const hsv = rgbToHsv(hexToRgb(incoming));
			h = hsv.h;
			s = hsv.s;
			v = hsv.v;
			if (document.activeElement !== input) hexInput = incoming;
		});
	});

	function svPoint(event: PointerEvent) {
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		s = clamp01((event.clientX - box.left) / box.width) * 100;
		v = (1 - clamp01((event.clientY - box.top) / box.height)) * 100;
		emit();
	}

	function huePoint(event: PointerEvent) {
		const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
		h = clamp01((event.clientX - box.left) / box.width) * 360;
		emit();
	}

	function emit() {
		const value = rgbToHex(hsvToRgb({ h, s, v }));
		if (document.activeElement !== input) hexInput = formatHex(value);
		onChange(value);
	}

	function startSv(event: PointerEvent) {
		event.preventDefault();
		svActive = true;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		svPoint(event);
	}

	function moveSv(event: PointerEvent) {
		if (svActive) svPoint(event);
	}

	function startHue(event: PointerEvent) {
		event.preventDefault();
		hueActive = true;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		huePoint(event);
	}

	function moveHue(event: PointerEvent) {
		if (hueActive) huePoint(event);
	}

	function typeHex(event: Event) {
		const raw = (event.currentTarget as HTMLInputElement).value.trim();
		if (!isHex(raw)) return;
		const hsv = rgbToHsv(hexToRgb(raw));
		h = hsv.h;
		s = hsv.s;
		v = hsv.v;
		onChange(formatHex(raw));
	}

	function submitHex(event: KeyboardEvent) {
		if (event.key !== 'Enter') return;
		event.preventDefault();
		(event.currentTarget as HTMLInputElement).blur();
		onClose();
	}

	function svKeys(event: KeyboardEvent) {
		const step = event.shiftKey ? 10 : 1;
		if (event.key === 'ArrowLeft') s = Math.max(0, s - step);
		else if (event.key === 'ArrowRight') s = Math.min(100, s + step);
		else if (event.key === 'ArrowDown') v = Math.max(0, v - step);
		else if (event.key === 'ArrowUp') v = Math.min(100, v + step);
		else return;
		event.preventDefault();
		emit();
	}

	function hueKeys(event: KeyboardEvent) {
		const step = event.shiftKey ? 10 : 1;
		if (event.key === 'ArrowLeft') h = (h - step + 360) % 360;
		else if (event.key === 'ArrowRight') h = (h + step) % 360;
		else return;
		event.preventDefault();
		emit();
	}
</script>

<div class="flex flex-col gap-0">
	<div
		class="@container relative h-[132px] cursor-crosshair touch-none rounded-lg bg-[linear-gradient(to_top,#000,transparent),linear-gradient(to_right,#fff,transparent)]"
		style="background-color: {formatHex(hue)}"
		role="slider"
		tabindex="0"
		aria-label={m.editor_saturation_value()}
		aria-valuemin={0}
		aria-valuemax={100}
		aria-valuenow={Math.round(v)}
		onkeydown={svKeys}
		onpointerdown={startSv}
		onpointermove={moveSv}
		onpointerup={() => (svActive = false)}
		onpointercancel={() => (svActive = false)}
	>
		<span
			class="pointer-events-none absolute -mt-2 -ml-2 size-4 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(16,16,24,0.35)]"
			style="left: {s}%; top: {100 - v}%"
		></span>
	</div>

	<div
		class="relative mt-3 mb-3 h-3 cursor-pointer touch-none rounded-md bg-[linear-gradient(to_right,#f00_0%,#ff0_17%,#0f0_33%,#0ff_50%,#00f_67%,#f0f_83%,#f00_100%)]"
		role="slider"
		tabindex="0"
		aria-label={m.editor_hue()}
		aria-valuemin={0}
		aria-valuemax={360}
		aria-valuenow={Math.round(h)}
		onkeydown={hueKeys}
		onpointerdown={startHue}
		onpointermove={moveHue}
		onpointerup={() => (hueActive = false)}
		onpointercancel={() => (hueActive = false)}
	>
		<span
			class="pointer-events-none absolute top-1/2 -mt-2 -ml-2 size-4 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(16,16,24,0.35)]"
			style="left: {(h / 360) * 100}%"
		></span>
	</div>

	<div class="flex items-center gap-2">
		<input
			bind:this={input}
			value={hexInput}
			oninput={(event) => {
				hexInput = event.currentTarget.value;
				typeHex(event);
			}}
			onblur={() => (hexInput = formatHex(current))}
			onkeydown={submitHex}
			class="min-w-0 flex-1 rounded-lg border border-line-strong bg-panel px-2.5 py-2 text-sm tracking-[0.04em] text-ink uppercase focus:border-accent focus:outline-2 focus:outline-offset-[-1px] focus:outline-accent"
			type="text"
			maxlength="7"
			spellcheck="false"
			aria-label={m.editor_hex()}
		/>
		<span
			class="size-[34px] flex-none rounded-lg shadow-[inset_0_0_0_1px_rgba(16,16,24,0.12)]"
			style="background-color: {formatHex(current)}"
		></span>
	</div>

	<div class="mt-3 flex items-center gap-2 border-t border-line pt-2.5">
		<span class="text-[11px] tracking-[0.02em] text-muted tabular-nums">
			{Math.round(h)}° {Math.round(s)}% {Math.round(v)}%
		</span>
		<ToolButton
			label={m.action_copy_hex()}
			icon={CopyIcon}
			side="left"
			small
			visible
			class="ml-auto hover:bg-hover"
			onclick={() => onCopy(formatHex(current))}
		/>
	</div>
</div>
