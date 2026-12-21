import type { Tooltip } from 'bits-ui';

/** Global hover delay shared by the app tooltip provider and tests. */
export const TOOLTIP_DELAY_MS = 500;

export type TooltipSide = 'top' | 'right' | 'bottom' | 'left';

/** Content carried by each trigger in a singleton tooltip group. */
export interface GlassTooltipPayload {
	label: string;
	side: TooltipSide;
	sideOffset: number;
}

export type GlassTooltipTether = Tooltip.Tether<GlassTooltipPayload>;
