<script lang="ts">
	import type { IconName } from '../icons';

	let { name, class: className = '' }: { name: IconName; class?: string } = $props();
</script>

<svg
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width={name === 'remove' || name === 'add' ? 2 : 1.8}
	stroke-linecap="round"
	stroke-linejoin="round"
	class={className}
	aria-hidden="true"
>
	{#if name === 'remove'}
		<path d="M6 6l12 12M18 6L6 18" />
	{:else if name === 'drag'}
		<path d="M4 12h16" />
		<path d="M8 8l-4 4 4 4" />
		<path d="M16 8l4 4-4 4" />
	{:else if name === 'copy'}
		<rect x="8" y="8" width="12" height="12" rx="2.5" />
		<path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4H6.5A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8" />
	{:else if name === 'lock'}
		<rect x="5" y="10.5" width="14" height="9.5" rx="2.2" />
		<path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" />
		<circle cx="12" cy="15" r="1.1" fill="currentColor" stroke="none" />
	{:else if name === 'unlock'}
		<rect x="5" y="10.5" width="14" height="9.5" rx="2.2" />
		<path d="M8.5 10.5V8a3.5 3.5 0 0 1 6.8-1.2" />
		<circle cx="12" cy="15" r="1.1" fill="currentColor" stroke="none" />
	{:else if name === 'edit'}
		<path d="M4 20h4.2L19 9.2a2.2 2.2 0 0 0 0-3.1l-1.1-1.1a2.2 2.2 0 0 0-3.1 0L4 15.8z" />
		<path d="M14.5 6.5l3 3" />
	{:else if name === 'add'}
		<path d="M12 5v14M5 12h14" />
	{/if}
</svg>
