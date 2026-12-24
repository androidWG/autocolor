<script lang="ts">
	import { untrack } from 'svelte';
	import PaletteAdjustment from '#lib/components/kit/PaletteAdjustment.svelte';
	import { DEFAULT_TWEAK_DRAFT, type TweakDraft } from '#lib/state/schema';

	type Props = {
		initial?: TweakDraft;
		theme?: 'light' | 'dark';
		onValueChange?: (value: TweakDraft) => void;
	};

	let {
		initial = DEFAULT_TWEAK_DRAFT,
		theme = 'light',
		onValueChange = () => {}
	}: Props = $props();

	let value = $state<TweakDraft>(untrack(() => ({ ...initial })));
</script>

<div class="mx-auto w-[900px] bg-app-bg p-4" data-theme={theme}>
	<PaletteAdjustment
		{value}
		onValueChange={(next: TweakDraft) => {
			value = next;
			onValueChange(next);
		}}
	/>
</div>
