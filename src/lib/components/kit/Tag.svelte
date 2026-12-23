<script lang="ts">
	import type { Snippet } from 'svelte';
	import CheckIcon from '@lucide/svelte/icons/check';
	import XIcon from '@lucide/svelte/icons/x';
	import { cn } from '#lib/ui/cn';

	type Props = {
		tone?: 'pass' | 'fail' | 'neutral';
		class?: string;
		children: Snippet;
	};

	let { tone = 'neutral', class: className = '', children }: Props = $props();
</script>

<span
	class={cn(
		'material-tag inline-flex h-5 items-center gap-1 overflow-hidden rounded-tag pr-2 pl-2 font-display text-[11px] leading-[12px] font-bold whitespace-nowrap select-none data-[tone=fail]:pr-0 data-[tone=pass]:pr-0',
		className
	)}
	data-tone={tone}
>
	<span class="flex items-center">{@render children()}</span>
	{#if tone !== 'neutral'}
		<span class="grid h-[18px] w-[26px] shrink-0 place-items-center" aria-hidden="true">
			{#if tone === 'pass'}
				<CheckIcon size={14} strokeWidth={2} />
			{:else}
				<XIcon size={14} strokeWidth={2} />
			{/if}
		</span>
	{/if}
</span>
