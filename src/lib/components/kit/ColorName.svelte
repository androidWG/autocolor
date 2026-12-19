<script lang="ts">
	import { colorNameClass } from '#lib/ui';

	type Props = {
		name: string;
		class?: string;
	};

	let { name, class: className = '' }: Props = $props();
</script>

<span class={[colorNameClass, className].filter(Boolean).join(' ')}>{name}</span>
