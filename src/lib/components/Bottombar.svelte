<script lang="ts">
	const SMALL_BUTTON =
		'inline-flex items-center justify-center gap-2 rounded-panel border border-line-strong bg-panel px-3 py-1.5 text-xs text-ink shadow-sm transition-colors duration-150 ease-out hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';
	import { Slider } from 'bits-ui';
	import { m } from '#lib/paraglide/messages.js';

	let {
		count,
		max,
		status,
		error,
		onSize,
		onLockAll,
		onUnlockAll,
		onExport
	}: {
		count: number;
		max: number;
		status: string;
		error: boolean;
		onSize: (count: number) => void;
		onLockAll: () => void;
		onUnlockAll: () => void;
		onExport: () => void;
	} = $props();
</script>

<footer
	class="relative z-20 flex items-center gap-6 border-t border-line bg-panel px-4 py-2.5 max-[720px]:flex-wrap max-[720px]:gap-3"
>
	<div class="flex items-center gap-2.5 text-xs text-muted">
		<span class="min-w-[62px]">{m.palette_size({ count })}</span>
		<Slider.Root
			type="single"
			value={count}
			min={2}
			{max}
			step={1}
			onValueChange={onSize}
			aria-label={m.palette_size({ count })}
			class="relative flex h-1 w-[140px] touch-none items-center rounded-full bg-line select-none"
		>
			<Slider.Range class="absolute h-full rounded-full bg-accent" />
			<Slider.Thumb
				index={0}
				class="block size-4 rounded-full border border-line-strong bg-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
			/>
		</Slider.Root>
	</div>

	<div class="flex items-center gap-2">
		<button class={SMALL_BUTTON} onclick={onLockAll}>{m.action_lock_all()}</button>
		<button class={SMALL_BUTTON} onclick={onUnlockAll}>{m.action_unlock_all()}</button>
		<button class={SMALL_BUTTON} onclick={onExport}>{m.action_export()}</button>
	</div>

	<p
		class="m-0 ml-auto min-h-[1em] text-xs text-muted max-[720px]:ml-0 max-[720px]:w-full"
		class:text-danger={error}
		aria-live="polite"
	>
		{status}
	</p>
</footer>
