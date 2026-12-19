<script lang="ts">
	import type { Snippet } from 'svelte';
	import { glassSurfaceClass } from '#lib/ui';

	type Props = {
		class?: string;
		children?: Snippet;
	};

	let { class: className = '', children }: Props = $props();
</script>

<div class={[glassSurfaceClass, className].filter(Boolean).join(' ')}>
	{@render children?.()}
</div>
