<script lang="ts">
	import { Popover } from 'bits-ui';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import LockIcon from '@lucide/svelte/icons/lock';
	import LockOpenIcon from '@lucide/svelte/icons/lock-open';
	import MoveHorizontalIcon from '@lucide/svelte/icons/move-horizontal';
	import PencilIcon from '@lucide/svelte/icons/pencil';
	import PlusIcon from '@lucide/svelte/icons/plus';
	import XIcon from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import { formatHex, isLight } from '#lib/color';
	import ColorEditor from './ColorEditor.svelte';
	import ToolButton from './ToolButton.svelte';

	let {
		hex,
		index,
		total,
		locked,
		dragging,
		onRemove,
		onToggleLock,
		onCopyHex,
		onAdd,
		onMove,
		onHexChange,
		onDragStateChange
	}: {
		hex: string;
		index: number;
		total: number;
		locked: boolean;
		dragging: boolean;
		onRemove: () => void;
		onToggleLock: () => void;
		onCopyHex: (hex: string) => void;
		onAdd: () => void;
		onMove: (from: number, to: number) => void;
		onHexChange: (hex: string) => void;
		onDragStateChange: (active: boolean) => void;
	} = $props();

	let editorOpen = $state(false);
	let editButton = $state<HTMLButtonElement | null>(null);
	let isDragging = $state(false);
	let dropSide = $state<'before' | 'after' | null>(null);

	let dark = $derived(isLight(hex));
	let flipped = $derived(index >= total - 2);
	let hexLabel = $derived(formatHex(hex));

	const lockedClass =
		'after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-current after:opacity-35';
	const draggingClass = 'outline-2 outline-offset-[-6px] outline-dashed outline-white/90';
	const chipVisibleClass =
		'pointer-events-none absolute inset-0 rounded-xl bg-white/72 opacity-100 shadow-md transition-opacity duration-150 max-[720px]:bg-white/82';
	const chipHiddenClass =
		'pointer-events-none absolute inset-0 rounded-xl bg-white/72 opacity-0 shadow-md transition-opacity duration-150 group-hover/swatch:opacity-100 group-focus-within/swatch:opacity-100 max-[720px]:bg-white/82 max-[720px]:opacity-100';

	$effect(() => {
		if (dragging) editorOpen = false;
	});

	function startDrag(event: DragEvent) {
		event.dataTransfer?.setData('text/plain', String(index));
		if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
		isDragging = true;
		editorOpen = false;
		onDragStateChange(true);
	}

	function endDrag() {
		isDragging = false;
		dropSide = null;
		onDragStateChange(false);
	}

	function dragOver(event: DragEvent) {
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		const box =
			event.currentTarget instanceof HTMLElement
				? event.currentTarget.getBoundingClientRect()
				: null;
		if (!box) return;
		const vertical = window.matchMedia('(max-width: 720px)').matches;
		dropSide = vertical
			? event.clientY > box.top + box.height / 2
				? 'after'
				: 'before'
			: event.clientX > box.left + box.width / 2
				? 'after'
				: 'before';
	}

	function drop(event: DragEvent) {
		event.preventDefault();
		const from = Number(event.dataTransfer?.getData('text/plain'));
		const side = dropSide;
		dropSide = null;
		onDragStateChange(false);
		if (!Number.isInteger(from) || side === null) return;
		const target = index + (side === 'after' ? 1 : 0);
		onMove(from, from < target ? target - 1 : target);
	}
</script>

<div
	class="group/swatch @container relative flex min-w-0 flex-1 cursor-default flex-col items-center justify-end px-1.5 pb-[26px] max-[720px]:flex-row max-[720px]:items-center max-[720px]:justify-start max-[720px]:px-4 max-[720px]:py-0 {dark
		? 'text-ink'
		: 'text-white'} {locked ? lockedClass : ''} {isDragging ? draggingClass : ''}"
	style="background-color: {hexLabel}"
	role="listitem"
	ondragover={dragOver}
	ondragleave={() => (dropSide = null)}
	ondrop={drop}
>
	{#if dropSide === 'before'}
		<span
			class="pointer-events-none absolute inset-y-0 left-0 z-[5] w-[3px] bg-accent max-[720px]:inset-x-0 max-[720px]:top-0 max-[720px]:bottom-auto max-[720px]:h-[3px] max-[720px]:w-auto"
		></span>
	{:else if dropSide === 'after'}
		<span
			class="pointer-events-none absolute inset-y-0 right-0 z-[5] w-[3px] bg-accent max-[720px]:inset-x-0 max-[720px]:top-auto max-[720px]:bottom-0 max-[720px]:h-[3px] max-[720px]:w-auto"
		></span>
	{/if}

	<div
		class="relative z-[2] flex max-w-full flex-col items-center gap-1 max-[720px]:absolute max-[720px]:top-1/2 max-[720px]:left-4 max-[720px]:max-w-[calc(100%-240px)] max-[720px]:-translate-y-1/2 max-[720px]:items-start"
	>
		<button
			class="appearance-none rounded-lg border-0 bg-transparent px-[calc(30px/var(--slots,5))] py-1 text-[length:clamp(9px,calc(150px/var(--slots,5)),21px)] leading-tight font-bold tracking-[0.01em] whitespace-nowrap uppercase transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current max-[720px]:text-[length:clamp(13px,4.6vw,19px)] {dark
				? 'hover:bg-white/55'
				: 'hover:bg-ink/8'}"
			aria-label={m.copy_hex({ hex: hexLabel })}
			onclick={() => onCopyHex(hexLabel)}
		>
			{hexLabel}
		</button>
	</div>

	<div
		class="pointer-events-none absolute inset-x-0 top-1/2 z-[3] flex -translate-y-1/2 justify-center max-[720px]:justify-end"
	>
		<div
			class="pointer-events-auto relative flex flex-col gap-0.5 rounded-xl p-1 max-[720px]:mr-3 max-[720px]:flex-row"
		>
			<span class={dragging ? chipVisibleClass : chipHiddenClass}></span>

			<ToolButton
				label={m.tool_remove()}
				icon={XIcon}
				variant="remove"
				side={flipped ? 'left' : 'right'}
				visible={dragging}
				onclick={onRemove}
			/>
			<ToolButton
				label={m.tool_drag()}
				icon={MoveHorizontalIcon}
				side={flipped ? 'left' : 'right'}
				visible={dragging}
				draggable="true"
				ondragstart={startDrag}
				ondragend={endDrag}
			/>
			<ToolButton
				label={m.tool_copy()}
				icon={CopyIcon}
				side={flipped ? 'left' : 'right'}
				visible={dragging}
				onclick={() => onCopyHex(hexLabel)}
			/>
			<ToolButton
				label={locked ? m.tool_unlock() : m.tool_lock()}
				icon={locked ? LockIcon : LockOpenIcon}
				side={flipped ? 'left' : 'right'}
				pressed={locked}
				visible={locked || dragging}
				variant={locked ? 'chip' : 'default'}
				onclick={onToggleLock}
			/>

			<Popover.Root bind:open={editorOpen}>
				<ToolButton
					bind:buttonRef={editButton}
					label={m.tool_edit()}
					icon={PencilIcon}
					side={flipped ? 'left' : 'right'}
					visible={dragging}
					onclick={() => (editorOpen = true)}
				/>
				<Popover.Portal>
					<Popover.Content
						customAnchor={editButton}
						side="bottom"
						sideOffset={10}
						trapFocus={false}
						class="z-[60] w-[268px] rounded-editor border border-line bg-panel p-3.5 shadow-lg outline-none"
						aria-label={m.editor_title()}
					>
						<ColorEditor
							{hex}
							onChange={onHexChange}
							onCopy={onCopyHex}
							onClose={() => (editorOpen = false)}
						/>
					</Popover.Content>
				</Popover.Portal>
			</Popover.Root>
		</div>
	</div>

	{#if index < total - 1}
		<button
			class="absolute top-1/2 right-0 z-[4] grid size-[clamp(30px,calc(29px+5.5cqw),46px)] translate-x-1/2 -translate-y-1/2 scale-[0.7] place-items-center rounded-full border-2 border-white/90 bg-white/35 text-white opacity-0 shadow-sm backdrop-blur-[2px] transition-[opacity,transform,background-color,color] duration-150 ease-out group-hover/swatch:scale-100 group-hover/swatch:opacity-100 hover:bg-white/75 hover:text-ink focus-visible:scale-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white max-[720px]:hidden"
			aria-label={m.tool_add()}
			onclick={onAdd}
		>
			<PlusIcon class="block size-[52%]" />
		</button>
	{/if}
</div>
