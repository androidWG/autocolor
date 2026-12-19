<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import { statIconValueClass, statLabelClass, statValueClass } from '#lib/ui';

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

<div
	class={['inline-flex h-5 items-center justify-center gap-2', className].filter(Boolean).join(' ')}
>
	{#if variant === 'icon'}
		{#if Icon}
			<Icon
				class="size-[18px] shrink-0 text-scheme-ink-muted"
				strokeWidth={1.8}
				aria-hidden="true"
			/>
		{/if}
		<span class="sr-only">{label}</span>
		{@render valueParts(statIconValueClass)}
	{:else}
		<span class={statLabelClass}>{label}</span>
		{@render valueParts(statValueClass)}
	{/if}
</div>
