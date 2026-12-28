<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { m } from '#lib/paraglide/messages.js';
	import { normaliseHex, randomHex } from '#lib/color/color';
	import { isNeutralTweak, tweakPalette } from '#lib/color/tweak';
	import type { ColorblindMode } from '#lib/color/colorblind';
	import { generate } from '#lib/generate/generator';
	import type { Method } from '#lib/generate/generator';
	import type { PickerColorFormat } from '#lib/color/color';
	import { navigationModeFor } from '#lib/ui/navigation';
	import { clipboardHex, copyToClipboard } from '#lib/browser/clipboard';
	import {
		addContrastTarget,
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
	import { colorblindSplitPalette } from '#lib/palette/colorblind';
	import { recordHistoryChange, redoColours, undoColours } from '#lib/palette/history';
	import { normaliseShadeAnchors, selectShadeColour } from '#lib/palette/shades';
	import { tweakPreviewPalette } from '#lib/palette/tweak';
	import {
		contrastHintFor,
		pickContrastIndex,
		startContrastSelection,
		type ContrastSelection,
		type ContrastTarget
	} from '#lib/palette/contrast-selection';
	import {
		DEFAULT_TWEAK_DRAFT,
		MAX_SLOTS,
		normaliseContrastPair,
		type ContrastPair,
		type PersistedState,
		type SwatchView,
		type TweakDraft
	} from '#lib/state/schema';
	import { createDefaultState, loadPersistedState, savePersistedState } from '#lib/state/storage';
	import { setThemePreference, type ThemePreference } from '#lib/state/theme';
	import Navigation from '#lib/components/shell/Navigation.svelte';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';
	import Dialog from '#lib/components/kit/Dialog.svelte';

	const initial = createDefaultState();

	let colours = $state<string[]>([...initial.colours]);
	let locked = $state<boolean[]>([...initial.locked]);
	let method = $state<Method>(initial.method);
	let themePreference = $state<ThemePreference>(initial.theme);
	let activeView = $state<SwatchView>(initial.activeView);
	let colorblindType = $state<ColorblindMode>(initial.colorblindType);
	let colorFormat = $state(initial.colorFormat);
	let contrastPair = $state<ContrastPair>([initial.contrastPair[0], initial.contrastPair[1]]);
	let tweakActive = $state(initial.tweakActive);
	let tweakDraft = $state<TweakDraft>({ ...initial.tweakDraft });
	let history = $state<string[][]>([]);
	let redoHistory = $state<string[][]>([]);
	let shadeAnchors = $state<(string | null)[]>([...initial.shadeAnchors]);
	let discardDialogOpen = $state(false);
	let dialogWasOpen = false;
	let contrastSelection = $state<ContrastSelection | null>(null);
	let contrastDragHover = $state<number | null>(null);
	let contrastPointerDragging = false;
	let contrastDragHandled = false;
	let version = $state(0);
	let ready = $state(false);
	let navigationMode = $derived(navigationModeFor(activeView, tweakActive));
	let contrastMode = $derived(navigationMode === 'contrast');
	let colorblindMode = $derived(navigationMode === 'colorblind');
	let tweakMode = $derived(navigationMode === 'tweak');
	let colorblindSplits = $derived(
		colorblindMode ? colorblindSplitPalette(colours, colorblindType) : null
	);
	let tweakPreview = $derived(tweakMode ? tweakPreviewPalette(colours, locked, tweakDraft) : null);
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
			tweakDraft: { ...tweakDraft },
			history: history.map((snapshot) => [...snapshot]),
			shadeAnchors: [...shadeAnchors]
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
		const tweakLive = saved.activeView === 'default' && saved.tweakActive;
		tweakActive = tweakLive;
		tweakDraft = tweakLive ? { ...saved.tweakDraft } : { ...DEFAULT_TWEAK_DRAFT };
		history = saved.history.map((snapshot) => [...snapshot]);
		redoHistory = [];
		shadeAnchors = normaliseShadeAnchors(saved.colours, saved.shadeAnchors);
		discardDialogOpen = false;
		setThemePreference(saved.theme, document.documentElement);
		return true;
	}

	function replaceColours(next: string[], record = true) {
		if (record) {
			const recorded = recordHistoryChange({ undo: history, redo: redoHistory }, colours, next);
			history = recorded.undo;
			redoHistory = recorded.redo;
		}
		colours = next;
	}

	function restoreColours(restored: string[]) {
		const lengthChanged = restored.length !== colours.length;
		const currentLocks = locked;
		const currentAnchors = shadeAnchors;
		colours = restored;
		locked = Array.from({ length: restored.length }, (_, index) => Boolean(currentLocks[index]));
		const alignedAnchors = Array.from(
			{ length: restored.length },
			(_, index) => currentAnchors[index] ?? null
		);
		shadeAnchors = normaliseShadeAnchors(restored, alignedAnchors);
		if (lengthChanged) version += 1;
	}

	function undoPalette() {
		const undone = undoColours({ undo: history, redo: redoHistory }, colours);
		if (!undone) return;
		history = undone.history.undo;
		redoHistory = undone.history.redo;
		restoreColours(undone.colours);
	}

	function redoPalette() {
		const redone = redoColours({ undo: history, redo: redoHistory }, colours);
		if (!redone) return;
		history = redone.history.undo;
		redoHistory = redone.history.redo;
		restoreColours(redone.colours);
	}

	function regenerate(record = true) {
		cancelContrastSelection();
		const slots = colours.map((colour, index) => (locked[index] ? colour : null));
		let next: (string | null)[];
		try {
			next = generate(slots, { method, random: Math.random });
		} catch {
			return;
		}
		const nextColours = next.map((colour) => colour ?? randomHex());
		const nextAnchors = nextColours.map((_, index) =>
			locked[index] ? (shadeAnchors[index] ?? null) : null
		);
		replaceColours(nextColours, record);
		shadeAnchors = nextAnchors;
	}

	function applyResult(
		result: {
			colours: string[];
			locked: boolean[];
			changed: boolean;
		},
		nextAnchors?: (string | null)[]
	): boolean {
		if (!result.changed) return false;
		replaceColours(result.colours);
		locked = result.locked;
		if (nextAnchors) shadeAnchors = nextAnchors;
		return true;
	}

	function setMethod(value: Method) {
		method = value;
	}

	function openColorblind() {
		cancelContrastSelection();
		activeView = 'split';
		tweakActive = false;
		tweakDraft = { ...DEFAULT_TWEAK_DRAFT };
		discardDialogOpen = false;
	}

	function openTweak() {
		cancelContrastSelection();
		activeView = 'default';
		tweakDraft = { ...DEFAULT_TWEAK_DRAFT };
		tweakActive = true;
		discardDialogOpen = false;
	}

	function focusHeaderAction(label: string) {
		const header = document.querySelector('header');
		const buttons = Array.from(header?.querySelectorAll<HTMLButtonElement>('button') ?? []);
		buttons.find((button) => button.getAttribute('aria-label') === label)?.focus();
	}

	function exitTweak() {
		cancelContrastSelection();
		tweakDraft = { ...DEFAULT_TWEAK_DRAFT };
		tweakActive = false;
		activeView = 'default';
		discardDialogOpen = false;
		void tick().then(() => focusHeaderAction(m.nav_tweak_action()));
	}

	function backToDefault() {
		cancelContrastSelection();
		activeView = 'default';
		tweakActive = false;
		tweakDraft = { ...DEFAULT_TWEAK_DRAFT };
		discardDialogOpen = false;
	}

	function handleCancel() {
		if (tweakActive) {
			requestTweakCancel();
			return;
		}
		backToDefault();
	}

	function requestTweakCancel() {
		if (!tweakActive) return;
		if (isNeutralTweak(tweakDraft)) {
			exitTweak();
			return;
		}
		discardDialogOpen = true;
	}

	function discardTweak() {
		exitTweak();
	}

	function confirmTweak() {
		if (!tweakActive) return;
		cancelContrastSelection();
		const nextColours = tweakPalette(colours, locked, tweakDraft);
		const nextAnchors = colours.map((colour, index) => {
			if (locked[index]) return shadeAnchors[index] ?? null;
			return nextColours[index] === colour ? (shadeAnchors[index] ?? null) : null;
		});
		replaceColours(nextColours);
		shadeAnchors = nextAnchors;
		tweakDraft = { ...DEFAULT_TWEAK_DRAFT };
		tweakActive = false;
		activeView = 'default';
		discardDialogOpen = false;
		void tick().then(() => focusHeaderAction(m.nav_tweak_action()));
	}

	$effect(() => {
		const open = discardDialogOpen;
		if (dialogWasOpen && !open) {
			const targetLabel = tweakActive ? m.action_cancel() : null;
			if (targetLabel) void tick().then(() => focusHeaderAction(targetLabel));
		}
		dialogWasOpen = open;
	});

	function cancelContrastSelection() {
		contrastSelection = null;
		contrastDragHover = null;
		contrastPointerDragging = false;
		contrastDragHandled = false;
	}

	function completeContrastPair(pair: [number, number]) {
		contrastPair = [pair[0], pair[1]];
		activeView = 'contrast';
		tweakActive = false;
		tweakDraft = { ...DEFAULT_TWEAK_DRAFT };
		discardDialogOpen = false;
		contrastSelection = null;
		contrastDragHover = null;
		contrastPointerDragging = false;
		contrastDragHandled = false;
	}

	function startContrastFromShortcut() {
		if (contrastMode || colorblindMode || tweakMode || contrastSelection) return;
		contrastSelection = startContrastSelection();
		contrastDragHover = null;
	}

	function selectContrastSource(index: number) {
		if (contrastMode || colorblindMode || tweakMode || contrastSelection) return;
		if (!Number.isInteger(index) || index < 0 || index >= colours.length) return;
		contrastSelection = { phase: 'awaiting-target', sourceIndex: index };
		contrastDragHover = null;
		contrastPointerDragging = false;
		contrastDragHandled = false;
	}

	function pickContrast(index: number) {
		if (!contrastSelection) return;
		const result = pickContrastIndex(contrastSelection, index, colours.length);
		if (result.ignored) return;
		if (result.pair) {
			completeContrastPair(result.pair);
			return;
		}
		contrastSelection = result.selection;
	}

	function applyContrastTarget(target: ContrastTarget) {
		contrastDragHandled = true;
		if (!contrastSelection || contrastSelection.phase !== 'awaiting-target') return;
		const result = addContrastTarget(colours, locked, contrastSelection.sourceIndex, target);
		if (!result) return;
		const insertAt = result.pair[1];
		const nextAnchors = [
			...shadeAnchors.slice(0, insertAt).map((anchor) => anchor ?? null),
			null,
			...shadeAnchors.slice(insertAt).map((anchor) => anchor ?? null)
		];
		replaceColours(result.colours);
		locked = result.locked;
		shadeAnchors = nextAnchors;
		version += 1;
		completeContrastPair(result.pair);
	}

	function handleContrastDragStart(index: number) {
		if (contrastMode || colorblindMode || tweakMode) return;
		if (!Number.isInteger(index) || index < 0 || index >= colours.length) return;
		contrastSelection = { phase: 'awaiting-target', sourceIndex: index };
		contrastDragHover = null;
		contrastPointerDragging = true;
		contrastDragHandled = false;
	}

	function handleContrastDragEnd() {
		contrastPointerDragging = false;
		const handled = contrastDragHandled;
		contrastDragHandled = false;
		if (handled) return;
		if (contrastSelection?.phase === 'awaiting-target') {
			contrastSelection = null;
			contrastDragHover = null;
		}
	}

	function handleContrastDragOver(index: number) {
		if (!contrastPointerDragging) return;
		if (contrastSelection?.phase !== 'awaiting-target') return;
		contrastDragHover = index === contrastSelection.sourceIndex ? null : index;
	}

	function handleContrastDragLeave(index: number) {
		if (contrastDragHover === index) contrastDragHover = null;
	}

	function handleContrastDrop(index: number) {
		if (contrastSelection?.phase !== 'awaiting-target') return;
		contrastPointerDragging = false;
		contrastDragHandled = true;
		contrastDragHover = null;
		const source = contrastSelection.sourceIndex;
		if (index === source || !Number.isInteger(index) || index < 0 || index >= colours.length) {
			contrastSelection = null;
			return;
		}
		completeContrastPair([source, index]);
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
		const result = updateColourSlot(colours, locked, index, value);
		if (!result.changed) return;
		const colourChanged = result.colours[index] !== normaliseHex(colours[index]);
		const nextAnchors = colourChanged
			? shadeAnchors.map((anchor, current) => (current === index ? null : (anchor ?? null)))
			: undefined;
		applyResult(result, nextAnchors);
	}

	function selectShade(index: number, shadeHex: string) {
		const result = selectShadeColour(colours, shadeAnchors, index, shadeHex);
		if (!result) return;
		replaceColours(result.colours);
		shadeAnchors = result.shadeAnchors;
	}

	function addColourAfter(index: number) {
		cancelContrastSelection();
		const result = addMidpoint(colours, locked, index);
		if (!result) return;
		const nextAnchors = [
			...shadeAnchors.slice(0, index + 1).map((anchor) => anchor ?? null),
			null,
			...shadeAnchors.slice(index + 1).map((anchor) => anchor ?? null)
		];
		applyResult(result, nextAnchors);
		version += 1;
	}

	function removeColour(index: number) {
		cancelContrastSelection();
		const result = removeAt(colours, locked, index);
		if (!result) return;
		const nextAnchors = shadeAnchors
			.filter((_, current) => current !== index)
			.map((anchor) => anchor ?? null);
		applyResult(result, nextAnchors);
		version += 1;
	}

	function moveColour(from: number, to: number) {
		cancelContrastSelection();
		const result = moveSlot(colours, locked, from, to);
		if (!result.changed) {
			applyResult(result);
			return;
		}
		const nextAnchors = shadeAnchors.map((anchor) => anchor ?? null);
		const [moved = null] = nextAnchors.splice(from, 1);
		nextAnchors.splice(to, 0, moved);
		if (applyResult(result, nextAnchors)) version += 1;
	}

	async function copyText(text: string) {
		await copyToClipboard(text);
	}

	function onKeydown(event: KeyboardEvent) {
		handleShortcutEvent(
			event,
			colours.length,
			(action) => {
				if (action.type === 'regenerate') regenerate();
				else if (action.type === 'toggle-lock') toggleLock(action.index);
				else if (action.type === 'lock-all') lockAll();
				else if (action.type === 'unlock-all') unlockAll();
				else if (action.type === 'contrast-start') startContrastFromShortcut();
				else if (action.type === 'contrast-pick') pickContrast(action.index);
				else if (action.type === 'contrast-target') applyContrastTarget(action.target);
				else if (action.type === 'contrast-cancel') cancelContrastSelection();
				else if (action.type === 'tweak-cancel') requestTweakCancel();
				else if (action.type === 'undo') undoPalette();
				else if (action.type === 'redo') redoPalette();
			},
			contrastSelection,
			tweakActive
		);
	}

	onMount(() => {
		const restored = restore();
		ready = true;
		if (!restored) regenerate(false);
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
		canUndo={history.length > 0}
		canRedo={redoHistory.length > 0}
		onMethodChange={setMethod}
		onColorblindTypeChange={(value: ColorblindMode) => {
			colorblindType = value;
		}}
		onTweakDraftChange={(draft: TweakDraft) => {
			tweakDraft = draft;
		}}
		onColorblind={openColorblind}
		onTweak={openTweak}
		onCancel={handleCancel}
		onTweakConfirm={confirmTweak}
		onUndo={undoPalette}
		onRedo={redoPalette}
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
				{@const contrastDrag =
					contrastSelection?.phase === 'awaiting-target' && contrastSelection.sourceIndex === index
						? 'out'
						: contrastDragHover === index
							? 'in'
							: null}
				{@const split = colorblindSplits?.[index] ?? null}
				{@const tweakView = tweakPreview?.[index] ?? null}
				{@const contrastHint =
					contrastSelection && !contrastMode && !colorblindMode && !tweakMode
						? contrastHintFor(contrastSelection, index, colours.length)
						: null}
				<SwatchCard
					{hex}
					{index}
					total={colours.length}
					locked={locked[index] ?? false}
					disabled={contrastMode && !compared}
					contrast={contrastModel}
					{contrastDrag}
					{contrastHint}
					{split}
					tweak={tweakView}
					contrastTargetDisabled={colours.length >= MAX_SLOTS}
					onRemove={() => removeColour(index)}
					onToggleLock={() => toggleLock(index)}
					onCopyHex={(value: string) => copyText(clipboardHex(value))}
					onAdd={() => addColourAfter(index)}
					onMove={moveColour}
					onHexChange={(value: string) => updateColour(index, value)}
					onContrastSelect={() => selectContrastSource(index)}
					onContrastDragStart={() => handleContrastDragStart(index)}
					onContrastDragEnd={handleContrastDragEnd}
					onContrastTarget={applyContrastTarget}
					onContrastDragOver={() => handleContrastDragOver(index)}
					onContrastDragLeave={() => handleContrastDragLeave(index)}
					onContrastDrop={() => handleContrastDrop(index)}
					onContrastCancel={cancelContrastSelection}
					{colorFormat}
					onFormatChange={(next: PickerColorFormat) => (colorFormat = next)}
					onCopyText={(text: string) => copyText(text)}
					shadeAnchor={shadeAnchors[index] ?? null}
					onShadeSelect={(value: string) => selectShade(index, value)}
				/>
			{/each}
		{/key}
	</main>

	<Dialog
		bind:open={discardDialogOpen}
		title={m.tweak_discard_title()}
		description={m.tweak_discard_description()}
		cancelLabel={m.action_cancel()}
		confirmLabel={m.tweak_discard_confirm()}
		confirmTone="danger"
		onConfirm={discardTweak}
	/>
</div>
