<script lang="ts">
	import { tick, untrack } from 'svelte';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import { m } from '#lib/paraglide/messages.js';
	import {
		COLOR_FORMATS,
		formatHex,
		normaliseHexInput,
		type PickerColorFormat
	} from '#lib/color/color';
	import { overlayToneFor, type OverlayTone } from '#lib/state/overlay';
	import {
		channelTrackStopsFromChannels,
		padHandlePosition,
		padSvFromKey,
		padSvFromPoint,
		pickerChannels,
		pickerHueHex,
		type PickerChannel,
		type PickerChannelId
	} from '#lib/color/picker';
	import {
		createPickerSession,
		formatPickerSessionColor,
		type PickerSession
	} from '#lib/color/picker-session';
	import { cn } from '#lib/ui/cn';
	import {
		MOTION_DURATION,
		prefersReducedMotion,
		ROLLING_HEX_SCRAMBLE,
		ROLLING_NUMBER_MOTION
	} from '#lib/ui/motion';
	import DropdownSmall from './DropdownSmall.svelte';
	import IconButton from './IconButton.svelte';
	import RollingNumber from './RollingNumber.svelte';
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

	let session = $state.raw<PickerSession>(
		untrack(() => createPickerSession(formatHex(value).slice(1), format))
	);
	let channelValues = $derived(session.values.channels);
	let hsv = $derived(session.hsv);
	let current = $derived(session.hex);
	let selectedFormatLabel = $derived(formatLabels[session.format]());
	let hueHex = $derived(pickerHueHex(hsv));
	let effectiveTone = $derived(tone ?? overlayToneFor(current));
	type SliderRowPhase = 'stable' | 'exiting' | 'entering';
	interface SliderRow {
		channel: PickerChannel;
		phase: SliderRowPhase;
		enterOrder: number;
	}

	let hexDraft = $state<string | null>(null);
	let hexFocused = $state(false);
	let hexRolling = $state(false);
	let svActive = $state(false);
	let slidersState = $state<'idle' | 'exiting' | 'arming' | 'open'>('idle');
	let slidersEl = $state<HTMLElement | null>(null);
	let rows = $state<SliderRow[]>(
		untrack(() =>
			pickerChannels(session.format).map((channel) => ({
				channel,
				phase: 'stable' as const,
				enterOrder: 0
			}))
		)
	);
	let motionGeneration = 0;
	let listTimer: ReturnType<typeof setTimeout> | null = null;
	let listFrame: number | null = null;
	const hintId = $props.id();
	let parsedDraft = $derived(hexDraft === null ? null : normaliseHexInput(hexDraft));
	let displayHex = $derived(hexDraft ?? current.toUpperCase());

	function cancelSliderListMotion() {
		if (listTimer !== null) {
			clearTimeout(listTimer);
			listTimer = null;
		}
		if (listFrame !== null) {
			cancelAnimationFrame(listFrame);
			listFrame = null;
		}
		motionGeneration += 1;
		return motionGeneration;
	}

	function applyFinalRows(nextChannels: PickerChannel[], generation: number) {
		const existing = new Map(rows.map((row) => [row.channel.id, row]));
		let enterOrder = 0;
		rows = nextChannels.map((channel) => {
			if (existing.has(channel.id)) {
				return { channel, phase: 'stable' as const, enterOrder: 0 };
			}
			return { channel, phase: 'entering' as const, enterOrder: enterOrder++ };
		});
		if (enterOrder === 0) {
			slidersState = 'idle';
			return;
		}
		slidersState = 'arming';
		void tick().then(() => {
			if (generation !== motionGeneration || slidersState !== 'arming') return;
			// Commit the hidden row styles before the next frame flips to open, starting transitions.
			void slidersEl?.offsetHeight;
			listFrame = requestAnimationFrame(() => {
				listFrame = null;
				if (generation === motionGeneration && slidersState === 'arming') slidersState = 'open';
			});
		});
	}

	function noteFormatChange(previousFormat: PickerColorFormat, nextFormat: PickerColorFormat) {
		if (nextFormat === previousFormat) return;
		const generation = cancelSliderListMotion();
		const nextChannels = pickerChannels(nextFormat);
		if (prefersReducedMotion()) {
			rows = nextChannels.map((channel) => ({
				channel,
				phase: 'stable' as const,
				enterOrder: 0
			}));
			slidersState = 'idle';
			return;
		}
		const nextIds = new Set(nextChannels.map((channel) => channel.id));
		const hasExiting = rows.some((row) => !nextIds.has(row.channel.id));
		if (!hasExiting) {
			applyFinalRows(nextChannels, generation);
			return;
		}
		rows = rows.map((row) =>
			nextIds.has(row.channel.id)
				? { channel: row.channel, phase: 'stable' as const, enterOrder: 0 }
				: { channel: row.channel, phase: 'exiting' as const, enterOrder: 0 }
		);
		slidersState = 'exiting';
		listTimer = setTimeout(() => {
			listTimer = null;
			if (generation !== motionGeneration) return;
			applyFinalRows(nextChannels, generation);
		}, MOTION_DURATION.pickerSliderExit);
	}

	$effect(() => () => {
		cancelSliderListMotion();
	});

	$effect(() => {
		const incomingHex = formatHex(value).slice(1);
		const incomingFormat = format;
		untrack(() => {
			let next = session;
			if (incomingFormat !== next.format) {
				next = next.transition({ type: 'format', format: incomingFormat });
			}
			next = next.sync(incomingHex);
			if (next.externalRevision !== session.externalRevision) hexDraft = null;
			if (next !== session) {
				noteFormatChange(session.format, next.format);
				session = next;
			}
		});
	});

	function applySession(next: PickerSession) {
		if (next === session) return;
		const previousFormat = session.format;
		const previousHex = session.hex;
		session = next;
		noteFormatChange(previousFormat, next.format);
		if (next.hex !== previousHex) {
			const parentHex = formatHex(value).slice(1);
			if (next.hex !== parentHex) onchange?.(next.hex);
		}
	}

	function applyBareHex(normalized: string) {
		const bare = normalized.toLowerCase();
		if (bare !== session.hex) applySession(session.transition({ type: 'hex', hex: bare }));
	}

	function setSv(next: { s: number; v: number }) {
		applySession(session.transition({ type: 'pad', s: next.s, v: next.v }));
	}

	function padPoint(event: PointerEvent) {
		const box = event.currentTarget as HTMLElement;
		setSv(padSvFromPoint({ x: event.clientX, y: event.clientY }, box.getBoundingClientRect()));
	}

	function startSv(event: PointerEvent) {
		const pad = event.currentTarget as HTMLElement;
		event.preventDefault();
		svActive = true;
		pad.focus({ preventScroll: true });
		pad.setPointerCapture(event.pointerId);
		padPoint(event);
	}

	function moveSv(event: PointerEvent) {
		if (svActive) padPoint(event);
	}

	function padKeys(event: KeyboardEvent) {
		const next = padSvFromKey({ s: hsv.s, v: hsv.v }, event.key, event.shiftKey);
		if (!next) return;
		event.preventDefault();
		setSv(next);
	}

	const fullHexDraft = /^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
	const shortHexDraft = /^[0-9a-fA-F]{3}$/;

	function typeHex(event: Event & { currentTarget: HTMLInputElement }) {
		const raw = event.currentTarget.value.replace(/^#/, '');
		hexDraft = raw;
		const trimmed = raw.trim();
		if (fullHexDraft.test(trimmed)) {
			const normalized = normaliseHexInput(raw);
			if (normalized) applyBareHex(normalized);
			return;
		}
		const inputType = event instanceof InputEvent ? event.inputType : '';
		const pasted = inputType === 'insertFromPaste' || inputType === 'insertReplacementText';
		if (pasted && shortHexDraft.test(trimmed)) {
			const normalized = normaliseHexInput(raw);
			if (normalized) applyBareHex(normalized);
		}
	}

	function commitHex(keepFocus = false) {
		if (hexDraft === null) return;
		const raw = hexDraft;
		const normalized = normaliseHexInput(raw);
		if (keepFocus) {
			if (normalized) {
				hexDraft = normalized;
				applyBareHex(normalized);
			} else {
				hexDraft = null;
			}
			return;
		}
		if (normalized && fullHexDraft.test(raw.trim())) applyBareHex(normalized);
		hexDraft = null;
	}

	function hexKeydown(event: KeyboardEvent & { currentTarget: HTMLInputElement }) {
		if (event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
		event.preventDefault();
		event.stopPropagation();
		if (event.key === 'Escape') {
			hexDraft = null;
			event.currentTarget.blur();
		} else {
			commitHex(true);
			event.currentTarget.select();
		}
	}

	function setChannel(id: PickerChannelId, next: number) {
		applySession(session.transition({ type: 'channel', id, value: next }));
	}

	function changeFormat(next: PickerColorFormat) {
		if (next === session.format) return;
		applySession(session.transition({ type: 'format', format: next }));
		onformatchange?.(next);
	}
</script>

<div
	class={cn(
		'material-picker-card flex max-h-full min-h-0 w-[200px] flex-col items-center gap-2 pb-3',
		className
	)}
	data-overlay-tone="light"
	data-format={session.format}
	role="group"
	aria-label={m.picker_title()}
>
	<div class="flex w-full shrink-0 flex-col gap-2">
		<div class="relative h-32.5 w-full shrink-0">
			<div
				class="material-picker-pad absolute inset-0 cursor-crosshair touch-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent focus-visible:outline-solid"
				style="background-color: {hueHex}"
				role="slider"
				tabindex="0"
				aria-label={m.picker_pad_label()}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-valuenow={Math.round(hsv.v)}
				aria-valuetext={m.picker_pad_value({
					saturation: Math.round(hsv.s),
					brightness: Math.round(hsv.v)
				})}
				onkeydown={padKeys}
				onpointerdown={startSv}
				onpointermove={moveSv}
				onpointerup={() => (svActive = false)}
				onpointercancel={() => (svActive = false)}
			></div>
			<span
				class="material-picker-handle pointer-events-none absolute size-4 rounded-full"
				style="left: {padHandlePosition(hsv).left}; top: {padHandlePosition(hsv)
					.top}; background-color: #{current}"
				aria-hidden="true"
			></span>
		</div>
		<div class="flex h-6 w-full shrink-0 items-center justify-between px-3">
			<div class="flex min-w-0 flex-1 items-center">
				<span class="font-mono text-[18px] leading-6 text-ink-disabled-light" aria-hidden="true">
					#
				</span>
				<div class="relative flex min-w-0 flex-1 items-center">
					<input
						type="text"
						class={cn(
							'w-full min-w-0 flex-1 border-0 bg-transparent p-0 font-mono text-[18px] leading-6 tracking-[-0.01em] uppercase outline-none focus-visible:underline focus-visible:decoration-ink-light focus-visible:underline-offset-2',
							!hexFocused && hexRolling ? 'text-transparent caret-transparent' : 'text-ink-light'
						)}
						inputmode="text"
						maxlength="9"
						autocomplete="off"
						spellcheck="false"
						aria-label={m.picker_hex_label()}
						aria-invalid={hexDraft !== null && parsedDraft === null}
						aria-describedby={hintId}
						value={displayHex}
						onfocus={() => {
							hexFocused = true;
							hexDraft = current.toUpperCase();
						}}
						oninput={typeHex}
						onkeydown={hexKeydown}
						onblur={() => {
							hexFocused = false;
							commitHex(false);
						}}
					/>
					<span
						class={cn(
							'pointer-events-none absolute inset-0 flex items-center',
							(!hexRolling || hexFocused) && 'invisible'
						)}
						aria-hidden="true"
					>
						<RollingNumber
							value={current.toUpperCase()}
							scramble={ROLLING_HEX_SCRAMBLE}
							duration={ROLLING_NUMBER_MOTION.duration}
							bounce={ROLLING_NUMBER_MOTION.bounce}
							stagger={ROLLING_NUMBER_MOTION.stagger}
							speed={ROLLING_NUMBER_MOTION.speed}
							lineHeight={24 / 18}
							animated={!hexFocused}
							onRollingChange={(moving: boolean) => {
								hexRolling = moving;
							}}
							class="w-full font-mono text-[18px] leading-6 tracking-[-0.01em] text-ink-light uppercase"
						/>
					</span>
				</div>
			</div>
			<span class="sr-only" id={hintId}>{m.picker_hex_invalid()}</span>
			<div class="flex shrink-0 items-center gap-0.5">
				<div class="material-picker-enter flex" data-picker-enter="copy">
					<IconButton
						icon={CopyIcon}
						size="xs"
						label={m.picker_copy_format({ format: selectedFormatLabel })}
						onclick={() => oncopy?.(formatPickerSessionColor(session))}
					/>
				</div>
				<div class="material-picker-enter flex" data-picker-enter="format">
					<DropdownSmall
						value={session.format}
						options={formatOptions}
						tone={effectiveTone}
						triggerLabel={m.picker_format_label()}
						showSelected={false}
						onValueChange={(next: string) => changeFormat(next as PickerColorFormat)}
					/>
				</div>
			</div>
		</div>
	</div>
	<div
		bind:this={slidersEl}
		class="material-picker-sliders flex min-h-0 w-full flex-col gap-1 overflow-y-auto px-3"
		data-picker-sliders-state={slidersState}
	>
		{#each rows as row, index (row.channel.id)}
			<div
				class="material-picker-slider shrink-0"
				data-picker-channel={row.channel.id}
				data-picker-slider-index={index + 1}
				data-picker-slider-phase={row.phase}
				data-picker-slider-enter-index={row.enterOrder + 1}
			>
				<Slider
					size="picker"
					label={labelFor[row.channel.labelKey]()}
					value={channelValues[row.channel.id] ?? row.channel.min}
					min={row.channel.min}
					max={row.channel.max}
					step={row.channel.step}
					track="hue"
					stops={channelTrackStopsFromChannels(session.format, channelValues, row.channel.id)}
					inputPolicy="live"
					draftResetKey={session.externalRevision}
					onValueChange={(next: number) => setChannel(row.channel.id, next)}
				/>
			</div>
		{/each}
	</div>
</div>
