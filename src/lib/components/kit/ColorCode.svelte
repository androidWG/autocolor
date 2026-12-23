<script lang="ts">
	import { formatHex } from '#lib/color/color';
	import { cn } from '#lib/ui/cn';

	type Props = {
		hex: string;
		variant?: 'glass' | 'transparent';
		class?: string;
	};

	let { hex, variant = 'glass', class: className = '' }: Props = $props();
	let label = $derived(formatHex(hex).slice(1).toUpperCase());
</script>

<span
	class={cn(
		'material-color-code inline-flex h-[38px] shrink-0 items-center justify-center rounded-color-code px-3 py-2.5 font-mono text-[24px] leading-[28px] font-bold uppercase',
		className
	)}
	data-variant={variant}
>
	{label}
</span>
