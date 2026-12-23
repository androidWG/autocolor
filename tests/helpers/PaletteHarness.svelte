<script lang="ts">
	import { untrack } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import type { PickerColorFormat } from '#lib/color/color';
	import { addMidpoint, moveSlot, removeAt } from '#lib/palette/operations';
	import SwatchCard from '#lib/components/palette/SwatchCard.svelte';

	type Props = {
		colours?: string[];
		locked?: boolean[];
		theme?: 'light' | 'dark';
		colorFormat?: PickerColorFormat;
	};

	let {
		colours: initialColours = ['1d2b2a', '8fd0c0'],
		locked: initialLocked = [false, false],
		theme = 'light',
		colorFormat: initialFormat = 'hex'
	}: Props = $props();

	let colours = $state<string[]>(untrack(() => [...initialColours]));
	let locked = $state<boolean[]>(untrack(() => [...initialLocked]));
	let version = $state(0);
	let colorFormat = $state<PickerColorFormat>(untrack(() => initialFormat));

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
						onFormatChange={(next: PickerColorFormat) => (colorFormat = next)}
						onCopyText={() => {}}
					/>
				{/each}
			{/key}
		</main>
	</div>
</Tooltip.Provider>
