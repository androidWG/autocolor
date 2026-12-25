<script lang="ts">
	import ShadesView from '#lib/components/palette/ShadesView.svelte';

	type Props = {
		id?: string;
		hex?: string;
		anchorHex?: string | null;
		theme?: 'light' | 'dark';
		width?: string;
		height?: string;
		onSelect?: (hex: string) => void;
		onExit?: () => void;
	};

	let {
		id = 'shades-ladder',
		hex = '2274a5',
		anchorHex = null,
		theme = 'light',
		width = '250px',
		height = '774px',
		onSelect = () => {},
		onExit = () => {}
	}: Props = $props();
</script>

<div class="bg-app-bg p-4" data-theme={theme}>
	<div class="flex" style="width: {width}; height: {height}">
		<ShadesView {id} {hex} {anchorHex} {onSelect} {onExit} class="flex-1" />
	</div>
</div>
