<script lang="ts">
	import type { Snippet } from 'svelte';
	import CheckIcon from '@lucide/svelte/icons/check';
	import XIcon from '@lucide/svelte/icons/x';
	import { tagBaseClass, tagFailClass, tagNeutralClass, tagPassClass } from '#lib/ui';

	type Props = {
		tone?: 'pass' | 'fail' | 'neutral';
		class?: string;
		children: Snippet;
	};

	let { tone = 'neutral', class: className = '', children }: Props = $props();

	let classes = $derived(
		[
			tagBaseClass,
			tone === 'pass' ? tagPassClass : tone === 'fail' ? tagFailClass : tagNeutralClass,
			tone === 'neutral' ? 'pr-2' : '',
			className
		]
			.filter(Boolean)
			.join(' ')
	);
</script>

<span class={classes}>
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
