<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { formatHex } from '#lib/color/color';
	import {
		formatShadeDelta,
		formatShadeDeltaLabel,
		shadeLadder,
		type ShadeRow
	} from '#lib/color/shades';
	import { overlayToneFor } from '#lib/state/overlay';
	import { cn } from '#lib/ui/cn';

	type Props = {
		id: string;
		hex: string;
		anchorHex?: string | null;
		onSelect: (hex: string) => void;
		onExit: () => void;
		class?: string;
	};

	let { id, hex, anchorHex = null, onSelect, onExit, class: className = '' }: Props = $props();

	let ladder = $derived(shadeLadder(hex, anchorHex));

	function activateRow(row: ShadeRow) {
		if (row.selected) {
			onExit();
			return;
		}
		onSelect(row.hex);
	}

	function rowKeydown(event: KeyboardEvent, row: ShadeRow) {
		if (event.key !== 'Enter' && event.key !== ' ' && event.code !== 'Space') return;
		event.preventDefault();
		event.stopPropagation();
		if (event.repeat) return;
		activateRow(row);
	}
</script>

<div
	{id}
	role="group"
	aria-label={m.tool_shades()}
	data-shades-view
	class={cn('flex size-full min-h-0 flex-col overflow-hidden rounded-[24px]', className)}
>
	{#each ladder.rows as row, index (row.hex)}
		{@const hexLabel = formatHex(row.hex).slice(1).toUpperCase()}
		{@const deltaValue = formatShadeDelta(row.deltaL)}
		{@const deltaLabel = formatShadeDeltaLabel(row.deltaL)}
		<button
			type="button"
			data-shade-row
			data-selected={row.selected ? 'true' : 'false'}
			data-overlay-tone={overlayToneFor(row.hex)}
			class={cn(
				'material-color-shade flex min-h-0 w-full min-w-0 flex-1 items-center justify-between overflow-hidden px-4 text-left text-scheme-ink',
				index === 0 ? 'pt-3 pb-2' : index === ladder.rows.length - 1 ? 'pt-2 pb-3' : 'py-2'
			)}
			style:background-color={formatHex(row.hex)}
			aria-current={row.selected ? 'true' : undefined}
			aria-label={row.selected
				? m.shades_base_exit({ hex: hexLabel })
				: m.shades_row_use({ hex: hexLabel, delta: deltaValue })}
			onclick={() => activateRow(row)}
			onkeydown={(event) => rowKeydown(event, row)}
		>
			<span class="flex min-w-0 items-center gap-2">
				<span
					class="material-color-shade-dot size-2 shrink-0 rounded-full bg-current"
					aria-hidden="true"
				></span>
				<span
					class="material-color-shade-label min-w-0 truncate font-mono text-[18px] leading-6 font-normal uppercase"
				>
					{hexLabel}
				</span>
			</span>
			<span
				class="material-color-shade-delta shrink-0 font-mono text-[12px] leading-4 font-normal text-scheme-ink-muted"
			>
				{deltaLabel}
			</span>
		</button>
	{/each}
</div>
