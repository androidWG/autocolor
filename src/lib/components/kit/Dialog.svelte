<script lang="ts">
	import { Dialog as BitsDialog } from 'bits-ui';
	import type { Snippet } from 'svelte';
	import { getSurfaceContext } from '#lib/surface';
	import {
		dialogBodyInMotionClass,
		dialogBodyOutMotionClass,
		dialogCancelInMotionClass,
		dialogCancelOutMotionClass,
		dialogConfirmInMotionClass,
		dialogConfirmOutMotionClass,
		dialogContentClass,
		dialogOverlayClass
	} from '#lib/ui';
	import Button from './Button.svelte';

	type Props = {
		open?: boolean;
		title: string;
		description?: string;
		cancelLabel: string;
		confirmLabel?: string;
		confirmTone?: 'neutral' | 'danger';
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
		onCancel,
		onConfirm,
		class: className = '',
		children
	}: Props = $props();

	const surface = getSurfaceContext();
	const bodyMotionClass = $derived(open ? dialogBodyInMotionClass : dialogBodyOutMotionClass);
	const cancelMotionClass = $derived(open ? dialogCancelInMotionClass : dialogCancelOutMotionClass);
	const confirmMotionClass = $derived(
		open ? dialogConfirmInMotionClass : dialogConfirmOutMotionClass
	);

	function cancel(): void {
		open = false;
		onCancel?.();
	}

	function confirm(): void {
		open = false;
		onConfirm?.();
	}
</script>

<BitsDialog.Root bind:open>
	<BitsDialog.Portal>
		<BitsDialog.Overlay class={dialogOverlayClass} />
		<BitsDialog.Content
			data-theme={surface.theme}
			data-overlay-tone={surface.overlayTone}
			class={[dialogContentClass, className].filter(Boolean).join(' ')}
		>
			<div class="flex w-full flex-col gap-3">
				<BitsDialog.Title class="font-display text-[28px] leading-[30px] font-bold text-scheme-ink">
					{title}
				</BitsDialog.Title>
				<div class="relative h-0 w-full" aria-hidden="true">
					<div
						class="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-scheme-ink opacity-25"
					></div>
				</div>
				{#if description}
					<BitsDialog.Description
						class={[
							'font-sans text-[16px] leading-[21px] font-normal text-scheme-ink',
							bodyMotionClass
						]
							.filter(Boolean)
							.join(' ')}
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
					class={['h-8 flex-1', cancelMotionClass].join(' ')}
					onclick={cancel}
				>
					{cancelLabel}
				</Button>
				{#if confirmLabel}
					<Button
						variant="filled"
						tone={confirmTone}
						class={['h-8 flex-1', confirmMotionClass].join(' ')}
						onclick={confirm}
					>
						{confirmLabel}
					</Button>
				{/if}
			</div>
		</BitsDialog.Content>
	</BitsDialog.Portal>
</BitsDialog.Root>
