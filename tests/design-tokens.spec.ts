import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = new URL('..', import.meta.url).pathname;
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
const css = read('src/lib/styles/tokens.css');
const materials = read('src/lib/styles/materials.css');
const motion = read('src/lib/styles/motion.css');
const layout = read('src/routes/layout.css');
const kitDir = 'src/lib/components/kit';
const kitComponents = readdirSync(join(root, kitDir))
	.filter((name) => name.endsWith('.svelte'))
	.map((name) => ({ name, source: read(join(kitDir, name)) }));

describe('material tokens and kit guardrails', () => {
	it('keeps raw paints, shines, blur, shadows, and motion at the captured values', () => {
		expect(css).toContain('--glass-bg: #ffffff59;');
		expect(css).toContain('--glass-bg-darker: #ffffff99;');
		expect(css).toContain('--glass-bg-light: #ffffff26;');
		expect(css).toContain('--glass-dark-bg: #00000040;');
		expect(css).toContain('--glass-dark-bg-dark: #00000066;');
		expect(css).toContain('--glass-dark-bg-darker: #000000a6;');
		expect(css).toContain('--glass-stroke-light: #ffffff33;');
		expect(css).toContain('--glass-pill-light: #ffffff59;');
		expect(css).toContain('--glass-pill-dark: #00000040;');
		expect(css).toContain('--glass-danger: #c6362f;');
		expect(css).toContain('--glass-danger-light: #c6362fbf;');
		expect(css).toContain('--ink-light: #f5f5f5;');
		expect(css).toContain('--ink-dark: #191919;');
		expect(css).toContain('--ink-disabled-light: #ffffff80;');
		expect(css).toContain('--ink-disabled-dark: #19191980;');
		expect(css).toContain('--material-blur-strong: 16px;');
		expect(css).toContain('--material-blur-menu: 50px;');
		expect(css).toContain('--material-blur-trigger: 4px;');
		expect(css).toContain('--material-blur-thumb: 8px;');
		expect(css).toContain('--motion-duration-fast: 150ms;');
		expect(css).toContain('--motion-ease-out: cubic-bezier(0, 0, 0.58, 1);');
	});

	it('deduplicates the scheme blocks and keeps app tokens theme-only', () => {
		expect(css).toMatch(/:root,\s*\[data-theme='light'\],\s*\[data-overlay-tone='dark'\]\s*\{/);
		expect(css).toMatch(/\[data-theme='dark'\],\s*\[data-overlay-tone='light'\]\s*\{/);
		expect(css.match(/--scheme-ink:/g)?.length).toBe(2);
		expect(css).toContain('--app-bg: #ffffff;');
		expect(css).toContain('--app-bg: #151515;');
		expect(layout).toContain("@import 'tailwindcss';");
		expect(layout).toContain("@import '../lib/styles/tokens.css';");
		expect(layout).toContain("@import '../lib/styles/materials.css';");
		expect(layout).toContain("@import '../lib/styles/motion.css';");
		expect(layout).not.toContain('@utility material');
		expect(materials).toContain('@layer components {');
		expect(layout).not.toContain('@keyframes');
		expect(layout).not.toContain('--scheme-');
	});

	it('uses semantic material classes instead of arbitrary material properties in kit markup', () => {
		for (const { name, source } of kitComponents) {
			expect(source, name).not.toMatch(/\[--material-/);
		}
		for (const recipe of [
			'material-trigger',
			'material-button',
			'material-icon-button',
			'material-option-list',
			'material-option-row',
			'material-tag',
			'material-color-code',
			'material-tooltip',
			'material-dialog',
			'material-slider-thumb',
			'material-panel',
			'material-navigation',
			'material-swatch-controls',
			'material-swatch-button'
		]) {
			expect(materials, recipe).toContain(`.${recipe}`);
		}
	});

	it('keeps the shine peak at the top and the hue track stops exact', () => {
		expect(css.match(/^\t\tfrom 180deg,$/gm)?.length).toBe(3);
		expect(css).toContain('#ffffffcc 50%');
		expect(css).toContain('#ffffff66 50%');
		expect(css).toContain('#ffffff7a 50%');
		expect(css).toContain('#f36158 0%');
		expect(css).toContain('#f3bf4a 14%');
		expect(css).toContain('#cbd84e 29%');
		expect(css).toContain('#50c990 43%');
		expect(css).toContain('#56bfe6 57%');
		expect(css).toContain('#696be2 71%');
		expect(css).toContain('#ca69db 86%');
		expect(css).toContain('#f36158 100%');
	});

	it('prevents material variables from leaking into nested components', () => {
		for (const name of [
			'fill',
			'ink',
			'shine',
			'stroke-base',
			'shadow',
			'blur',
			'fill-hover',
			'shadow-hover',
			'fill-disabled',
			'ink-disabled'
		]) {
			expect(css).toMatch(
				new RegExp(`@property --material-${name} \\{\\s*syntax: '\\*';\\s*inherits: false;\\s*\\}`)
			);
		}
	});

	it('uses no figma-named identifiers and no ad-hoc brightness or press-scale hacks', () => {
		const entries: Array<[string, string]> = [
			['tokens.css', css],
			['materials.css', materials],
			['motion.css', motion],
			['layout.css', layout],
			...kitComponents.map((entry) => [entry.name, entry.source] as [string, string])
		];
		for (const [name, source] of entries) {
			expect(source, name).not.toMatch(/figma/i);
			expect(source, name).not.toMatch(/brightness-110/);
			expect(source, name).not.toMatch(/active:scale-95/);
		}
	});

	it('transitions every material state change at the shared hover motion', () => {
		const material = materials.slice(materials.indexOf('@utility material {'));
		for (const property of [
			'background-color',
			'box-shadow',
			'color',
			'opacity',
			'-webkit-backdrop-filter',
			'backdrop-filter'
		]) {
			expect(material).toContain(`${property} var(--motion-duration-fast) var(--motion-ease-out)`);
		}
		expect(material).toContain('&::before,\n\t&::after {');
		expect(material).toContain('--_material-shine-hover: var(--material-shine-hover, none);');
		expect(material).toContain('background-color: var(--_material-stroke-base-hover);');
		expect(material).toMatch(/&::after \{[\s\S]*opacity: 0;[\s\S]*\}/);
		expect(material).toMatch(/&::after \{\s*opacity: 1;\s*\}/);
	});

	it('defines the swatch controls state recipe inside the components layer', () => {
		expect(css).toContain('--motion-duration-controls: 500ms;');
		const components = materials.slice(materials.indexOf('@layer components {'));
		for (const state of ['hidden', 'collapsed', 'locked-rest']) {
			expect(components).toContain(`.material-swatch-controls[data-controls-state='${state}']`);
		}
		expect(components).toContain('.material-swatch-controls-group');
		expect(components).toContain('.material-swatch-lock-icon');
		expect(components).toContain("aria-pressed='true'");
		expect(materials).not.toMatch(/\[--material-/);
	});

	it('uses overlay ink and the compact glass recipes for the picker controls', () => {
		const trigger = materials.match(/\.material-dropdown-small-trigger \{([^}]+)\}/)?.[1];
		expect(trigger).toContain('--material-ink: var(--scheme-ink);');
		expect(trigger).toContain('--material-fill: var(--glass-bg-light);');
		expect(trigger).toContain('--material-shine: var(--shine-light);');
		expect(trigger).toContain('--material-stroke-width: 0.5px;');
		expect(trigger).toContain('--material-disabled-opacity: 0.4;');
		expect(css).toContain('--radius-dropdown-small: 16px;');
		expect(materials).toMatch(
			/\.material-option-list\[data-size='sm'\] \{[^}]*border-radius: var\(--radius-dropdown-small\)/
		);
		expect(materials).toMatch(
			/\.material-icon-button\[data-size='xs'\] \{[^}]*width: 24px;[^}]*height: 24px;/
		);
	});

	it('fades each overflow edge independently with the menu paint', () => {
		for (const [edge, direction] of [
			['top', 'bottom'],
			['bottom', 'top']
		]) {
			expect(materials).toContain(
				`.material-option-list[data-fade-${edge}='true'] .material-option-list-fade[data-fade='${edge}']`
			);
			expect(materials).toContain(
				`linear-gradient(to ${direction}, var(--scheme-menu-fill) 0%, transparent 15%)`
			);
		}
		expect(materials).toMatch(/\.material-option-list-fade \{[^}]*pointer-events: none;/);
	});

	it('uses the live hue only for picker saturation and brightness tracks', () => {
		for (const [track, start] of [
			['saturation', '#ffffff'],
			['brightness', '#000000']
		]) {
			const base = `.material-slider-track[data-track='${track}']`;
			const picker = `.material-slider-track[data-variant='picker'][data-track='${track}']`;
			expect(materials.split(base)[1]?.split('}')[0]).toContain(`var(--track-${track})`);
			expect(materials.split(picker)[1]?.split('}')[0]).toContain(
				`linear-gradient(90deg, ${start}, var(--slider-hue))`
			);
		}
	});

	it('defines picker card paints and recipes inside the components layer', () => {
		expect(css).toContain('--picker-card-fill: #000000;');
		expect(css).toContain('--picker-card-overlay: #ffffff1a;');
		expect(css).toContain('--radius-picker: 12px;');
		const components = materials.slice(materials.indexOf('@layer components {'));
		for (const recipe of [
			'.material-picker-card',
			'.material-picker-pad',
			'.material-picker-handle'
		]) {
			expect(components).toContain(recipe);
		}
		expect(components).toContain(".material-picker-card[data-variant='hex']");
		expect(components).toContain('height: 174px;');
		expect(components).toContain(".material-picker-card[data-variant='sliders']");
		expect(components).toContain('height: 280px;');
		expect(components).toContain(".material-swatch-controls[data-controls-layout='picker']");
	});

	it('keeps dialog close-free', () => {
		const dialog = kitComponents.find((entry) => entry.name === 'Dialog.svelte')?.source ?? '';
		expect(dialog).not.toContain('XIcon');
		expect(dialog).not.toContain('Dialog.Close');
		expect(dialog).toContain('confirmTone');
	});
});
