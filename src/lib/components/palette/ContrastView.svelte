<script lang="ts">
	import ContrastIcon from '@lucide/svelte/icons/contrast';
	import SearchIcon from '@lucide/svelte/icons/search';
	import XIcon from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import { formatHex } from '#lib/color/color';
	import type { WcagLevel } from '#lib/color/contrast';
	import {
		formatContrastRatio,
		formatDeltaH,
		formatDeltaL,
		formatLc,
		type ContrastPreview,
		type ContrastPreviewId,
		type ContrastSwatchView
	} from '#lib/palette/contrast';
	import { overlayToneFor } from '#lib/state/overlay';
	import { cn } from '#lib/ui/cn';
	import ColorCode from '#lib/components/kit/ColorCode.svelte';
	import ColorName from '#lib/components/kit/ColorName.svelte';
	import GlassTooltip from '#lib/components/kit/GlassTooltip.svelte';
	import Stat from '#lib/components/kit/Stat.svelte';
	import Tag from '#lib/components/kit/Tag.svelte';

	type Props = {
		model: ContrastSwatchView;
		hex: string;
		onCopyHex: (hex: string) => void;
		colourName: string;
		class?: string;
	};

	let { model, hex, onCopyHex, colourName, class: className = '' }: Props = $props();

	const PREVIEW_LABELS: Record<ContrastPreviewId, () => string> = {
		title: () => m.contrast_preview_title_label(),
		body: () => m.contrast_preview_body_label(),
		ui: () => m.contrast_preview_ui_label()
	};

	let hexLabel = $derived(formatHex(hex));
	let foregroundColor = $derived(formatHex(model.foregroundHex));
	let foregroundTone = $derived(overlayToneFor(model.foregroundHex));
	let ratioText = $derived(formatContrastRatio(model.ratio));
	let hue = $derived(formatDeltaH(model.stats.deltaH));
	let lightness = $derived(formatDeltaL(model.stats.deltaL));
	let lc = $derived(formatLc(model.stats.lc));
	let titlePreview = $derived(model.previews.find((preview) => preview.id === 'title')!);
	let bodyPreview = $derived(model.previews.find((preview) => preview.id === 'body')!);
	let uiPreview = $derived(model.previews.find((preview) => preview.id === 'ui')!);

	function outcomePass(preview: ContrastPreview, level: WcagLevel): boolean {
		return preview.outcomes.find((outcome) => outcome.level === level)?.pass ?? false;
	}

	function outcomeText(pass: boolean): string {
		return pass ? m.contrast_pass() : m.contrast_fail();
	}

	function resultLabel(preview: ContrastPreview): string {
		const previewLabel = PREVIEW_LABELS[preview.id]();
		const aa = outcomeText(outcomePass(preview, 'AA'));
		if (preview.levels.includes('AAA')) {
			return m.contrast_preview_result_aa_aaa({
				preview: previewLabel,
				aa,
				aaa: outcomeText(outcomePass(preview, 'AAA')),
				ratio: ratioText
			});
		}
		return m.contrast_preview_result_aa({
			preview: previewLabel,
			aa,
			ratio: ratioText
		});
	}
</script>

{#snippet previewTags(preview: ContrastPreview)}
	<div class="flex items-center justify-center gap-1" aria-hidden="true">
		{#each preview.outcomes as outcome (outcome.level)}
			<Tag tone={outcome.pass ? 'pass' : 'fail'} class="motion-contrast-tag">
				{outcome.level === 'AA' ? m.contrast_level_aa() : m.contrast_level_aaa()}
			</Tag>
		{/each}
	</div>
{/snippet}

<div
	class={cn(
		'flex size-full min-h-0 motion-contrast-view flex-col items-center gap-2 py-[76px]',
		className
	)}
	role="group"
	aria-label={m.contrast_view_label()}
>
	<div class="flex min-h-0 w-full flex-1 flex-col items-center justify-center gap-[42px] px-8">
		<div
			class="flex w-full motion-contrast-preview flex-col gap-4"
			data-preview="title"
			role="group"
			aria-label={resultLabel(titlePreview)}
		>
			<p
				class="m-0 text-center font-display text-[44px] leading-[48px] font-bold"
				style:color={foregroundColor}
				aria-hidden="true"
			>
				{m.contrast_preview_title()}
			</p>
			{@render previewTags(titlePreview)}
		</div>

		<div
			class="flex w-full motion-contrast-preview flex-col gap-4"
			data-preview="body"
			role="group"
			aria-label={resultLabel(bodyPreview)}
		>
			<div class="flex w-full flex-col gap-1.5" aria-hidden="true">
				<p
					class="m-0 text-center font-sans text-[20px] leading-[24px] font-medium"
					style:color={foregroundColor}
				>
					{m.contrast_preview_body_lg()}
				</p>
				<p
					class="m-0 text-center font-sans text-[16px] leading-[21px] font-normal"
					style:color={foregroundColor}
				>
					{m.contrast_preview_body_md()}
				</p>
			</div>
			{@render previewTags(bodyPreview)}
		</div>

		<div
			class="flex w-full motion-contrast-preview flex-col items-center justify-center gap-4"
			data-preview="ui"
			role="group"
			aria-label={resultLabel(uiPreview)}
		>
			<div
				class="box-border flex h-7 w-[150px] items-center justify-between overflow-hidden rounded-[6px] border border-solid pl-[14px]"
				style:border-color={foregroundColor}
				aria-hidden="true"
			>
				<span class="flex items-center gap-2 text-scheme-ink">
					<SearchIcon size={12} strokeWidth={2} aria-hidden="true" />
					<span class="font-mono text-[11px] leading-4" style:color={foregroundColor}>
						{m.contrast_preview_ui_search()}
					</span>
				</span>
				<span
					class="flex w-[26px] shrink-0 items-center justify-center self-stretch"
					style:background-color={foregroundColor}
					data-overlay-tone={foregroundTone}
				>
					<XIcon size={16} strokeWidth={2} class="text-scheme-ink" aria-hidden="true" />
				</span>
			</div>
			{@render previewTags(uiPreview)}
		</div>
	</div>

	<div class="flex flex-col items-center gap-2">
		<div class="flex w-[150px] motion-contrast-stats flex-col items-stretch gap-1.5 pb-[26px]">
			<Stat
				variant="icon"
				icon={ContrastIcon}
				label={m.contrast_stat_ratio()}
				value={ratioText}
				class="motion-contrast-stat"
			/>
			<Stat
				label={m.contrast_stat_hue()}
				value={hue.value}
				suffix={hue.suffix}
				class="motion-contrast-stat"
			/>
			<Stat label={m.contrast_stat_lightness()} value={lightness} class="motion-contrast-stat" />
			<Stat
				label={m.contrast_stat_apca()}
				prefix={lc.prefix}
				value={lc.value}
				class="motion-contrast-stat"
			/>
		</div>
		<GlassTooltip label={m.tool_copy_hex()}>
			{#snippet trigger(triggerProps)}
				<button
					{...triggerProps}
					type="button"
					class="rounded-color-code outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-scheme-ink"
					aria-label={m.copy_hex({ hex: hexLabel })}
					onclick={() => onCopyHex(hexLabel)}
				>
					<ColorCode {hex} variant="transparent" class="motion-contrast-color-code" />
				</button>
			{/snippet}
		</GlassTooltip>
		<ColorName name={colourName} />
	</div>
</div>
