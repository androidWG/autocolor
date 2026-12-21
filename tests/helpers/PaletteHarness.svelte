<script lang="ts">
	import { untrack } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import { m } from '#lib/paraglide/messages.js';
	import { formatHex, type PickerColorFormat } from '#lib/color';
	import { addMidpoint, moveSlot, removeAt } from '#lib/palette/operations';
	import { MAX_SLOTS, MIN_SLOTS } from '#lib/state/schema';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';

	type Props = {
		colours?: string[];
		locked?: boolean[];
		theme?: 'light' | 'dark';
		colorFormat?: PickerColorFormat;
		pickerVariant?: 'hex' | 'sliders';
	};

	let {
		colours: initialColours = ['1d2b2a', '8fd0c0'],
		locked: initialLocked = [false, false],
		theme = 'light',
		colorFormat: initialFormat = 'hex',
		pickerVariant: initialVariant = 'sliders'
	}: Props = $props();

	let colours = $state<string[]>(untrack(() => [...initialColours]));
	let locked = $state<boolean[]>(untrack(() => [...initialLocked]));
	let status = $state('');
	let error = $state(false);
	let version = $state(0);
	let colorFormat = $state<PickerColorFormat>(untrack(() => initialFormat));
	let pickerVariant = $state<'hex' | 'sliders'>(untrack(() => initialVariant));

	function apply(result: { colours: string[]; locked: boolean[]; changed: boolean }): boolean {
		if (!result.changed) return false;
		colours = result.colours;
		locked = result.locked;
		return true;
	}

	function addAfter(index: number) {
		const result = addMidpoint(colours, locked, index);
		if (!result) {
			if (colours.length >= MAX_SLOTS) {
				status = m.status_max_slots({ max: MAX_SLOTS });
				error = true;
			}
			return;
		}
		apply(result);
		version += 1;
		status = m.status_added({ hex: formatHex(result.colours[index + 1] ?? '') });
		error = false;
	}

	function remove(index: number) {
		const result = removeAt(colours, locked, index);
		if (!result) {
			if (colours.length <= MIN_SLOTS) {
				status = m.status_min_slots({ min: MIN_SLOTS });
				error = true;
			}
			return;
		}
		const removed = colours[index] ?? '';
		apply(result);
		version += 1;
		status = m.status_removed({ hex: formatHex(removed) });
		error = false;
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
</script>

<Tooltip.Provider delayDuration={0}>
	<div class="flex h-[600px] flex-col bg-app-bg" data-theme={theme}>
		<main class="flex min-h-0 flex-1 gap-2 px-4 pb-4" role="list">
			{#key version}
				{#each colours as hex, index (index)}
					<SwatchCard
						{hex}
						{index}
						total={colours.length}
						locked={locked[index] ?? false}
						onRemove={() => remove(index)}
						onToggleLock={() => toggleLock(index)}
						onCopyHex={() => {}}
						onAdd={() => addAfter(index)}
						onMove={move}
						onHexChange={(value: string) => setHex(index, value)}
						onContrast={() => {}}
						{colorFormat}
						{pickerVariant}
						onFormatChange={(next: PickerColorFormat) => (colorFormat = next)}
						onPickerVariantChange={(next: 'hex' | 'sliders') => (pickerVariant = next)}
						onCopyText={(text: string) => {
							status = m.status_copied({ hex: text });
						}}
					/>
				{/each}
			{/key}
		</main>
		<p class:text-danger={error} aria-live="polite">{status}</p>
	</div>
</Tooltip.Provider>
