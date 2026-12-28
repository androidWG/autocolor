<script lang="ts">
	import { untrack } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import type { PickerColorFormat } from '#lib/color/color';
	import { handleShortcutEvent } from '#lib/browser/shortcuts';
	import { addContrastTarget, addMidpoint, moveSlot, removeAt } from '#lib/palette/operations';
	import { contrastViewFor } from '#lib/palette/contrast';
	import {
		contrastHintFor,
		pickContrastIndex,
		startContrastSelection,
		type ContrastSelection,
		type ContrastTarget
	} from '#lib/palette/contrast-selection';
	import { selectShadeColour } from '#lib/palette/shades';
	import { MAX_SLOTS } from '#lib/state/schema';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';

	type Props = {
		colours?: string[];
		locked?: boolean[];
		shadeAnchors?: (string | null)[];
		theme?: 'light' | 'dark';
		colorFormat?: PickerColorFormat;
	};

	let {
		colours: initialColours = ['1d2b2a', '8fd0c0'],
		locked: initialLocked = [false, false],
		shadeAnchors: initialShadeAnchors = [],
		theme = 'light',
		colorFormat: initialFormat = 'hex'
	}: Props = $props();

	let colours = $state<string[]>(untrack(() => [...initialColours]));
	let locked = $state<boolean[]>(untrack(() => [...initialLocked]));
	let shadeAnchors = $state<(string | null)[]>(
		untrack(() => initialColours.map((_, index) => initialShadeAnchors[index] ?? null))
	);
	let version = $state(0);
	let colorFormat = $state<PickerColorFormat>(untrack(() => initialFormat));
	let contrastPair = $state<[number, number] | null>(null);
	let contrastSelection = $state<ContrastSelection | null>(null);
	let contrastDragHover = $state<number | null>(null);
	let contrastPointerDragging = false;
	let contrastDragHandled = false;

	function apply(result: { colours: string[]; locked: boolean[]; changed: boolean }): boolean {
		if (!result.changed) return false;
		colours = result.colours;
		locked = result.locked;
		return true;
	}

	function addAfter(index: number) {
		const result = addMidpoint(colours, locked, index);
		if (!result) return;
		apply(result);
		version += 1;
	}

	function remove(index: number) {
		const result = removeAt(colours, locked, index);
		if (!result) return;
		apply(result);
		version += 1;
	}

	function move(from: number, to: number) {
		if (apply(moveSlot(colours, locked, from, to))) version += 1;
	}

	function toggleLock(index: number) {
		locked = locked.map((value, current) => (current === index ? !value : value));
	}

	function setHex(index: number, value: string) {
		colours = colours.map((colour, current) => (current === index ? value : colour));
	}

	function selectShade(index: number, value: string) {
		const result = selectShadeColour(colours, shadeAnchors, index, value);
		if (!result) return;
		colours = result.colours;
		shadeAnchors = result.shadeAnchors;
	}

	function cancelContrastSelection() {
		contrastSelection = null;
		contrastDragHover = null;
		contrastPointerDragging = false;
		contrastDragHandled = false;
	}

	function completeContrastPair(pair: [number, number]) {
		contrastPair = [pair[0], pair[1]];
		contrastSelection = null;
		contrastDragHover = null;
		contrastPointerDragging = false;
		contrastDragHandled = false;
	}

	function selectContrastSource(index: number) {
		if (contrastPair || contrastSelection) return;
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
		colours = result.colours;
		locked = result.locked;
		version += 1;
		completeContrastPair(result.pair);
	}

	function handleContrastDragStart(index: number) {
		if (contrastPair) return;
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

	function onKeydown(event: KeyboardEvent) {
		handleShortcutEvent(
			event,
			colours.length,
			(action) => {
				if (action.type === 'contrast-start') {
					if (!contrastPair && !contrastSelection) {
						contrastSelection = startContrastSelection();
						contrastDragHover = null;
					}
				} else if (action.type === 'contrast-pick') pickContrast(action.index);
				else if (action.type === 'contrast-target') applyContrastTarget(action.target);
				else if (action.type === 'contrast-cancel') cancelContrastSelection();
			},
			contrastSelection
		);
	}
</script>

<svelte:window onkeydown={onKeydown} />

<Tooltip.Provider delayDuration={0}>
	<div class="flex h-[600px] flex-col bg-app-bg" data-theme={theme}>
		<main class="flex min-h-0 flex-1 gap-2 px-4 pb-4" role="list">
			{#key version}
				{#each colours as hex, index (index)}
					{@const compared =
						contrastPair !== null && (index === contrastPair[0] || index === contrastPair[1])}
					{@const contrastModel =
						compared && contrastPair ? contrastViewFor(index, colours, contrastPair) : null}
					{@const contrastDrag =
						contrastSelection?.phase === 'awaiting-target' &&
						contrastSelection.sourceIndex === index
							? 'out'
							: contrastDragHover === index
								? 'in'
								: null}
					{@const contrastHint = contrastHintFor(contrastSelection, index, colours.length)}
					<SwatchCard
						{hex}
						{index}
						total={colours.length}
						locked={locked[index] ?? false}
						disabled={contrastPair !== null && !compared}
						contrast={contrastModel}
						{contrastDrag}
						{contrastHint}
						contrastTargetDisabled={colours.length >= MAX_SLOTS}
						onRemove={() => remove(index)}
						onToggleLock={() => toggleLock(index)}
						onCopyHex={() => {}}
						onAdd={() => addAfter(index)}
						onMove={move}
						onHexChange={(value: string) => setHex(index, value)}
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
						onCopyText={() => {}}
						shadeAnchor={shadeAnchors[index] ?? null}
						onShadeSelect={(value: string) => selectShade(index, value)}
					/>
				{/each}
			{/key}
		</main>
	</div>
</Tooltip.Provider>
