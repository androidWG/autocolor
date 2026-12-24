<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import { cn } from '#lib/ui/cn';

	type Props = {
		label: string;
		value: string;
		variant?: 'label' | 'icon';
		icon?: LucideIcon;
		prefix?: string;
		suffix?: string;
		class?: string;
	};

	let {
		label,
		value,
		variant = 'label',
		icon: Icon,
		prefix = '',
		suffix = '',
		class: className = ''
	}: Props = $props();

	let parts = $derived(value.split(':'));
</script>

{#snippet valueParts()}
	<span
		class="inline-flex items-center font-mono text-[18px] leading-[24px] font-normal text-scheme-ink"
	>
		{#if prefix}<span class="text-scheme-ink-muted">{prefix}</span>{/if}
		{#each parts as part, index (index)}
			{#if index > 0}<span class="text-scheme-ink-muted">:</span>{/if}<span>{part}</span>
		{/each}
		{#if suffix}<span class="text-scheme-ink-muted">{suffix}</span>{/if}
	</span>
{/snippet}

<div class={cn('inline-flex h-5 items-center justify-center gap-2', className)}>
	{#if variant === 'icon'}
		{#if Icon}
			<Icon class="size-3.5 shrink-0 text-scheme-ink-muted" strokeWidth={1.8} aria-hidden="true" />
		{/if}
		<span class="sr-only">{label}</span>
		{@render valueParts()}
	{:else}
		<span
			class="font-display text-[14px] leading-[20px] font-bold tracking-[0.07em] text-scheme-ink-muted uppercase"
		>
			{label}
		</span>
		{@render valueParts()}
	{/if}
</div>
