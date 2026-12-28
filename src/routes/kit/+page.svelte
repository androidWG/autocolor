<script lang="ts">
	import { onMount } from 'svelte';
	import { DropdownMenu } from 'bits-ui';
	import ContrastIcon from '@lucide/svelte/icons/contrast';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import GlassesIcon from '@lucide/svelte/icons/glasses';
	import LockIcon from '@lucide/svelte/icons/lock';
	import SettingsIcon from '@lucide/svelte/icons/settings';
	import { m } from '#lib/paraglide/messages.js';
	import { COLOR_FORMATS, type PickerColorFormat } from '#lib/color/color';
	import { METHODS } from '#lib/generate/generator';
	import type { Method } from '#lib/generate/generator';
	import { methodLabel } from '#lib/labels/methods';
	import { SWATCH_NOTCH_WIDTH } from '#lib/ui/notch';
	import { overlayToneFor, type OverlayTone } from '#lib/state/overlay';
	import { loadPersistedState, updatePersistedTheme, type TweakDraft } from '#lib/state';
	import {
		currentThemePreference,
		setThemePreference,
		type AppTheme,
		type ThemePreference
	} from '#lib/state/theme';
	import Navigation from '#lib/components/shell/Navigation.svelte';
	import SwatchSurface from '#lib/components/palette/SwatchSurface.svelte';
	import Button from '#lib/components/kit/Button.svelte';
	import { formatPickerColor } from '#lib/color/color';
	import ColorCode from '#lib/components/kit/ColorCode.svelte';
	import ColorName from '#lib/components/kit/ColorName.svelte';
	import ColorPicker from '#lib/components/kit/ColorPicker.svelte';
	import Dialog from '#lib/components/kit/Dialog.svelte';
	import DropdownSmall from '#lib/components/kit/DropdownSmall.svelte';
	import GlassPanel from '#lib/components/kit/GlassPanel.svelte';
	import IconButton from '#lib/components/kit/IconButton.svelte';
	import OptionList from '#lib/components/kit/OptionList.svelte';
	import OptionRow from '#lib/components/kit/OptionRow.svelte';
	import SelectMenu from '#lib/components/kit/SelectMenu.svelte';
	import Slider from '#lib/components/kit/Slider.svelte';
	import Stat from '#lib/components/kit/Stat.svelte';
	import SurfaceProvider from '#lib/components/kit/SurfaceProvider.svelte';
	import SwatchOverlay from '#lib/components/kit/SwatchOverlay.svelte';
	import Tag from '#lib/components/kit/Tag.svelte';

	const THEMES: readonly AppTheme[] = ['light', 'dark'];
	const DARK_SWATCH = { hex: '2274a5', name: m.kit_swatch_dark_name };
	const LIGHT_SWATCH = { hex: 'e7eb90', name: m.kit_swatch_light_name };
	const formatLabels = {
		hex: m.picker_format_hex,
		hsb: m.picker_format_hsb,
		hsl: m.picker_format_hsl,
		rgb: m.picker_format_rgb,
		cmyk: m.picker_format_cmyk,
		lab: m.picker_format_lab
	};

	let themePreference = $state<ThemePreference>('system');
	let methodGlass = $state('AUTO');
	let methodTransparent = $state('AUTO');
	let overflowOpen = $state({ light: false, dark: false });
	let overflowMethod = $state('AUTO');
	let format = $state('hex');
	let pickerHue = $state(202);
	const PICKER_TONES: readonly OverlayTone[] = ['dark', 'light'];
	let pickerDemos = $state<
		Record<string, { value: string; format: PickerColorFormat; copied: string }>
	>({});

	function pickerKey(theme: AppTheme, tone: OverlayTone, format: PickerColorFormat) {
		return `${theme}-${tone}-${format}`;
	}

	function pickerState(theme: AppTheme, tone: OverlayTone, format: PickerColorFormat) {
		const key = pickerKey(theme, tone, format);
		return pickerDemos[key] ?? { value: '2274a5', format, copied: '' };
	}

	function updatePicker(
		theme: AppTheme,
		tone: OverlayTone,
		format: PickerColorFormat,
		patch: Partial<{ value: string; format: PickerColorFormat; copied: string }>
	) {
		const key = pickerKey(theme, tone, format);
		pickerDemos = {
			...pickerDemos,
			[key]: { ...pickerState(theme, tone, format), ...patch }
		};
	}
	let dialogLightOpen = $state(false);
	let dialogDarkOpen = $state(false);
	let dialogLightMode = $state<'danger' | 'neutral' | 'disabled'>('danger');
	let dialogDarkMode = $state<'danger' | 'neutral' | 'disabled'>('danger');
	let notchOpen = $state(false);
	let sliderValues = $state<TweakDraft>({
		hue: 0,
		saturation: -21,
		brightness: 44,
		temperature: 0
	});

	let methodOptions = $derived(
		METHODS.map((option) => ({
			value: option,
			label: methodLabel(option)
		}))
	);

	let formatOptions = $derived(
		COLOR_FORMATS.map((value) => ({ value, label: formatLabels[value]() }))
	);

	let swatches = $derived([
		{ hex: DARK_SWATCH.hex, name: DARK_SWATCH.name() },
		{ hex: LIGHT_SWATCH.hex, name: LIGHT_SWATCH.name() }
	]);

	let themeButtons = $derived<{ value: ThemePreference; label: string }[]>([
		{ value: 'system', label: m.kit_theme_system() },
		{ value: 'light', label: m.kit_theme_light() },
		{ value: 'dark', label: m.kit_theme_dark() }
	]);

	onMount(() => {
		themePreference = loadPersistedState().state?.theme ?? currentThemePreference();
	});

	function chooseTheme(preference: ThemePreference) {
		themePreference = preference;
		setThemePreference(preference, document.documentElement);
		updatePersistedTheme(preference);
	}

	function openDialog(theme: AppTheme, mode: 'danger' | 'neutral' | 'disabled') {
		if (theme === 'light') {
			dialogLightMode = mode;
			dialogLightOpen = true;
		} else {
			dialogDarkMode = mode;
			dialogDarkOpen = true;
		}
	}
</script>

<svelte:head>
	<title>{m.kit_title()}</title>
</svelte:head>

{#snippet primitiveShowcase(theme: AppTheme)}
	<section class="flex flex-col gap-4" data-kit-panel={theme} data-kit-section="controls">
		<h3 class="font-display text-sm font-bold tracking-[0.02em] text-app-ink uppercase">
			{m.kit_section_controls()}
		</h3>
		<div class="flex flex-wrap items-center gap-2">
			<Button>{m.kit_button_filled()}</Button>
			<Button variant="clear">{m.kit_button_clear()}</Button>
			<Button tone="danger">{m.kit_button_danger()}</Button>
			<Button variant="clear" tone="danger">{m.kit_button_danger_clear()}</Button>
			<Button disabled>{m.kit_button_disabled()}</Button>
			<Button tone="danger" disabled>{m.kit_button_disabled()}</Button>
			<Button variant="clear" tone="danger" disabled>{m.kit_button_disabled()}</Button>
		</div>
		<div class="flex flex-wrap items-center gap-2">
			<IconButton icon={CopyIcon} label={m.kit_icon_copy()} />
			<IconButton icon={ContrastIcon} label={m.kit_icon_contrast()} variant="glass" />
			<IconButton icon={LockIcon} label={m.kit_icon_locked()} pressed />
			<IconButton icon={GlassesIcon} label={m.kit_icon_colorblind()} size="sm" />
			<IconButton icon={CopyIcon} label={m.kit_icon_copy()} variant="glass" size="sm" />
			<IconButton icon={SettingsIcon} label={m.kit_icon_settings()} disabled />
		</div>
		<div class="flex flex-wrap items-center gap-2" data-kit-tooltip-sides>
			<IconButton icon={CopyIcon} label={m.kit_icon_copy()} tooltipSide="top" />
			<IconButton icon={ContrastIcon} label={m.kit_icon_contrast()} tooltipSide="right" />
			<IconButton icon={GlassesIcon} label={m.kit_icon_colorblind()} tooltipSide="bottom" />
			<IconButton icon={SettingsIcon} label={m.kit_icon_settings()} tooltipSide="left" />
		</div>
		<div class="flex flex-wrap items-start gap-6">
			<Slider
				label={m.kit_slider_hue()}
				value={sliderValues.hue}
				min={0}
				max={360}
				track="hue"
				onValueChange={(next: number) => {
					sliderValues.hue = next;
				}}
			/>
			<Slider
				label={m.kit_slider_saturation()}
				value={sliderValues.saturation}
				min={-100}
				max={100}
				track="saturation"
				onValueChange={(next: number) => {
					sliderValues.saturation = next;
				}}
			/>
			<Slider
				label={m.kit_slider_brightness()}
				value={sliderValues.brightness}
				min={-100}
				max={100}
				track="brightness"
				onValueChange={(next: number) => {
					sliderValues.brightness = next;
				}}
			/>
			<Slider
				label={m.kit_slider_temperature()}
				value={sliderValues.temperature}
				min={-100}
				max={100}
				track="temperature"
				onValueChange={(next: number) => {
					sliderValues.temperature = next;
				}}
			/>
			<Slider
				size="picker"
				label={m.kit_slider_hue()}
				value={pickerHue}
				min={0}
				max={360}
				track="hue"
				onValueChange={(next: number) => {
					pickerHue = next;
				}}
			/>
		</div>
	</section>

	<section class="flex flex-col gap-4" data-kit-panel={theme} data-kit-section="overlay">
		<h3 class="font-display text-sm font-bold tracking-[0.02em] text-app-ink uppercase">
			{m.kit_section_overlay()}
		</h3>
		<p class="max-w-xl text-xs leading-5 text-app-ink-muted">{m.kit_overlay_note()}</p>
		<div class="grid gap-4 lg:grid-cols-2">
			{#each swatches as swatch (swatch.hex)}
				{@const tone = overlayToneFor(swatch.hex)}
				<div class="contents" data-kit-overlay={tone}>
					<SwatchSurface
						hex={swatch.hex}
						{notchOpen}
						notchWidth={SWATCH_NOTCH_WIDTH.medium}
						class="h-56 w-full"
					>
						<SwatchOverlay hex={swatch.hex} class="flex h-full flex-col justify-between p-4">
							<div class="flex items-center gap-2">
								<IconButton
									icon={CopyIcon}
									label={m.kit_icon_copy()}
									variant="glass"
									size="sm"
									tooltipSide="bottom"
								/>
								<IconButton
									icon={ContrastIcon}
									label={m.kit_icon_contrast()}
									size="sm"
									tooltipSide="bottom"
								/>
							</div>
							<div class="flex items-center gap-2">
								<DropdownSmall
									{tone}
									value={format}
									options={formatOptions}
									triggerLabel={m.picker_format_label()}
									onValueChange={(next: string) => {
										format = next;
									}}
								/>
								<DropdownSmall
									{tone}
									value={format}
									options={formatOptions}
									triggerLabel={m.picker_format_label()}
									onValueChange={() => {}}
									disabled
								/>
							</div>
							<div class="flex flex-wrap items-center gap-2">
								<ColorCode hex={swatch.hex} />
								<ColorCode hex={swatch.hex} variant="transparent" />
								<ColorName name={swatch.name} />
							</div>
						</SwatchOverlay>
					</SwatchSurface>
				</div>
			{/each}
		</div>
	</section>

	<section class="flex flex-col gap-4" data-kit-panel={theme} data-kit-section="picker">
		<h3 class="font-display text-sm font-bold tracking-[0.02em] text-app-ink uppercase">
			{m.kit_section_picker()}
		</h3>
		<div class="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-6">
			{#each PICKER_TONES as tone (tone)}
				{#each COLOR_FORMATS as format (format)}
					{@const state = pickerState(theme, tone, format)}
					<div
						class="flex flex-col items-center gap-2"
						data-kit-picker
						data-kit-theme={theme}
						data-kit-tone={tone}
						data-kit-format={format}
					>
						<div
							class="flex w-full items-start justify-center rounded-[24px] p-4"
							style="background-color: {tone === 'dark' ? '#1d2b2a' : '#8fd0c0'}"
						>
							<ColorPicker
								value={state.value}
								format={state.format}
								{tone}
								onchange={(next: string) => updatePicker(theme, tone, format, { value: next })}
								onformatchange={(next: PickerColorFormat) =>
									updatePicker(theme, tone, format, { format: next })}
								oncopy={(text: string) => updatePicker(theme, tone, format, { copied: text })}
							/>
						</div>
						<span class="font-mono text-[11px] text-app-ink-muted" aria-live="polite">
							{state.copied || formatPickerColor(state.value, state.format)}
						</span>
					</div>
				{/each}
			{/each}
		</div>
	</section>

	<section class="flex flex-col gap-4" data-kit-panel={theme} data-kit-section="menu">
		<h3 class="font-display text-sm font-bold tracking-[0.02em] text-app-ink uppercase">
			{m.kit_section_menu()}
		</h3>
		<div class="flex flex-wrap items-start gap-4">
			<SelectMenu
				value={methodGlass}
				options={methodOptions}
				onValueChange={(next: string) => {
					methodGlass = next;
				}}
				triggerLabel={m.kit_menu_trigger()}
			/>
			<SelectMenu
				variant="transparent"
				value={methodTransparent}
				options={methodOptions}
				onValueChange={(next: string) => {
					methodTransparent = next;
				}}
				triggerLabel={m.kit_menu_trigger()}
			/>
			<SelectMenu
				value={methodGlass}
				options={methodOptions}
				onValueChange={() => {}}
				triggerLabel={m.kit_menu_trigger()}
				disabled
			/>
			<SelectMenu
				variant="transparent"
				value={methodTransparent}
				options={methodOptions}
				onValueChange={() => {}}
				triggerLabel={m.kit_menu_trigger()}
				disabled
			/>
			<DropdownMenu.Root bind:open={overflowOpen[theme]}>
				<DropdownMenu.Trigger
					class="material-trigger flex h-[46px] items-center rounded-trigger px-3.5 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
					data-variant="glass"
				>
					{m.kit_menu_overflow()}
				</DropdownMenu.Trigger>
				<OptionList open={overflowOpen[theme]} maxHeight={182} widthClass="w-[182px]">
					<DropdownMenu.RadioGroup bind:value={overflowMethod}>
						{#each methodOptions as option, index (option.value)}
							<OptionRow
								value={option.value}
								label={option.label}
								{index}
								count={methodOptions.length + 1}
								open={overflowOpen[theme]}
							/>
						{/each}
						<OptionRow
							value="disabled"
							label={m.kit_button_disabled()}
							index={methodOptions.length}
							count={methodOptions.length + 1}
							open={overflowOpen[theme]}
							disabled
						/>
					</DropdownMenu.RadioGroup>
				</OptionList>
			</DropdownMenu.Root>
		</div>
	</section>

	<section class="flex flex-col gap-4" data-kit-panel={theme} data-kit-section="feedback">
		<h3 class="font-display text-sm font-bold tracking-[0.02em] text-app-ink uppercase">
			{m.kit_section_feedback()}
		</h3>
		<GlassPanel class="flex flex-wrap items-center gap-4 rounded-option-list p-4">
			<Tag tone="pass">{m.kit_tag_pass()}</Tag>
			<Tag tone="fail">{m.kit_tag_fail()}</Tag>
			<Tag tone="neutral">{m.kit_tag_neutral()}</Tag>
			<Stat label={m.kit_stat_label()} value={m.kit_stat_value()} />
			<Stat
				variant="icon"
				icon={ContrastIcon}
				label={m.kit_icon_contrast()}
				value={m.kit_stat_value()}
			/>
			<ColorCode hex="2274a5" />
			<ColorCode hex="2274a5" variant="transparent" />
		</GlassPanel>
		<div class="flex flex-wrap items-center gap-2">
			<Button onclick={() => openDialog(theme, 'neutral')}>{m.kit_dialog_open_neutral()}</Button>
			<Button onclick={() => openDialog(theme, 'disabled')}>
				{m.kit_dialog_open_disabled()}
			</Button>
			<Button onclick={() => openDialog(theme, 'danger')}>{m.kit_dialog_open()}</Button>
		</div>
	</section>
{/snippet}

<main class="min-h-dvh bg-app-bg px-6 py-8 text-app-ink">
	<div class="mx-auto flex w-full max-w-[1320px] flex-col gap-8">
		<header class="flex flex-col gap-4 border-b border-app-line pb-6">
			<div class="flex flex-col gap-1">
				<h1 class="font-display text-2xl font-bold tracking-tight">{m.kit_title()}</h1>
				<p class="max-w-2xl text-sm leading-6 text-app-ink-muted">{m.kit_subtitle()}</p>
			</div>
			<div class="flex flex-wrap items-center gap-2">
				<span class="mr-1 text-xs font-medium text-app-ink-muted">{m.kit_theme_label()}</span>
				{#each themeButtons as option (option.value)}
					<Button
						variant={themePreference === option.value ? 'filled' : 'clear'}
						onclick={() => chooseTheme(option.value)}
					>
						{option.label}
					</Button>
				{/each}
				<span class="mx-1 h-5 w-px bg-app-line" aria-hidden="true"></span>
				<Button variant={notchOpen ? 'filled' : 'clear'} onclick={() => (notchOpen = !notchOpen)}>
					{m.kit_notch_toggle()}
				</Button>
			</div>
		</header>

		<section class="flex flex-col gap-4">
			<h2 class="font-display text-lg font-bold">{m.kit_section_navigation()}</h2>
			<div class="flex flex-col gap-6 rounded-[24px] border border-app-line bg-app-bg">
				{#each THEMES as theme (theme)}
					<div class="flex flex-col gap-2">
						<h3
							class="px-4 pt-4 font-display text-sm font-bold tracking-[0.02em] text-app-ink uppercase"
						>
							{theme === 'light' ? m.kit_light_panel() : m.kit_dark_panel()}
						</h3>
						<div class="overflow-hidden rounded-[18px] border border-app-line">
							<SurfaceProvider {theme} class="bg-app-bg text-app-ink">
								<Navigation
									mode="default"
									method="COMPLEMENTARY"
									canUndo
									canRedo
									onMethodChange={(next: Method) => {
										methodGlass = next;
									}}
									onColorblind={() => {}}
									onTweak={() => {}}
									onSettings={() => {}}
								/>
							</SurfaceProvider>
							<SurfaceProvider {theme} class="bg-app-bg text-app-ink">
								<Navigation
									mode="colorblind"
									colorblindType="protanopia"
									canUndo
									canRedo
									onColorblindTypeChange={() => {}}
									onCancel={() => {}}
									onSettings={() => {}}
								/>
							</SurfaceProvider>
							<SurfaceProvider {theme} class="bg-app-bg text-app-ink">
								<Navigation
									mode="contrast"
									canUndo
									canRedo
									onCancel={() => {}}
									onSettings={() => {}}
								/>
							</SurfaceProvider>
							<SurfaceProvider {theme} class="bg-app-bg text-app-ink">
								<Navigation
									mode="tweak"
									tweakDraft={sliderValues}
									canUndo
									canRedo
									onTweakDraftChange={(draft: TweakDraft) => {
										sliderValues = draft;
									}}
									onTweakConfirm={() => {}}
									onCancel={() => {}}
									onSettings={() => {}}
								/>
							</SurfaceProvider>
						</div>
					</div>
				{/each}
			</div>
		</section>

		<div class="grid gap-6 xl:grid-cols-2">
			{#each THEMES as theme (theme)}
				<SurfaceProvider
					{theme}
					class="flex flex-col gap-8 rounded-[32px] border border-app-line bg-app-bg p-6 text-app-ink"
				>
					<h2 class="font-display text-lg font-bold">
						{theme === 'light' ? m.kit_light_panel() : m.kit_dark_panel()}
					</h2>
					{@render primitiveShowcase(theme)}
				</SurfaceProvider>
			{/each}
		</div>
	</div>
</main>

<SurfaceProvider theme="light">
	<Dialog
		bind:open={dialogLightOpen}
		title={m.kit_dialog_title()}
		description={m.kit_dialog_description()}
		cancelLabel={m.kit_dialog_close()}
		confirmLabel={dialogLightMode === 'danger' ? m.kit_dialog_confirm() : m.nav_confirm()}
		confirmTone={dialogLightMode === 'danger' ? 'danger' : 'neutral'}
		cancelDisabled={dialogLightMode === 'disabled'}
		confirmDisabled={dialogLightMode === 'disabled'}
	/>
</SurfaceProvider>

<SurfaceProvider theme="dark">
	<Dialog
		bind:open={dialogDarkOpen}
		title={m.kit_dialog_title()}
		description={m.kit_dialog_description()}
		cancelLabel={m.kit_dialog_close()}
		confirmLabel={dialogDarkMode === 'danger' ? m.kit_dialog_confirm() : m.nav_confirm()}
		confirmTone={dialogDarkMode === 'danger' ? 'danger' : 'neutral'}
		cancelDisabled={dialogDarkMode === 'disabled'}
		confirmDisabled={dialogDarkMode === 'disabled'}
	/>
</SurfaceProvider>
