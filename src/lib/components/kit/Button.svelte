<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/ui/cn';

	type Props = {
		variant?: 'filled' | 'clear';
		tone?: 'neutral' | 'danger';
		disabled?: boolean;
		state?: 'open' | 'closed';
		action?: string;
		class?: string;
		onclick?: (event: MouseEvent) => void;
		children: Snippet;
	};

	let {
		variant = 'filled',
		tone = 'neutral',
		disabled = false,
		state,
		action,
		class: className = '',
		onclick,
		children
	}: Props = $props();
</script>

<button
	type="button"
	class={cn(
		'material-button inline-flex h-8 items-center justify-center gap-2 rounded-control px-[15px] py-2 font-sans text-[14px] leading-[16px] font-normal whitespace-nowrap outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent focus-visible:outline-solid',
		className
	)}
	data-variant={variant}
	data-tone={tone}
	data-state={state}
	data-action={action}
	{disabled}
	{onclick}
>
	{@render children()}
</button>
