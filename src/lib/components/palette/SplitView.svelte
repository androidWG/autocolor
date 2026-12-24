<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { formatHex } from '#lib/color/color';
	import { colorblindLabel } from '#lib/labels/methods';
	import { overlayToneFor } from '#lib/state/overlay';
	import { cn } from '#lib/ui/cn';
	import type { ColorblindSplitView } from '#lib/palette/colorblind';
	import ColorCode from '#lib/components/kit/ColorCode.svelte';
	import GlassTooltip from '#lib/components/kit/GlassTooltip.svelte';

	type Props = {
		model: ColorblindSplitView;
		onCopyHex: (hex: string) => void;
		class?: string;
	};

	let { model, onCopyHex, class: className = '' }: Props = $props();

	const id = $props.id();
	const originalPrefixId = `${id}-original`;
	const simulatedPrefixId = `${id}-simulated`;

	const copyButtonClass =
		'pointer-events-auto rounded-color-code outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-scheme-ink';
</script>

<div class={cn('pointer-events-none flex size-full min-h-0 flex-col', className)}>
	<div class="flex min-h-0 flex-1 items-center justify-center">
		<div data-split-part="original" class="flex flex-col items-center">
			<span class="sr-only" id={originalPrefixId}>{m.colorblind_split_original()}</span>
			<GlassTooltip label={m.tool_copy_hex()}>
				{#snippet trigger(triggerProps)}
					<button
						{...triggerProps}
						type="button"
						class={copyButtonClass}
						aria-label={m.copy_hex({ hex: formatHex(model.originalHex) })}
						aria-describedby={originalPrefixId}
						onclick={() => onCopyHex(formatHex(model.originalHex))}
					>
						<ColorCode hex={model.originalHex} variant="transparent" class="motion-split-label" />
					</button>
				{/snippet}
			</GlassTooltip>
		</div>
	</div>

	<div class="flex min-h-0 flex-1 items-center justify-center">
		<div
			data-split-part="simulated"
			class="flex flex-col items-center"
			data-overlay-tone={overlayToneFor(model.simulatedHex)}
		>
			<span class="sr-only" id={simulatedPrefixId}>
				{m.colorblind_split_simulated({ filter: colorblindLabel(model.mode) })}
			</span>
			<GlassTooltip label={m.tool_copy_hex()}>
				{#snippet trigger(triggerProps)}
					<button
						{...triggerProps}
						type="button"
						class={copyButtonClass}
						aria-label={m.copy_hex({ hex: formatHex(model.simulatedHex) })}
						aria-describedby={simulatedPrefixId}
						onclick={() => onCopyHex(formatHex(model.simulatedHex))}
					>
						{#key model.mode}
							<ColorCode
								hex={model.simulatedHex}
								variant="transparent"
								class="motion-split-label"
							/>
						{/key}
					</button>
				{/snippet}
			</GlassTooltip>
		</div>
	</div>
</div>
