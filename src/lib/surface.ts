import { getContext } from 'svelte';
import type { OverlayTone } from './overlay';
import type { AppTheme } from './theme';

/**
 * Surface context carried through component trees and into portalled overlays.
 * `theme` mirrors the nearest app-theme surface; `overlayTone` is set when a
 * subtree sits on a swatch and must derive ink/glass from the swatch colour.
 */
export type SurfaceContextState = {
	theme?: AppTheme;
	overlayTone?: OverlayTone;
};

export const SURFACE_CONTEXT_KEY = Symbol('surface-context');

export function getSurfaceContext(): SurfaceContextState {
	return getContext<SurfaceContextState | undefined>(SURFACE_CONTEXT_KEY) ?? {};
}
