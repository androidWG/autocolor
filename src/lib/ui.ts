/**
 * Shared Tailwind class strings. Keeping them whole (rather than composing
 * fragments) lets the Tailwind scanner see every utility that is used.
 */

export const buttonClass =
	'inline-flex items-center justify-center gap-2 rounded-panel border border-line-strong bg-panel px-3.5 py-2 text-ink shadow-sm transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export const smallButtonClass =
	'inline-flex items-center justify-center gap-2 rounded-panel border border-line-strong bg-panel px-3 py-1.5 text-xs text-ink shadow-sm transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export const primaryButtonClass =
	'inline-flex items-center justify-center gap-2.5 rounded-panel border border-accent bg-accent px-3.5 py-2 font-semibold text-white shadow-sm transition-colors hover:border-[#3d45e8] hover:bg-[#3d45e8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

export const toolBaseClass =
	'relative grid place-items-center rounded-lg text-tool transition-[opacity,background-color] duration-150 hover:bg-ink/8 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent';

export const toolSizeClass = 'size-[clamp(30px,calc(29px+5.5cqw),46px)]';

export const toolSmallSizeClass = 'size-7';

export const toolRevealClass =
	'opacity-0 group-hover/swatch:opacity-100 group-focus-within/swatch:opacity-100 max-[720px]:opacity-100';

export const toolVisibleClass = 'opacity-100';

export const toolLabelClass =
	'rounded-md bg-white px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap text-ink shadow-md select-none';
