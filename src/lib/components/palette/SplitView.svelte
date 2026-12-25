<script lang="ts">
	import { m } from '#lib/paraglide/messages.js';
	import { formatHex } from '#lib/color/color';
	import { colorblindLabel } from '#lib/labels/methods';
	import { overlayToneFor } from '#lib/state/overlay';
	import { cn } from '#lib/ui/cn';
	import type { ColorblindSplitView } from '#lib/palette/colorblind';
	import type { TweakPreviewView } from '#lib/palette/tweak';
	import ColorCode from '#lib/components/kit/ColorCode.svelte';
	import GlassTooltip from '#lib/components/kit/GlassTooltip.svelte';

	type Props =
		| {
				kind: 'colorblind';
				model: ColorblindSplitView;
				onCopyHex: (hex: string) => void;
				class?: string;
		  }
		| {
				kind: 'tweak';
				model: TweakPreviewView;
				onCopyHex: (hex: string) => void;
				class?: string;
		  };

	let { kind, model, onCopyHex, class: className = '' }: Props = $props();

	const id = $props.id();
	const originalPrefixId = `${id}-original`;

	let view = $derived.by(() => {
		if (kind === 'colorblind') {
			const modelView = model as ColorblindSplitView;
			return {
				kind: 'colorblind' as const,
				originalHex: modelView.originalHex,
				previewHex: modelView.simulatedHex,
				bottomPart: 'simulated' as const,
				bottomKey: modelView.mode,
				originalPrefix: m.colorblind_split_original(),
				bottomPrefix: m.colorblind_split_simulated({ filter: colorblindLabel(modelView.mode) })
			};
		}
		const modelView = model as TweakPreviewView;
		return {
			kind: 'tweak' as const,
			originalHex: modelView.originalHex,
			previewHex: modelView.previewHex,
			bottomPart: 'preview' as const,
			bottomKey: null as string | null,
			originalPrefix: m.tweak_preview_original(),
			bottomPrefix: modelView.locked ? m.tweak_preview_locked() : m.tweak_preview_preview()
		};
	});
	let bottomPrefixId = $derived(`${id}-${view.bottomPart}`);

	const copyButtonClass =
		'pointer-events-auto rounded-color-code outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-scheme-ink';
</script>

<div class={cn('pointer-events-none flex size-full min-h-0 flex-col', className)}>
	<div class="flex min-h-0 flex-1 items-center justify-center">
		<div data-split-part="original" class="flex flex-col items-center">
			<span class="sr-only" id={originalPrefixId}>{view.originalPrefix}</span>
			<GlassTooltip label={m.tool_copy_hex()}>
				{#snippet trigger(triggerProps)}
					<button
						{...triggerProps}
						type="button"
						class={copyButtonClass}
						aria-label={m.copy_hex({ hex: formatHex(view.originalHex) })}
						aria-describedby={originalPrefixId}
						onclick={() => onCopyHex(formatHex(view.originalHex))}
					>
						<ColorCode hex={view.originalHex} variant="transparent" class="motion-split-label" />
					</button>
				{/snippet}
			</GlassTooltip>
		</div>
	</div>

	<div
		class={cn(
			'flex min-h-0 flex-1 items-center justify-center',
			view.kind === 'tweak' && 'motion-tweak-preview'
		)}
	>
		<div
			data-split-part={view.bottomPart}
			class="flex flex-col items-center"
			data-overlay-tone={overlayToneFor(view.previewHex)}
		>
			<span class="sr-only" id={bottomPrefixId}>{view.bottomPrefix}</span>
			<GlassTooltip label={m.tool_copy_hex()}>
				{#snippet trigger(triggerProps)}
					<button
						{...triggerProps}
						type="button"
						class={copyButtonClass}
						aria-label={m.copy_hex({ hex: formatHex(view.previewHex) })}
						aria-describedby={bottomPrefixId}
						onclick={() => onCopyHex(formatHex(view.previewHex))}
					>
						{#if view.bottomKey !== null}
							{#key view.bottomKey}
								<ColorCode hex={view.previewHex} variant="transparent" class="motion-split-label" />
							{/key}
						{:else}
							<ColorCode hex={view.previewHex} variant="transparent" class="motion-split-label" />
						{/if}
					</button>
				{/snippet}
			</GlassTooltip>
		</div>
	</div>
</div>
