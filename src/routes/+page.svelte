<script lang="ts">
	import { onMount } from 'svelte';
	import { randomHex } from '#lib/color/color';
	import { generate } from '#lib/generate/generator';
	import type { Method } from '#lib/generate/generator';
	import type { PickerColorFormat } from '#lib/color/color';
	import { navigationModeFor } from '#lib/ui/navigation';
	import { clipboardHex, copyToClipboard } from '#lib/browser/clipboard';
	import {
		addMidpoint,
		lockAll as lockAllSlots,
		moveSlot,
		removeAt,
		toggleLock as toggleLockSlot,
		unlockAll as unlockAllSlots,
		updateColour as updateColourSlot
	} from '#lib/palette/operations';
	import { handleShortcutEvent } from '#lib/browser/shortcuts';
	import { contrastViewFor } from '#lib/palette/contrast';
	import {
		DEFAULT_CONTRAST_PAIR,
		normaliseContrastPair,
		type ColorblindType,
		type ContrastPair,
		type PersistedState,
		type SwatchView,
		type TweakDraft
	} from '#lib/state/schema';
	import { createDefaultState, loadPersistedState, savePersistedState } from '#lib/state/storage';
	import { setThemePreference, type ThemePreference } from '#lib/state/theme';
	import Navigation from '#lib/components/shell/Navigation.svelte';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';

	const initial = createDefaultState();

	let colours = $state<string[]>([...initial.colours]);
	let locked = $state<boolean[]>([...initial.locked]);
	let method = $state<Method>(initial.method);
	let themePreference = $state<ThemePreference>(initial.theme);
	let activeView = $state<SwatchView>(initial.activeView);
	let colorblindType = $state<ColorblindType>(initial.colorblindType);
	let colorFormat = $state(initial.colorFormat);
	let contrastPair = $state<ContrastPair>([initial.contrastPair[0], initial.contrastPair[1]]);
	let tweakActive = $state(initial.tweakActive);
	let tweakDraft = $state<TweakDraft>({ ...initial.tweakDraft });
	let version = $state(0);
	let ready = $state(false);
	let navigationMode = $derived(navigationModeFor(activeView, tweakActive));
	let contrastMode = $derived(navigationMode === 'contrast');
	let resolvedContrastPair = $derived(normaliseContrastPair(contrastPair, colours.length));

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
			contrastPair: [contrastPair[0], contrastPair[1]],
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
		contrastPair = [saved.contrastPair[0], saved.contrastPair[1]];
		tweakActive = saved.activeView === 'contrast' ? false : saved.tweakActive;
		tweakDraft = { ...saved.tweakDraft };
		setThemePreference(saved.theme, document.documentElement);
		return true;
	}

	function regenerate() {
		const slots = colours.map((colour, index) => (locked[index] ? colour : null));
		let next: (string | null)[];
		try {
			next = generate(slots, { method, random: Math.random });
		} catch {
			return;
		}
		colours = next.map((colour) => colour ?? randomHex());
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

	function setMethod(value: Method) {
		method = value;
		regenerate();
	}

	function openColorblind() {
		activeView = 'split';
		tweakActive = false;
	}

	function openTweak() {
		activeView = 'default';
		tweakActive = true;
	}

	function enterContrast() {
		contrastPair = [DEFAULT_CONTRAST_PAIR[0], DEFAULT_CONTRAST_PAIR[1]];
		activeView = 'contrast';
		tweakActive = false;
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
		if (!result) return;
		applyResult(result);
		version += 1;
	}

	function removeColour(index: number) {
		const result = removeAt(colours, locked, index);
		if (!result) return;
		applyResult(result);
		version += 1;
	}

	function moveColour(from: number, to: number) {
		if (applyResult(moveSlot(colours, locked, from, to))) version += 1;
	}

	async function copyText(text: string) {
		await copyToClipboard(text);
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
		window.addEventListener('keydown', onKeydown);
		return () => {
			window.removeEventListener('keydown', onKeydown);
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
				{@const compared =
					contrastMode && (index === resolvedContrastPair[0] || index === resolvedContrastPair[1])}
				{@const contrastModel = compared
					? contrastViewFor(index, colours, resolvedContrastPair)
					: null}
				<SwatchCard
					{hex}
					{index}
					total={colours.length}
					locked={locked[index] ?? false}
					disabled={contrastMode && !compared}
					contrast={contrastModel}
					onRemove={() => removeColour(index)}
					onToggleLock={() => toggleLock(index)}
					onCopyHex={(value: string) => copyText(clipboardHex(value))}
					onAdd={() => addColourAfter(index)}
					onMove={moveColour}
					onHexChange={(value: string) => updateColour(index, value)}
					onContrast={enterContrast}
					{colorFormat}
					onFormatChange={(next: PickerColorFormat) => (colorFormat = next)}
					onCopyText={(text: string) => copyText(text)}
				/>
			{/each}
		{/key}
	</main>
</div>
