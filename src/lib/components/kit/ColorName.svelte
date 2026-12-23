<script lang="ts">
	import { cn } from '#lib/ui/cn';

	type Props = {
		name: string;
		class?: string;
	};

	let { name, class: className = '' }: Props = $props();
</script>

<span
	class={cn(
		'inline-flex items-center font-sans text-[14px] leading-[16px] font-normal text-scheme-ink opacity-60',
		className
	)}
>
	{name}
</span>
