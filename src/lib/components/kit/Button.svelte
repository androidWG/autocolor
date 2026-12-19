<script lang="ts">
	import type { Snippet } from 'svelte';
	import {
		actionButtonBaseClass,
		actionButtonClearClass,
		actionButtonDangerClearClass,
		actionButtonDangerFilledClass,
		actionButtonFilledClass
	} from '#lib/ui';

	type Props = {
		variant?: 'filled' | 'clear';
		tone?: 'neutral' | 'danger';
		disabled?: boolean;
		class?: string;
		onclick?: (event: MouseEvent) => void;
		children: Snippet;
	};

	let {
		variant = 'filled',
		tone = 'neutral',
		disabled = false,
		class: className = '',
		onclick,
		children
	}: Props = $props();

	let toneClass = $derived(
		tone === 'danger'
			? variant === 'clear'
				? actionButtonDangerClearClass
				: actionButtonDangerFilledClass
			: variant === 'filled'
				? actionButtonFilledClass
				: actionButtonClearClass
	);

	let classes = $derived([actionButtonBaseClass, toneClass, className].filter(Boolean).join(' '));
</script>

<button type="button" class={classes} {disabled} {onclick}>
	{@render children()}
</button>
