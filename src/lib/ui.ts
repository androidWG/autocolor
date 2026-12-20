/**
 * Shared Tailwind class strings. Keeping them whole (rather than composing
 * fragments) lets the Tailwind scanner see every utility that is used.
 */

export const appFocusRingClass =
	'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent';

/* ---------------- legacy app-shell classes ---------------- */

export const buttonClass =
	'inline-flex items-center justify-center gap-2 rounded-panel border border-line-strong bg-panel px-3.5 py-2 text-ink shadow-sm transition-colors duration-150 ease-out hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export const smallButtonClass =
	'inline-flex items-center justify-center gap-2 rounded-panel border border-line-strong bg-panel px-3 py-1.5 text-xs text-ink shadow-sm transition-colors duration-150 ease-out hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export const primaryButtonClass =
	'inline-flex items-center justify-center gap-2.5 rounded-panel border border-accent bg-accent px-3.5 py-2 font-semibold text-white shadow-sm transition-colors duration-150 ease-out hover:border-[#3d45e8] hover:bg-[#3d45e8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export const toolBaseClass =
	'relative grid place-items-center rounded-lg text-tool transition-[opacity,background-color,color,box-shadow] duration-150 ease-out hover:bg-ink/8 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';

export const toolSizeClass = 'size-[clamp(30px,calc(29px+5.5cqw),46px)]';

export const toolSmallSizeClass = 'size-7';

export const toolRevealClass =
	'opacity-0 group-hover/swatch:opacity-100 group-focus-within/swatch:opacity-100 max-[720px]:opacity-100';

export const toolVisibleClass = 'opacity-100';

/* ---------------- shared material recipes ---------------- */

export const glassSurfaceClass =
	'material [--material-fill:var(--scheme-fill)] [--material-shine:var(--scheme-shine)] [--material-stroke-base:var(--scheme-shine-base)] [--material-shadow:var(--elevation-light)] [--material-blur:var(--material-blur-strong)] [--material-ink:var(--scheme-ink)]';

export const glassTooltipClass =
	'material z-50 inline-flex min-h-7 min-w-[63px] items-center justify-center gap-2.5 overflow-hidden rounded-tooltip px-2.5 py-1 font-sans text-[13px] leading-[18px] font-normal whitespace-nowrap select-none [--material-fill:var(--glass-dark-bg-darker)] [--material-ink:var(--ink-light)] [--material-shine:var(--shine-dark)] [--material-stroke-base:#0000001a] [--material-shadow:var(--elevation-light)] [--material-blur:var(--material-blur-strong)]';

/** Old ToolButton label now uses the same single dark glass tooltip style. */
export const toolLabelClass = glassTooltipClass;

export const disabledClass =
	'disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:opacity-40';

/* ---------------- kit primitives ---------------- */

export const actionButtonBaseClass =
	'material inline-flex h-8 items-center justify-center gap-2 rounded-control px-[15px] py-2 font-sans text-[14px] leading-[16px] font-normal whitespace-nowrap select-none outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent [--material-disabled-opacity:0.4]';

export const actionButtonFilledClass =
	'[--material-fill:var(--scheme-fill)] [--material-shine:var(--scheme-shine)] [--material-stroke-base:var(--scheme-shine-base)] [--material-shadow:var(--elevation-light)] [--material-ink:var(--scheme-ink)] [--material-fill-hover:var(--scheme-fill-light)] [--material-shadow-hover:var(--elevation-medium)]';

export const actionButtonClearClass =
	'[--material-ink:var(--scheme-ink)] [--material-fill-hover:var(--scheme-fill)] [--material-shine-hover:var(--scheme-shine)] [--material-stroke-base-hover:var(--scheme-shine-base)] [--material-shadow-hover:var(--elevation-medium)]';

export const actionButtonDangerFilledClass =
	'[--material-fill:var(--glass-danger-light)] [--material-ink:var(--ink-light)] [--material-shine:var(--shine-light)] [--material-stroke-base:#ffffff1a] [--material-shadow:var(--elevation-light)] [--material-fill-hover:var(--glass-danger)] [--material-shadow-hover:var(--elevation-medium)]';

export const actionButtonDangerClearClass =
	'[--material-ink:var(--ink-light)] [--material-fill-hover:var(--glass-danger-light)] [--material-shine-hover:var(--shine-light)] [--material-stroke-base-hover:#ffffff1a] [--material-shadow-hover:var(--elevation-medium)]';

/** Legacy aliases retained for old consumers. */
export const actionButtonDangerClass = actionButtonDangerFilledClass;
export const actionButtonMdClass = '';
export const actionButtonSmClass = '';

export const iconButtonBaseClass =
	'material relative grid shrink-0 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent [--material-ink:var(--scheme-ink)] [--material-ink-disabled:var(--scheme-ink-disabled)] [--material-fill-disabled:transparent] [--material-shine-disabled:none] [--material-stroke-base-disabled:transparent] [--material-shadow-disabled:none] [--material-blur-disabled:0px]';

export const iconButtonTransparentClass =
	'[--material-fill-hover:var(--scheme-transparent-hover-fill)] [--material-shine-hover:var(--scheme-shine)] [--material-stroke-base-hover:var(--scheme-shine-base)] [--material-shadow-hover:var(--elevation-medium)] [--material-blur-hover:var(--material-blur-strong)]';

export const iconButtonGlassClass =
	'[--material-fill:var(--scheme-fill)] [--material-shine:var(--scheme-shine)] [--material-stroke-base:var(--scheme-shine-base)] [--material-shadow:var(--elevation-light)] [--material-blur:var(--material-blur-strong)] [--material-fill-hover:var(--scheme-fill-darker)] [--material-shadow-hover:var(--elevation-medium)]';

export const iconButtonSmClass = 'size-9';
export const iconButtonMdClass = 'size-[46px]';

export const navigationBarClass =
	'relative z-30 flex h-[62px] w-full shrink-0 items-center justify-between px-[42px] py-2 font-sans text-[14px] leading-[16px] font-normal text-scheme-ink';

export const navigationLeftClass = 'flex h-6 min-w-0 flex-1 basis-0 items-center gap-4';

export const navigationLeftCompactClass = 'flex h-6 shrink-0 items-center gap-4';

export const navigationRightClass = 'flex min-w-0 flex-1 basis-0 items-center justify-end gap-3';

export const navigationRightCompactClass = 'flex shrink-0 items-center gap-3';

export const navigationBrandClass =
	'm-0 inline-flex h-5 items-baseline font-mono text-[28px] leading-[20px] font-bold tracking-[0] whitespace-nowrap select-none';

export const navigationBrandMutedClass = 'text-app-brand-muted';

export const navigationBrandStrongClass = 'text-app-brand italic';

export const navigationSeparatorClass = 'h-6 w-px shrink-0 bg-scheme-ink';

export const navigationModeInfoClass = 'flex items-center gap-2 text-scheme-ink';

export const navigationModeLabelClass =
	'font-sans text-[14px] leading-[16px] font-normal whitespace-nowrap';

export const navigationModeIconClass = 'size-[18px] shrink-0';

export const paletteAdjustmentClass =
	'flex h-[46px] min-w-0 max-w-[800px] flex-1 basis-0 items-center gap-8 rounded-[16px] px-8';

export const menuTriggerWidthClass = 'w-[183.33px]';

export const optionListWidthClass = 'w-[182px]';

export const menuTriggerBaseClass =
	'material group flex h-[46px] shrink-0 items-center gap-2 rounded-trigger border border-transparent py-2.5 pr-3 pl-3.5 font-sans text-[14px] leading-[16px] font-normal outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent [--material-ink:var(--scheme-ink)] [--material-ink-disabled:var(--scheme-ink-disabled)] [--material-fill-disabled:transparent] [--material-shine-disabled:none] [--material-stroke-base-disabled:transparent] [--material-shadow-disabled:none]';

export const menuTriggerGlassClass =
	'[--material-fill:var(--scheme-fill)] [--material-shine:var(--scheme-shine)] [--material-stroke-base:var(--scheme-trigger-stroke-base)] [--material-blur:var(--material-blur-trigger)] [--material-fill-hover:var(--scheme-trigger-hover-fill)] [--material-stroke-base-hover:var(--scheme-trigger-hover-base)]';

export const menuTriggerTransparentClass =
	'[--material-fill-hover:var(--glass-dark-bg)] [--material-shine-hover:var(--scheme-shine)] [--material-stroke-base-hover:var(--scheme-transparent-trigger-hover-base)]';

export const menuTriggerClass = `${menuTriggerBaseClass} ${menuTriggerWidthClass} ${menuTriggerGlassClass}`;
export const glassTriggerClass = menuTriggerClass;

export const optionListBaseClass =
	'material motion-option-list z-50 flex flex-col overflow-hidden rounded-option-list border border-transparent p-2 outline-none [--material-shine:var(--scheme-menu-shine)] [--material-shine-hover:var(--scheme-menu-shine)] [--material-stroke-base:var(--scheme-menu-stroke-base)] [--material-stroke-base-hover:var(--scheme-menu-stroke-base)] [--material-shadow:var(--elevation-menu)] [--material-shadow-hover:var(--elevation-menu)] [--material-blur:var(--material-blur-menu)] [--material-blur-hover:var(--material-blur-menu)] [--material-ink:var(--scheme-ink)]';

export const optionListGlassClass = `${optionListBaseClass} [--material-fill:var(--scheme-menu-fill)]`;

export const optionListTransparentClass = `${optionListBaseClass} [--material-fill:var(--scheme-menu-transparent-fill)]`;

/** Legacy alias. */
export const optionListClass = `${optionListGlassClass} ${optionListWidthClass}`;
export const glassMenuClass = optionListClass;

export const optionRowClass =
	'material flex h-[34px] w-full cursor-default items-center justify-end gap-2 rounded-control px-3 py-2 text-left font-sans [--material-backdrop:none] text-[13px] leading-[18px] font-normal outline-none select-none [--material-ink:var(--scheme-ink)] [--material-fill-hover:var(--scheme-transparent-hover-fill)] [--material-shine-hover:var(--scheme-shine)] [--material-stroke-base-hover:var(--scheme-shine-base)] [--material-shadow-hover:var(--elevation-light)]';

export const sliderRootClass = 'relative flex h-5 w-full touch-none items-center select-none';

export const sliderDefaultRootClass = 'flex w-[130px] shrink-0 flex-col';

export const sliderFluidRootClass = 'flex min-w-0 flex-1 basis-0 flex-col';

export const sliderTrackClass =
	'pointer-events-none absolute inset-x-0 top-[5px] h-2.5 rounded-[16px] shadow-track';

export const sliderTrackHueClass = 'bg-[image:var(--track-hue)]';
export const sliderTrackSaturationClass = 'bg-[image:var(--track-saturation)]';
export const sliderTrackBrightnessClass = 'bg-[image:var(--track-brightness)]';
export const sliderTrackTemperatureClass = 'bg-[image:var(--track-temperature)]';

export const sliderRangeClass = 'absolute h-full rounded-full bg-scheme-ink';

export const sliderThumbClass =
	'material block size-4 rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent [--material-fill:var(--scheme-thumb-fill)] [--material-shine:var(--scheme-shine)] [--material-stroke-base:var(--scheme-shine-base)] [--material-shadow:var(--elevation-light)] [--material-blur:var(--material-blur-thumb)] [--material-fill-hover:var(--scheme-thumb-fill-hover)] [--material-shadow-hover:var(--elevation-strong)] [--material-disabled-opacity:0.4]';

export const dialogOverlayClass =
	'motion-dialog-overlay fixed inset-0 z-50 bg-scrim backdrop-blur-[2px]';

export const dialogContentClass =
	'material motion-dialog-panel fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[349px] max-w-[calc(100vw-32px)] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-dialog border border-transparent p-4 outline-none [--material-fill:var(--scheme-fill)] [--material-shine:var(--scheme-shine)] [--material-stroke-base:var(--scheme-shine-base)] [--material-shadow:var(--elevation-menu)] [--material-blur:var(--material-blur-menu)] [--material-ink:var(--scheme-ink)]';

export const dialogBodyInMotionClass = 'motion-dialog-body-in';

export const dialogBodyOutMotionClass = 'motion-dialog-body-out';

export const dialogCancelInMotionClass = 'motion-dialog-action-in [--motion-action-in-delay:100ms]';

export const dialogCancelOutMotionClass =
	'motion-dialog-action-out [--motion-action-out-position-delay:0ms] [--motion-action-out-scale-delay:150ms] [--motion-action-out-fade-delay:300ms]';

export const dialogConfirmInMotionClass = 'motion-dialog-action-in';

export const dialogConfirmOutMotionClass =
	'motion-dialog-action-out [--motion-action-out-position-delay:50ms] [--motion-action-out-scale-delay:200ms] [--motion-action-out-fade-delay:350ms]';

export const optionRowInMotionClass = 'motion-option-row-in';

export const optionRowOutMotionClass = 'motion-option-row-out';

export const menuChevronClass = 'size-6 shrink-0 transition-transform duration-[250ms]';

export const menuChevronOpenClass = 'rotate-180 ease-[cubic-bezier(0,0,0.58,1)]';

export const menuChevronClosedClass = 'rotate-0 ease-[cubic-bezier(0.42,0,1,1)]';

export const tagBaseClass =
	'material inline-flex h-5 items-center gap-1 overflow-hidden rounded-tag border border-transparent pl-2 font-display text-[11px] leading-[12px] font-bold whitespace-nowrap select-none [--material-stroke-width:1px]';

export const tagPassClass =
	'[--material-fill:var(--glass-bg-light)] [--material-ink:var(--scheme-ink)] [--material-shine:none] [--material-stroke-base:var(--glass-stroke-light)] [--material-blend:normal] [--material-shadow:var(--elevation-tag)]';

export const tagFailClass =
	'[--material-fill:var(--glass-dark-bg-dark)] [--material-ink:var(--ink-light)] [--material-shine:var(--shine-dark)] [--material-stroke-base:#0000001a] [--material-shadow:var(--elevation-tag)]';

export const tagNeutralClass =
	'[--material-fill:var(--scheme-fill)] [--material-ink:var(--scheme-ink)] [--material-shine:var(--scheme-shine)] [--material-stroke-base:var(--scheme-shine-base)] [--material-shadow:var(--elevation-tag)]';

export const colorCodeClass =
	'material inline-flex h-[38px] shrink-0 items-center justify-center rounded-color-code border-[0.49px] border-transparent px-3 py-2.5 font-mono text-[24px] leading-[28px] font-bold uppercase [--material-fill:var(--scheme-fill)] [--material-shine:var(--scheme-shine)] [--material-stroke-base:var(--scheme-code-stroke-base)] [--material-stroke-width:0.49px] [--material-shadow:var(--elevation-medium)] [--material-ink:var(--scheme-ink)]';

export const colorCodeTransparentClass =
	'material inline-flex h-[38px] shrink-0 items-center justify-center rounded-color-code px-3 py-2.5 font-mono text-[24px] leading-[28px] font-bold uppercase [--material-fill:transparent] [--material-shine:none] [--material-shadow:none] [--material-ink:var(--scheme-ink)]';

/** Legacy alias. */
export const glassPillClass = colorCodeClass;

export const colorNameClass =
	'inline-flex items-center font-sans text-[14px] leading-[16px] font-medium text-scheme-ink-muted';

export const statLabelClass =
	'font-display text-[16px] leading-[20px] font-bold tracking-[0.07em] text-scheme-ink-muted uppercase';

export const statValueClass =
	'font-mono text-[16px] leading-[20px] font-normal tracking-[0.07em] text-scheme-ink uppercase';

export const statIconValueClass =
	'font-mono text-[18px] leading-[24px] font-normal text-scheme-ink';
