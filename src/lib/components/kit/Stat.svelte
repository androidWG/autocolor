<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import { cn } from '#lib/ui/cn';

	type Props = {
		label: string;
		value: string;
		variant?: 'label' | 'icon';
		icon?: LucideIcon;
		class?: string;
	};

	let { label, value, variant = 'label', icon: Icon, class: className = '' }: Props = $props();

	let parts = $derived(value.split(':'));
</script>

{#snippet valueParts(classString: string)}
	<span class={classString}>
		{#each parts as part, index (index)}
			{#if index > 0}<span class="text-scheme-ink-muted">:</span>{/if}<span>{part}</span>
		{/each}
	</span>
{/snippet}

<div class={cn('inline-flex h-5 items-center justify-center gap-2', className)}>
	{#if variant === 'icon'}
		{#if Icon}
			<Icon
				class="size-[18px] shrink-0 text-scheme-ink-muted"
				strokeWidth={1.8}
				aria-hidden="true"
			/>
		{/if}
		<span class="sr-only">{label}</span>
		{@render valueParts('font-mono text-[18px] leading-[24px] font-normal text-scheme-ink')}
	{:else}
		<span
			class="font-display text-[16px] leading-[20px] font-bold tracking-[0.07em] text-scheme-ink-muted uppercase"
		>
			{label}
		</span>
		{@render valueParts(
			'font-mono text-[16px] leading-[20px] font-normal tracking-[0.07em] text-scheme-ink uppercase'
		)}
	{/if}
</div>
