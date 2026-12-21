<script lang="ts">
	import { onMount } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { formatHex, randomHex } from '#lib/color';
	import { generate } from '#lib/generator';
	import type { Method } from '#lib/generator';
	import type { PickerColorFormat } from '#lib/color';
	import type { PickerVariant } from '#lib/state/schema';
	import { methodLabel } from '#lib/methods';
	import { navigationModeFor } from '#lib/navigation';
	import { clipboardHex, copyToClipboard } from '#lib/clipboard';
	import { downloadPalette } from '#lib/download';
	import {
		addMidpoint,
		lockAll as lockAllSlots,
		moveSlot,
		removeAt,
		resizePalette,
		toggleLock as toggleLockSlot,
		unlockAll as unlockAllSlots,
		updateColour as updateColourSlot
	} from '#lib/palette/operations';
	import { handleShortcutEvent } from '#lib/shortcuts';
	import {
		MAX_SLOTS,
		MIN_SLOTS,
		type ColorblindType,
		type PersistedState,
		type SwatchView,
		type TweakDraft
	} from '#lib/state/schema';
	import { createDefaultState, loadPersistedState, savePersistedState } from '#lib/state/storage';
	import { setThemePreference, type ThemePreference } from '#lib/theme';
	import Navigation from '#lib/components/shell/Navigation.svelte';
	import Bottombar from '#lib/components/Bottombar.svelte';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';

	const initial = createDefaultState();

	let colours = $state<string[]>([...initial.colours]);
	let locked = $state<boolean[]>([...initial.locked]);
	let method = $state<Method>(initial.method);
	let themePreference = $state<ThemePreference>(initial.theme);
	let activeView = $state<SwatchView>(initial.activeView);
	let colorblindType = $state<ColorblindType>(initial.colorblindType);
	let colorFormat = $state(initial.colorFormat);
	let pickerVariant = $state(initial.pickerVariant);
	let tweakActive = $state(initial.tweakActive);
	let tweakDraft = $state<TweakDraft>({ ...initial.tweakDraft });
	let version = $state(0);
	let status = $state('');
	let error = $state(false);
	let ready = $state(false);
	let statusTimer: ReturnType<typeof setTimeout> | null = null;
	let navigationMode = $derived(navigationModeFor(activeView, tweakActive));

	function toPersistedState(): PersistedState {
		return {
			version: 2,
			colours: [...colours],
			locked: [...locked],
			method,
			theme: themePreference,
			activeView,
			colorblindType,
			colorFormat,
			pickerVariant,
			tweakActive,
			tweakDraft: { ...tweakDraft }
		};
	}

	$effect(() => {
		if (!ready) return;
		savePersistedState(toPersistedState(), localStorage);
	});

	function restore(): boolean {
		const loaded = loadPersistedState(localStorage);
		if (!loaded.state) return false;
		const saved = loaded.state;
		colours = [...saved.colours];
		locked = [...saved.locked];
		method = saved.method;
		themePreference = saved.theme;
		activeView = saved.activeView;
		colorblindType = saved.colorblindType;
		colorFormat = saved.colorFormat;
		pickerVariant = saved.pickerVariant;
		tweakActive = saved.tweakActive;
		tweakDraft = { ...saved.tweakDraft };
		setThemePreference(saved.theme, document.documentElement);
		return true;
	}

	function showStatus(message: string, isError = false) {
		status = message;
		error = isError;
		if (statusTimer) clearTimeout(statusTimer);
		statusTimer = setTimeout(() => {
			error = false;
		}, 4000);
	}

	function regenerate() {
		const started = performance.now();
		const slots = colours.map((colour, index) => (locked[index] ? colour : null));
		let next: (string | null)[];
		try {
			next = generate(slots, { method, random: Math.random });
		} catch (cause) {
			showStatus(m.status_auto_error({ error: String(cause) }), true);
			return;
		}
		colours = next.map((colour) => colour ?? randomHex());
		const elapsed = Math.round(performance.now() - started);
		showStatus(
			method === 'AUTO'
				? m.status_auto({ ms: elapsed })
				: m.status_method({ method: methodLabel(method), ms: elapsed })
		);
	}

	function applyResult(result: {
		colours: string[];
		locked: boolean[];
		changed: boolean;
	}): boolean {
		if (!result.changed) return false;
		colours = result.colours;
		locked = result.locked;
		return true;
	}

	function setSize(value: number) {
		const result = resizePalette(colours, locked, value, () =>
			Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) =>
				b.toString(16).padStart(2, '0')
			).join('')
		);
		applyResult(result);
		regenerate();
	}

	function setMethod(value: Method) {
		method = value;
		regenerate();
	}

	function openColorblind() {
		activeView = 'split';
		tweakActive = false;
	}

	function openTweak() {
		tweakActive = true;
	}

	function backToDefault() {
		activeView = 'default';
		tweakActive = false;
	}

	function confirmTweak() {
		tweakActive = false;
	}

	function toggleLock(index: number) {
		applyResult(toggleLockSlot(colours, locked, index));
	}

	function lockAll() {
		applyResult(lockAllSlots(colours, locked));
	}

	function unlockAll() {
		applyResult(unlockAllSlots(colours, locked));
	}

	function updateColour(index: number, value: string) {
		applyResult(updateColourSlot(colours, locked, index, value));
	}

	function addColourAfter(index: number) {
		const result = addMidpoint(colours, locked, index);
		if (!result) {
			if (colours.length >= MAX_SLOTS) showStatus(m.status_max_slots({ max: MAX_SLOTS }), true);
			return;
		}
		applyResult(result);
		version += 1;
		const added = result.colours[index + 1] ?? '';
		showStatus(m.status_added({ hex: formatHex(added) }));
	}

	function removeColour(index: number) {
		const result = removeAt(colours, locked, index);
		if (!result) {
			if (colours.length <= MIN_SLOTS) showStatus(m.status_min_slots({ min: MIN_SLOTS }), true);
			return;
		}
		const removed = colours[index] ?? '';
		applyResult(result);
		version += 1;
		showStatus(m.status_removed({ hex: formatHex(removed) }));
	}

	function moveColour(from: number, to: number) {
		if (applyResult(moveSlot(colours, locked, from, to))) version += 1;
	}

	async function copyText(text: string) {
		const outcome = await copyToClipboard(text);
		if (outcome === 'copied') showStatus(m.status_copied({ hex: text }));
		else if (outcome === 'copy_failed') showStatus(m.status_copy_failed(), true);
		else showStatus(m.status_copy_unavailable(), true);
	}

	function exportPalette() {
		downloadPalette(colours);
		showStatus(m.status_exported({ count: colours.length }));
	}

	function onKeydown(event: KeyboardEvent) {
		handleShortcutEvent(event, colours.length, (action) => {
			if (action.type === 'regenerate') regenerate();
			else if (action.type === 'toggle-lock') toggleLock(action.index);
			else if (action.type === 'lock-all') lockAll();
			else if (action.type === 'unlock-all') unlockAll();
		});
	}

	onMount(() => {
		const restored = restore();
		ready = true;
		if (!restored) regenerate();
		showStatus(m.status_ready());
		window.addEventListener('keydown', onKeydown);
		return () => {
			window.removeEventListener('keydown', onKeydown);
			if (statusTimer) clearTimeout(statusTimer);
		};
	});
</script>

<div class="flex h-dvh flex-col overflow-hidden bg-bg">
	<Navigation
		mode={navigationMode}
		{method}
		{colorblindType}
		{tweakDraft}
		onMethodChange={setMethod}
		onColorblindTypeChange={(value: ColorblindType) => {
			colorblindType = value;
		}}
		onTweakDraftChange={(draft: TweakDraft) => {
			tweakDraft = draft;
		}}
		onColorblind={openColorblind}
		onTweak={openTweak}
		onBack={backToDefault}
		onTweakConfirm={confirmTweak}
	/>

	<main
		id="palette"
		class="flex min-h-0 flex-1 gap-2 bg-bg px-4 pb-4"
		style="--slots: {colours.length}"
		role="list"
	>
		{#key version}
			{#each colours as hex, index (index)}
				<SwatchCard
					{hex}
					{index}
					total={colours.length}
					locked={locked[index] ?? false}
					onRemove={() => removeColour(index)}
					onToggleLock={() => toggleLock(index)}
					onCopyHex={(value: string) => copyText(clipboardHex(value))}
					onAdd={() => addColourAfter(index)}
					onMove={moveColour}
					onHexChange={(value: string) => updateColour(index, value)}
					onContrast={() => (activeView = 'contrast')}
					{colorFormat}
					{pickerVariant}
					onFormatChange={(next: PickerColorFormat) => (colorFormat = next)}
					onPickerVariantChange={(next: PickerVariant) => (pickerVariant = next)}
					onCopyText={(text: string) => copyText(text)}
				/>
			{/each}
		{/key}
	</main>

	<Bottombar
		count={colours.length}
		max={MAX_SLOTS}
		{status}
		{error}
		onSize={setSize}
		onLockAll={lockAll}
		onUnlockAll={unlockAll}
		onExport={exportPalette}
	/>
</div>
