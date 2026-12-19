<script lang="ts">
	import { formatHex } from '#lib/color';
	import { colorCodeClass, colorCodeTransparentClass } from '#lib/ui';

	type Props = {
		hex: string;
		variant?: 'glass' | 'transparent';
		class?: string;
	};

	let { hex, variant = 'glass', class: className = '' }: Props = $props();
	let label = $derived(formatHex(hex).slice(1).toUpperCase());
	let classes = $derived(
		[variant === 'transparent' ? colorCodeTransparentClass : colorCodeClass, className]
			.filter(Boolean)
			.join(' ')
	);
</script>

<span class={classes}>{label}</span>
