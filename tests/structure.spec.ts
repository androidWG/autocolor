import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = new URL('..', import.meta.url).pathname;
const srcLib = join(root, 'src/lib');

function filesIn(dir: string): string[] {
	return readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? filesIn(path) : [path];
	});
}

describe('module structure', () => {
	it('keeps every module in a concern folder with no files at the src/lib root', () => {
		const entries = readdirSync(srcLib);
		for (const entry of entries) {
			expect(statSync(join(srcLib, entry)).isDirectory(), entry).toBe(true);
		}
		for (const path of [
			'color/color.ts',
			'color/color-names.ts',
			'color/colorblind.ts',
			'color/contrast.ts',
			'color/tweak.ts',
			'color/shades.ts',
			'color/picker.ts',
			'color/picker-session.ts',
			'palette/index.ts',
			'palette/colorblind.ts',
			'palette/operations.ts',
			'palette/contrast.ts',
			'palette/contrast-selection.ts',
			'palette/history.ts',
			'palette/tweak.ts',
			'palette/shades.ts',
			'generate/stats.ts',
			'generate/generator.ts',
			'generate/auto/index.ts',
			'labels/methods.ts',
			'state/schema.ts',
			'state/storage.ts',
			'state/theme.ts',
			'state/overlay.ts',
			'state/surface.ts',
			'ui/cn.ts',
			'ui/notch.ts',
			'ui/motion.ts',
			'ui/slider.ts',
			'ui/dropdown.ts',
			'ui/navigation.ts',
			'ui/numeric-input.ts',
			'ui/swatch-controls.ts',
			'ui/tooltip.ts',
			'browser/clipboard.ts',
			'browser/download.ts',
			'browser/shortcuts.ts',
			'data/prior.json'
		]) {
			expect(existsSync(join(srcLib, path)), path).toBe(true);
		}
		expect(existsSync(join(root, 'src/lib/components/palette/SwatchSurface.svelte'))).toBe(true);
		expect(existsSync(join(root, 'src/lib/components/palette/SplitView.svelte'))).toBe(true);
		expect(existsSync(join(root, 'src/lib/components/palette/ShadesView.svelte'))).toBe(true);
		expect(existsSync(join(root, 'src/lib/components/palette/BasicContrastPill.svelte'))).toBe(
			true
		);
	});

	it('keeps Tweak preview and slider controls on the shared components', () => {
		const paletteComponents = readdirSync(join(root, 'src/lib/components/palette')).filter((name) =>
			name.endsWith('.svelte')
		);
		expect(paletteComponents.filter((name) => /tweak|preview/i.test(name))).toEqual([]);
		const kitComponents = readdirSync(join(root, 'src/lib/components/kit')).filter((name) =>
			name.endsWith('.svelte')
		);
		expect(kitComponents.filter((name) => /slider/i.test(name))).toEqual(['Slider.svelte']);
		const splitView = readFileSync(
			join(root, 'src/lib/components/palette/SplitView.svelte'),
			'utf8'
		);
		expect(splitView).toContain("kind: 'colorblind'");
		expect(splitView).toContain("kind: 'tweak'");
		const swatchCard = readFileSync(
			join(root, 'src/lib/components/palette/SwatchCard.svelte'),
			'utf8'
		);
		expect(swatchCard).toContain('<SplitView kind="colorblind"');
		expect(swatchCard).toContain('<SplitView kind="tweak"');
		const paletteAdjustment = readFileSync(
			join(root, 'src/lib/components/kit/PaletteAdjustment.svelte'),
			'utf8'
		);
		expect(paletteAdjustment).toContain("from './Slider.svelte'");
	});

	it('never imports the local training corpus into runtime modules', () => {
		const runtimeFiles = [
			...filesIn(srcLib).filter((file) => !file.includes('/paraglide/')),
			...filesIn(join(root, 'src/routes'))
		].filter((file) => /\.(ts|js|svelte)$/.test(file));
		const forbidden = /data-local|cassette|CASSETTE_PATH|(?:from|import\()\s*['"][^'"]*scripts\//;
		for (const file of runtimeFiles) {
			expect(readFileSync(file, 'utf8'), relative(root, file)).not.toMatch(forbidden);
		}
		const prior = readFileSync(join(srcLib, 'generate/auto/prior.ts'), 'utf8');
		expect(prior).toContain("from '../../data/prior.json'");
	});
});
