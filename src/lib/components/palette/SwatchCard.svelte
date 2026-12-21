<script lang="ts">
	import { untrack } from 'svelte';
	import { Popover, Tooltip } from 'bits-ui';
	import ContrastIcon from '@lucide/svelte/icons/contrast';
	import GripIcon from '@lucide/svelte/icons/grip';
	import LockIcon from '@lucide/svelte/icons/lock';
	import LockOpenIcon from '@lucide/svelte/icons/lock-open';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import Rows3Icon from '@lucide/svelte/icons/rows-3';
	import SquarePenIcon from '@lucide/svelte/icons/square-pen';
	import XIcon from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import { formatHex } from '#lib/color';
	import { nearestColorName } from '#lib/color-names';
	import { cn } from '#lib/ui';
	import { controlsState, dropTarget, moveTarget } from '#lib/swatch-controls';
	import ColorEditor from '#lib/components/ColorEditor.svelte';
	import SwatchSurface from '#lib/components/SwatchSurface.svelte';
	import ColorCode from '#lib/components/kit/ColorCode.svelte';
	import ColorName from '#lib/components/kit/ColorName.svelte';
	import GlassTooltip from '#lib/components/kit/GlassTooltip.svelte';
	import GlassTooltipGroup from '#lib/components/kit/GlassTooltipGroup.svelte';
	import SwatchOverlay from '#lib/components/kit/SwatchOverlay.svelte';
	import type { GlassTooltipPayload } from '#lib/tooltip';

	type Props = {
		hex: string;
		index: number;
		total: number;
		locked: boolean;
		disabled?: boolean;
		onRemove: () => void;
		onToggleLock: () => void;
		onCopyHex: (hex: string) => void;
		onAdd: () => void;
		onMove: (from: number, to: number) => void;
		onHexChange: (hex: string) => void;
		onContrast: () => void;
	};

	let {
		hex,
		index,
		total,
		locked,
		disabled = false,
		onRemove,
		onToggleLock,
		onCopyHex,
		onAdd,
		onMove,
		onHexChange,
		onContrast
	}: Props = $props();

	let pickerOpen = $state(false);
	let shadesOpen = $state(false);
	let collapseOnToggle = $state(false);
	let editButton = $state<HTMLButtonElement | null>(null);
	let isDragging = $state(false);
	let dropSide = $state<'before' | 'after' | null>(null);
	let hovered = $state(false);
	let focused = $state(false);
	let root = $state<HTMLDivElement | null>(null);
	let wasLocked = untrack(() => locked);

	const pickerContentId = $props.id();

	let hexLabel = $derived(formatHex(hex));
	let colourName = $derived(nearestColorName(hexLabel) ?? hexLabel.slice(1).toUpperCase());
	let active = $derived(
		!disabled && (hovered || focused || isDragging || pickerOpen || shadesOpen)
	);
	let controls = $derived(controlsState({ active, locked, collapseOnToggle }));
	let controlsCollapsed = $derived(controls === 'collapsed' || controls === 'locked-rest');

	const controlsTether = Tooltip.createTether<GlassTooltipPayload>();
	const actionsTether = Tooltip.createTether<GlassTooltipPayload>();

	const controlButtonClass =
		'material-swatch-button relative grid shrink-0 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-scheme-ink';
	const actionButtonClass =
		'material-swatch-button relative grid shrink-0 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent';

	$effect(() => {
		if (isDragging) pickerOpen = false;
	});

	$effect(() => {
		const isLocked = locked;
		const isActive = active;
		if (isLocked && !wasLocked && isActive) collapseOnToggle = true;
		else if (!isLocked || !isActive) collapseOnToggle = false;
		wasLocked = isLocked;
	});

	$effect(() => {
		if (!root) return;
		const enter = () => (hovered = true);
		const leave = (event: PointerEvent) => {
			const next = event.relatedTarget as Node | null;
			if (!next || !root?.contains(next)) hovered = false;
		};
		root.addEventListener('pointerenter', enter);
		root.addEventListener('pointerleave', leave);
		return () => {
			root?.removeEventListener('pointerenter', enter);
			root?.removeEventListener('pointerleave', leave);
		};
	});

	function dragTriggerProps(props: Record<string, unknown>): Record<string, unknown> {
		// Tooltip triggers default to button attributes; the grip is a plain draggable handle.
		const rest = { ...props };
		delete rest.disabled;
		delete rest.type;
		delete rest.tabindex;
		return rest;
	}

	function startDrag(event: DragEvent) {
		event.dataTransfer?.setData('text/plain', String(index));
		if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
		isDragging = true;
		pickerOpen = false;
	}

	function endDrag() {
		isDragging = false;
		dropSide = null;
	}

	function dragOver(event: DragEvent) {
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		const box =
			event.currentTarget instanceof HTMLElement
				? event.currentTarget.getBoundingClientRect()
				: null;
		if (!box) return;
		dropSide = event.clientX > box.left + box.width / 2 ? 'after' : 'before';
	}

	function drop(event: DragEvent) {
		event.preventDefault();
		const from = Number(event.dataTransfer?.getData('text/plain'));
		const side = dropSide;
		dropSide = null;
		if (!Number.isInteger(from) || side === null) return;
		const target = dropTarget(index, side, from);
		if (target === null) return;
		onMove(from, target);
	}

	function gripKeys(event: KeyboardEvent) {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		const delta = event.key === 'ArrowLeft' ? -1 : 1;
		const target = moveTarget(index, delta, total);
		if (target !== index) onMove(index, target);
	}
</script>

<div
	class={cn(
		'group/swatch relative min-w-0 flex-1 cursor-default',
		'rounded-[24px]',
		disabled ? 'opacity-40' : '',
		isDragging ? 'outline-2 outline-offset-[-6px] outline-white/90 outline-dashed' : ''
	)}
	style="background-color: {hexLabel}"
	role="listitem"
	data-locked={locked ? 'true' : 'false'}
	data-shades-open={shadesOpen ? 'true' : undefined}
	data-picker-open={pickerOpen ? 'true' : undefined}
	bind:this={root}
	onfocusin={(event) => {
		focused = event.target instanceof Element && event.target.matches(':focus-visible');
	}}
	onfocusout={() => {
		focused = false;
	}}
	ondragover={dragOver}
	ondragleave={() => (dropSide = null)}
	ondrop={drop}
>
	<div class="pointer-events-none absolute inset-0 bg-app-bg" aria-hidden="true"></div>
	<SwatchOverlay {hex} class="relative size-full">
		<SwatchSurface
			{hex}
			notchOpen={active}
			notchWidth={87}
			notchDepth={43}
			topRadius={24}
			bottomRadius={24}
			class="size-full"
		>
			<div class="relative flex size-full flex-col items-center">
				{#if dropSide === 'before'}
					<span class="pointer-events-none absolute inset-y-0 left-0 z-[20] w-[3px] bg-app-accent"
					></span>
				{:else if dropSide === 'after'}
					<span class="pointer-events-none absolute inset-y-0 right-0 z-[20] w-[3px] bg-app-accent"
					></span>
				{/if}

				<div class="material-swatch-controls" data-controls-state={controls}>
					<div
						class="material-swatch-controls-group"
						data-controls-group="before"
						inert={controlsCollapsed}
					>
						<GlassTooltip label={m.tool_remove()} tether={controlsTether}>
							{#snippet trigger(triggerProps)}
								<button
									{...triggerProps}
									type="button"
									class={controlButtonClass}
									aria-label={m.tool_remove()}
									onclick={onRemove}
								>
									<XIcon size={24} strokeWidth={2} aria-hidden="true" />
								</button>
							{/snippet}
						</GlassTooltip>
						<GlassTooltip label={m.tool_shades()} tether={controlsTether}>
							{#snippet trigger(triggerProps)}
								<button
									{...triggerProps}
									type="button"
									class={controlButtonClass}
									aria-label={m.tool_shades()}
									aria-pressed={shadesOpen}
									onclick={() => (shadesOpen = !shadesOpen)}
								>
									<Rows3Icon size={24} strokeWidth={2} aria-hidden="true" />
								</button>
							{/snippet}
						</GlassTooltip>
					</div>

					<GlassTooltip label={locked ? m.tool_unlock() : m.tool_lock()} tether={controlsTether}>
						{#snippet trigger(triggerProps)}
							<button
								{...triggerProps}
								type="button"
								class={controlButtonClass}
								aria-label={locked ? m.tool_unlock() : m.tool_lock()}
								aria-pressed={locked}
								onclick={onToggleLock}
							>
								<span class="material-swatch-lock-icon" data-locked={locked ? 'true' : 'false'}>
									<LockOpenIcon size={24} strokeWidth={2} aria-hidden="true" data-glyph="open" />
									<LockIcon size={24} strokeWidth={2} aria-hidden="true" data-glyph="closed" />
								</span>
							</button>
						{/snippet}
					</GlassTooltip>

					<div
						class="material-swatch-controls-group"
						data-controls-group="after"
						inert={controlsCollapsed}
					>
						<Popover.Root bind:open={pickerOpen}>
							<GlassTooltip label={m.tool_edit()} tether={controlsTether}>
								{#snippet trigger(triggerProps)}
									<button
										{...triggerProps}
										bind:this={editButton}
										type="button"
										class={controlButtonClass}
										aria-label={m.tool_edit()}
										aria-expanded={pickerOpen}
										aria-controls={pickerContentId}
										onclick={() => (pickerOpen = !pickerOpen)}
									>
										<SquarePenIcon size={24} strokeWidth={2} aria-hidden="true" />
									</button>
								{/snippet}
							</GlassTooltip>
							<Popover.Portal>
								<Popover.Content
									id={pickerContentId}
									customAnchor={editButton}
									side="bottom"
									sideOffset={10}
									trapFocus={false}
									role="dialog"
									class="z-[60] w-[268px] rounded-editor border border-line bg-panel p-3.5 shadow-lg outline-none"
									aria-label={m.editor_title()}
								>
									<ColorEditor
										{hex}
										onChange={onHexChange}
										onCopy={onCopyHex}
										onClose={() => (pickerOpen = false)}
									/>
								</Popover.Content>
							</Popover.Portal>
						</Popover.Root>
					</div>
				</div>

				<div class="pointer-events-none mt-auto flex flex-col items-center gap-2 pb-[76px]">
					<GlassTooltip label={m.tool_copy_hex()}>
						{#snippet trigger(triggerProps)}
							<button
								{...triggerProps}
								type="button"
								class="pointer-events-auto rounded-color-code outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-scheme-ink"
								aria-label={m.copy_hex({ hex: hexLabel })}
								onclick={() => onCopyHex(hexLabel)}
							>
								<ColorCode {hex} />
							</button>
						{/snippet}
					</GlassTooltip>
					<ColorName name={colourName} />
				</div>
			</div>
		</SwatchSurface>
	</SwatchOverlay>

	<div
		class={cn(
			'absolute top-0 left-1/2 z-30 flex h-9 w-[87px] -translate-x-1/2 items-center gap-0 pl-2 text-scheme-ink transition-opacity duration-200',
			active ? 'opacity-100' : 'opacity-0'
		)}
	>
		<GlassTooltip label={m.tool_drag()} tether={actionsTether}>
			{#snippet trigger(triggerProps)}
				<div
					{...dragTriggerProps(triggerProps as Record<string, unknown>)}
					role="button"
					tabindex="0"
					class="grid size-9 shrink-0 cursor-grab place-items-center rounded-full opacity-30 outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent data-[dragging=true]:cursor-grabbing"
					data-dragging={isDragging ? 'true' : undefined}
					aria-label={m.tool_drag()}
					aria-keyshortcuts="ArrowLeft ArrowRight"
					draggable="true"
					ondragstart={startDrag}
					ondragend={endDrag}
					onkeydown={gripKeys}
				>
					<GripIcon size={18} strokeWidth={2} aria-hidden="true" />
				</div>
			{/snippet}
		</GlassTooltip>
		<GlassTooltip label={m.tool_contrast()} tether={actionsTether}>
			{#snippet trigger(triggerProps)}
				<button
					{...triggerProps}
					type="button"
					class={actionButtonClass}
					data-size="sm"
					aria-label={m.tool_contrast()}
					onclick={onContrast}
				>
					<ContrastIcon size={18} strokeWidth={2} aria-hidden="true" />
				</button>
			{/snippet}
		</GlassTooltip>
	</div>

	<GlassTooltipGroup tether={controlsTether} />
	<GlassTooltipGroup tether={actionsTether} />

	{#if index < total - 1}
		<button
			type="button"
			class={cn(
				'absolute top-1/2 right-0 z-30 grid size-[68px] translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-app-bg text-app-ink shadow-[var(--elevation-medium)] transition-[opacity,scale] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent',
				hovered
					? 'scale-100 opacity-100'
					: 'scale-90 opacity-0 focus-visible:scale-100 focus-visible:opacity-100'
			)}
			aria-label={m.tool_add()}
			onclick={onAdd}
		>
			<PlusIcon size={32} strokeWidth={2} aria-hidden="true" />
		</button>
	{/if}
</div>
