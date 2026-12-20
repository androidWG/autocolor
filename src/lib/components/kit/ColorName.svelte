<script lang="ts">
	import { cn } from '#lib/ui';

	type Props = {
		name: string;
		class?: string;
	};

	let { name, class: className = '' }: Props = $props();
</script>

<span
	class={cn(
		'inline-flex items-center font-sans text-[14px] leading-[16px] font-medium text-scheme-ink-muted',
		className
	)}
>
	{name}
</span>
