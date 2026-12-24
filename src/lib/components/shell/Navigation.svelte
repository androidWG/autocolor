<script lang="ts">
	import { Tooltip } from 'bits-ui';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CirclePersonArmsSpreadIcon from '@lucide/svelte/icons/circle-person-arms-spread';
	import ContrastIcon from '@lucide/svelte/icons/contrast';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import Settings2Icon from '@lucide/svelte/icons/settings-2';
	import Undo2Icon from '@lucide/svelte/icons/undo-2';
	import {
		colorblindLabel,
		methods as METHODS,
		methodLabel,
		type Method
	} from '#lib/labels/methods';
	import { m } from '#lib/paraglide/messages.js';
	import { COLORBLIND_MODES, type ColorblindMode } from '#lib/color/colorblind';
	import type { TweakDraft } from '#lib/state/schema';
	import { cn } from '#lib/ui/cn';
	import IconButton from '../kit/IconButton.svelte';
	import GlassTooltipGroup from '../kit/GlassTooltipGroup.svelte';
	import PaletteAdjustment from '../kit/PaletteAdjustment.svelte';
	import type { GlassTooltipPayload } from '#lib/ui/tooltip';
	import SelectMenu from '../kit/SelectMenu.svelte';
	import type { NavigationMode } from '#lib/ui/navigation';
	import { DEFAULT_TWEAK_DRAFT } from '#lib/state/schema';

	type Props = {
		mode?: NavigationMode;
		method?: Method;
		colorblindType?: ColorblindMode;
		tweakDraft?: TweakDraft;
		onMethodChange?: (method: Method) => void;
		onColorblindTypeChange?: (type: ColorblindMode) => void;
		onTweakDraftChange?: (draft: TweakDraft) => void;
		onColorblind?: () => void;
		onTweak?: () => void;
		onBack?: () => void;
		onTweakConfirm?: () => void;
		onSettings?: () => void;
		class?: string;
	};

	let {
		mode = 'default',
		method = 'AUTO',
		colorblindType = 'protanopia',
		tweakDraft = DEFAULT_TWEAK_DRAFT,
		onMethodChange,
		onColorblindTypeChange,
		onTweakDraftChange,
		onColorblind,
		onTweak,
		onBack,
		onTweakConfirm,
		onSettings,
		class: className = ''
	}: Props = $props();

	let methodOptions = $derived(
		METHODS.map((methodOption) => ({ value: methodOption, label: methodLabel(methodOption) }))
	);
	let colorblindOptions = $derived(
		COLORBLIND_MODES.map((type) => ({
			value: type,
			label: colorblindLabel(type)
		}))
	);
	const headerTether = Tooltip.createTether<GlassTooltipPayload>();
	let isTweak = $derived(mode === 'tweak');
	let hasModeInfo = $derived(mode === 'contrast' || mode === 'colorblind' || mode === 'tweak');
	const MODE_LABELS: Record<NavigationMode, () => string> = {
		default: () => '',
		contrast: m.nav_contrast_mode,
		colorblind: m.nav_colorblind_mode,
		tweak: m.nav_tweak_mode
	};
	let modeLabel = $derived(MODE_LABELS[mode]());
</script>

<header
	class={cn(
		'material-navigation relative z-30 flex h-[62px] w-full shrink-0 items-center justify-between bg-bg px-[42px] py-2 font-sans text-[14px] leading-[16px] font-normal text-scheme-ink',
		className
	)}
	data-mode={mode}
>
	<div
		class={cn(
			isTweak
				? 'flex h-6 shrink-0 items-center gap-4'
				: 'flex h-6 min-w-0 flex-1 basis-0 items-center gap-4'
		)}
	>
		<h1
			class="m-0 inline-flex h-5 items-baseline font-mono text-[28px] leading-[20px] font-bold tracking-[0] whitespace-nowrap select-none"
		>
			<span class="text-app-brand-muted">{m.brand_auto()}</span>
			<span class="text-app-brand italic">{m.brand_color()}</span>
		</h1>
		{#if hasModeInfo}
			<div class="h-6 w-px shrink-0 bg-scheme-ink" aria-hidden="true"></div>
			<div class="flex min-w-0 items-center gap-2 text-scheme-ink">
				{#if mode === 'contrast'}
					<ContrastIcon class="size-[18px] shrink-0" strokeWidth={1.5} aria-hidden="true" />
				{:else if mode === 'colorblind'}
					<CirclePersonArmsSpreadIcon
						class="size-[18px] shrink-0"
						strokeWidth={1.5}
						aria-hidden="true"
					/>
				{:else if mode === 'tweak'}
					<Settings2Icon class="size-[18px] shrink-0" strokeWidth={1.5} aria-hidden="true" />
				{/if}
				<span class="font-sans text-[14px] leading-[16px] font-normal whitespace-nowrap">
					{modeLabel}
				</span>
			</div>
		{/if}
	</div>

	{#if isTweak}
		<PaletteAdjustment
			value={tweakDraft}
			onValueChange={(draft: TweakDraft) => onTweakDraftChange?.(draft)}
		/>
	{:else if mode === 'colorblind'}
		<SelectMenu
			variant="transparent"
			align="start"
			value={colorblindType}
			options={colorblindOptions}
			onValueChange={(next) => onColorblindTypeChange?.(next as ColorblindMode)}
			triggerLabel={m.colorblind_filter_label()}
			menuWidthClass="w-[180px]"
			listWidthClass="w-[179px]"
			sideOffset={10}
		/>
	{:else if mode === 'default'}
		<SelectMenu
			value={method}
			options={methodOptions}
			onValueChange={(next) => onMethodChange?.(next as Method)}
			triggerLabel={m.method_caption()}
			variant="transparent"
			align="center"
			menuWidthClass="w-[180px]"
			listWidthClass="w-[179px]"
		/>
	{/if}

	<div
		class={cn(
			isTweak
				? 'flex shrink-0 items-center gap-3'
				: 'flex min-w-0 flex-1 basis-0 items-center justify-end gap-3'
		)}
	>
		{#if mode === 'default'}
			<IconButton
				label={m.nav_colorblind_action()}
				icon={CirclePersonArmsSpreadIcon}
				tooltipTether={headerTether}
				onclick={() => onColorblind?.()}
			/>
			<IconButton
				label={m.nav_tweak_action()}
				icon={Settings2Icon}
				tooltipTether={headerTether}
				onclick={() => onTweak?.()}
			/>
		{:else if mode === 'tweak'}
			<IconButton
				label={m.nav_confirm()}
				icon={CheckIcon}
				tooltipTether={headerTether}
				onclick={() => onTweakConfirm?.()}
			/>
			<IconButton
				label={m.nav_back()}
				icon={Undo2Icon}
				tooltipTether={headerTether}
				onclick={() => onBack?.()}
			/>
		{:else}
			<IconButton
				label={m.nav_back()}
				icon={Undo2Icon}
				tooltipTether={headerTether}
				onclick={() => onBack?.()}
			/>
		{/if}
		<IconButton
			label={m.nav_settings()}
			icon={SettingsIcon}
			tooltipTether={headerTether}
			onclick={() => onSettings?.()}
		/>
	</div>
	<GlassTooltipGroup tether={headerTether} />
</header>
