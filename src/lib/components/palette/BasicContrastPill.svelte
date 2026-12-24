<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import CheckIcon from '@lucide/svelte/icons/check';
	import XIcon from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import { basicContrastPass } from '#lib/palette/contrast';
	import {
		CONTRAST_TARGET_HEX,
		hasContrastDragType,
		type ContrastTarget
	} from '#lib/palette/contrast-selection';
	import type { GlassTooltipPayload } from '#lib/ui/tooltip';
	import GlassTooltip from '#lib/components/kit/GlassTooltip.svelte';
	import GlassTooltipGroup from '#lib/components/kit/GlassTooltipGroup.svelte';

	type Props = {
		hex: string;
		disabled?: boolean;
		onTarget: (target: ContrastTarget) => void;
	};

	let { hex, disabled = false, onTarget }: Props = $props();

	const tether = Tooltip.createTether<GlassTooltipPayload>();

	let blackPass = $derived(basicContrastPass(hex, CONTRAST_TARGET_HEX.black));
	let whitePass = $derived(basicContrastPass(hex, CONTRAST_TARGET_HEX.white));

	function hasContrastDrag(event: DragEvent): boolean {
		const types = event.dataTransfer?.types;
		return types ? hasContrastDragType(Array.from(types)) : false;
	}

	function badgeDragOver(event: DragEvent) {
		if (!hasContrastDrag(event)) return;
		event.preventDefault();
		event.stopPropagation();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
	}

	function badgeDrop(event: DragEvent, target: ContrastTarget) {
		if (!hasContrastDrag(event)) return;
		event.preventDefault();
		event.stopPropagation();
		onTarget(target);
	}
</script>

{#snippet badge(target: ContrastTarget, pass: boolean, shortcut: string)}
	{@const targetLabel = target === 'black' ? m.contrast_target_black() : m.contrast_target_white()}
	{@const label = m.contrast_target_result({
		target: targetLabel,
		result: pass ? m.contrast_pass() : m.contrast_fail()
	})}
	<GlassTooltip label={targetLabel} {tether}>
		{#snippet trigger(triggerProps)}
			<button
				{...triggerProps}
				type="button"
				class="material-contrast-check relative grid shrink-0 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-scheme-ink"
				data-target={target}
				data-result={pass ? 'pass' : 'fail'}
				aria-label={label}
				aria-keyshortcuts={shortcut}
				aria-disabled={disabled ? 'true' : undefined}
				onclick={() => {
					if (!disabled) onTarget(target);
				}}
				ondragover={badgeDragOver}
				ondrop={(event) => badgeDrop(event, target)}
			>
				<span class="material-contrast-check-icon" aria-hidden="true">
					<CheckIcon size={16} strokeWidth={2} data-glyph="pass" />
					<XIcon size={16} strokeWidth={2} data-glyph="fail" />
				</span>
			</button>
		{/snippet}
	</GlassTooltip>
{/snippet}

<div
	class="material-contrast-pill flex items-center gap-[14px] pr-[9px] pl-[17px]"
	role="group"
	aria-label={m.contrast_pill_label()}
>
	<svg
		class="size-6 shrink-0"
		viewBox="0 0 24 24"
		fill="none"
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
		focusable="false"
	>
		<path
			d="M21.5422 9C20.2679 4.94289 16.4776 2 12 2C6.47715 2 2 6.47715 2 12C2 17.5228 6.47715 22 12 22M12 18C12.6879 18 13.3636 17.8819 14 17.6569M17.1962 9C16.9362 8.54971 16.6167 8.13139 16.2426 7.75736C15.1174 6.63214 13.5913 6 12 6V9M17 12V22M17 12H12.625C12.4592 12 12.3003 12.0658 12.1831 12.1831C12.0658 12.3003 12 12.4592 12 12.625V13.875M17 12H21.375C21.5408 12 21.6997 12.0658 21.8169 12.1831C21.9342 12.3003 22 12.4592 22 12.625V13.875M17 22H15.125M17 22H18.875"
		/>
	</svg>
	<div class="flex h-9 items-center gap-2.5">
		{@render badge('black', blackPass, 'B')}
		{@render badge('white', whitePass, 'W')}
	</div>
	<GlassTooltipGroup {tether} />
</div>
