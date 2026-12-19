<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import CirclePersonArmsSpreadIcon from '@lucide/svelte/icons/circle-person-arms-spread';
	import ContrastIcon from '@lucide/svelte/icons/contrast';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import Settings2Icon from '@lucide/svelte/icons/settings-2';
	import Undo2Icon from '@lucide/svelte/icons/undo-2';
	import { m } from '#lib/paraglide/messages.js';
	import { METHODS } from '#lib/generator';
	import type { Method } from '#lib/generator';
	import { methodLabel } from '#lib/methods';
	import type { NavigationMode } from '#lib/navigation';
	import {
		COLORBLIND_TYPES,
		DEFAULT_TWEAK_DRAFT,
		type ColorblindType,
		type TweakDraft
	} from '#lib/state';
	import {
		navigationBarClass,
		navigationBrandClass,
		navigationBrandMutedClass,
		navigationBrandStrongClass,
		navigationLeftClass,
		navigationLeftCompactClass,
		navigationModeIconClass,
		navigationModeInfoClass,
		navigationModeLabelClass,
		navigationRightClass,
		navigationRightCompactClass,
		navigationSeparatorClass
	} from '#lib/ui';
	import IconButton from './kit/IconButton.svelte';
	import PaletteAdjustment from './kit/PaletteAdjustment.svelte';
	import SelectMenu from './kit/SelectMenu.svelte';

	type Props = {
		mode?: NavigationMode;
		method?: Method;
		colorblindType?: ColorblindType;
		tweakDraft?: TweakDraft;
		onMethodChange?: (method: Method) => void;
		onColorblindTypeChange?: (type: ColorblindType) => void;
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

	const methodOptions = $derived(
		METHODS.map((option) => ({ value: option, label: methodLabel(option) }))
	);

	const colorblindLabels: Record<ColorblindType, () => string> = {
		protanopia: m.colorblind_protanopia,
		deuteranopia: m.colorblind_deuteranopia,
		tritanopia: m.colorblind_tritanopia,
		achromatopsia: m.colorblind_achromatopsia
	};

	const colorblindOptions = $derived(
		COLORBLIND_TYPES.map((option) => ({ value: option, label: colorblindLabels[option]() }))
	);

	let modeLabel = $derived(
		mode === 'contrast'
			? m.nav_contrast_mode()
			: mode === 'colorblind'
				? m.nav_colorblind_mode()
				: mode === 'tweak'
					? m.nav_tweak_mode()
					: ''
	);

	let isTweak = $derived(mode === 'tweak');
	let hasModeInfo = $derived(mode !== 'default');
</script>

<header class={[navigationBarClass, className].filter(Boolean).join(' ')} data-mode={mode}>
	<div class={isTweak ? navigationLeftCompactClass : navigationLeftClass}>
		<h1 class={navigationBrandClass}>
			<span class={navigationBrandMutedClass}>{m.brand_auto()}</span><span
				class={navigationBrandStrongClass}
			>
				{m.brand_color()}
			</span>
		</h1>
		{#if hasModeInfo}
			<span class={navigationSeparatorClass} aria-hidden="true"></span>
			<div class={navigationModeInfoClass}>
				{#if mode === 'contrast'}
					<ContrastIcon
						class={navigationModeIconClass}
						size={18}
						strokeWidth={1.5}
						aria-hidden="true"
					/>
				{:else if mode === 'colorblind'}
					<CirclePersonArmsSpreadIcon
						class={navigationModeIconClass}
						size={18}
						strokeWidth={1.5}
						aria-hidden="true"
					/>
				{:else if mode === 'tweak'}
					<Settings2Icon
						class={navigationModeIconClass}
						size={18}
						strokeWidth={1.5}
						aria-hidden="true"
					/>
				{/if}
				<span class={navigationModeLabelClass}>{modeLabel}</span>
			</div>
		{/if}
	</div>

	{#if mode === 'default'}
		<SelectMenu
			variant="transparent"
			value={method}
			options={methodOptions}
			onValueChange={(next: string) => onMethodChange?.(next as Method)}
			triggerLabel={m.method_caption()}
			align="center"
			menuWidthClass="w-[180px]"
			listWidthClass="w-[179px]"
		/>
	{:else if mode === 'colorblind'}
		<SelectMenu
			variant="transparent"
			value={colorblindType}
			options={colorblindOptions}
			onValueChange={(next: string) => onColorblindTypeChange?.(next as ColorblindType)}
			triggerLabel={m.colorblind_filter_label()}
			align="center"
			menuWidthClass="w-[180px]"
			listWidthClass="w-[179px]"
		/>
	{:else if mode === 'tweak'}
		<PaletteAdjustment value={tweakDraft} onValueChange={onTweakDraftChange} />
	{/if}

	<div class={isTweak ? navigationRightCompactClass : navigationRightClass}>
		{#if mode === 'default'}
			<IconButton
				icon={CirclePersonArmsSpreadIcon}
				label={m.nav_colorblind_action()}
				onclick={onColorblind}
			/>
			<IconButton icon={Settings2Icon} label={m.nav_tweak_action()} onclick={onTweak} />
		{:else if mode === 'tweak'}
			<IconButton icon={CheckIcon} label={m.nav_confirm()} onclick={onTweakConfirm} />
			<IconButton icon={Undo2Icon} label={m.nav_back()} onclick={onBack} />
		{:else}
			<IconButton icon={Undo2Icon} label={m.nav_back()} onclick={onBack} />
		{/if}
		<IconButton icon={SettingsIcon} label={m.nav_settings()} onclick={onSettings} />
	</div>
</header>
