<script lang="ts">
	import { Dialog as BitsDialog } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import { getSurfaceContext } from '#lib/state/surface';
	import { cn } from '#lib/ui/cn';
	import Button from './Button.svelte';

	type Props = {
		open?: boolean;
		title: string;
		description?: string;
		cancelLabel: string;
		confirmLabel?: string;
		confirmTone?: 'neutral' | 'danger';
		cancelDisabled?: boolean;
		confirmDisabled?: boolean;
		onCancel?: () => void;
		onConfirm?: () => void;
		class?: string;
		children?: Snippet;
	};

	let {
		open = $bindable(false),
		title,
		description,
		cancelLabel,
		confirmLabel,
		confirmTone = 'neutral',
		cancelDisabled = false,
		confirmDisabled = false,
		onCancel,
		onConfirm,
		class: className = '',
		children
	}: Props = $props();

	const surface = getSurfaceContext();
	let state: 'open' | 'closed' = $derived(open ? 'open' : 'closed');

	function cancel(): void {
		if (cancelDisabled) return;
		open = false;
		onCancel?.();
	}

	function confirm(): void {
		if (confirmDisabled) return;
		open = false;
		onConfirm?.();
	}
</script>

<BitsDialog.Root bind:open>
	<BitsDialog.Portal>
		<BitsDialog.Overlay
			class="fixed inset-0 z-50 motion-dialog-overlay bg-scrim backdrop-blur-[2px]"
		/>
		<BitsDialog.Content
			data-theme={surface.theme}
			data-overlay-tone={surface.overlayTone}
			class={cn(
				'material-dialog fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[349px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 motion-dialog-panel flex-col gap-4 overflow-y-auto rounded-dialog p-4 outline-none',
				className
			)}
		>
			<div class="flex w-full flex-col gap-3">
				<BitsDialog.Title
					class="text-center font-display text-[28px] leading-[30px] font-bold text-scheme-ink"
				>
					{title}
				</BitsDialog.Title>
				{#if description}
					<BitsDialog.Description
						data-state={state}
						class="motion-dialog-body font-sans text-[16px] leading-[21px] font-normal text-scheme-ink"
					>
						{description}
					</BitsDialog.Description>
				{/if}
				{#if children}
					<div class="flex w-full flex-col gap-3">{@render children()}</div>
				{/if}
			</div>
			<div class="flex h-8 w-full items-stretch gap-4">
				<Button
					variant="filled"
					{state}
					action="cancel"
					disabled={cancelDisabled}
					class="h-8 flex-1 motion-dialog-action"
					onclick={cancel}
				>
					{cancelLabel}
				</Button>
				{#if confirmLabel}
					<Button
						variant="filled"
						tone={confirmTone}
						{state}
						action="confirm"
						disabled={confirmDisabled}
						class="h-8 flex-1 motion-dialog-action"
						onclick={confirm}
					>
						{confirmLabel}
					</Button>
				{/if}
			</div>
		</BitsDialog.Content>
	</BitsDialog.Portal>
</BitsDialog.Root>
