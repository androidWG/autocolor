import type { SwatchView } from '../state/schema';

/** Semantic navigation states from the shell component set. */
export type NavigationMode = 'default' | 'contrast' | 'colorblind' | 'tweak';

/**
 * Map persisted palette state onto the navigation mode.
 * `split` is the persisted colorblind view until Phase 3/5 split work refines it.
 */
export function navigationModeFor(swatchView: SwatchView, tweakActive: boolean): NavigationMode {
	if (tweakActive) return 'tweak';
	if (swatchView === 'contrast') return 'contrast';
	if (swatchView === 'split') return 'colorblind';
	return 'default';
}
