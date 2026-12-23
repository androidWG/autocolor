<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/ui/cn';

	type Props = {
		class?: string;
		children?: Snippet;
	};

	let { class: className = '', children }: Props = $props();
</script>

<div class={cn('material-panel', className)}>
	{@render children?.()}
</div>
