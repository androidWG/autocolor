import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = new URL('..', import.meta.url).pathname;
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
const css = read('src/routes/layout.css');
const ui = read('src/lib/ui.ts');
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
			['layout.css', css],
			['ui.ts', ui],
			...kitComponents.map((entry) => [entry.name, entry.source] as [string, string])
		];
		for (const [name, source] of entries) {
			expect(source, name).not.toMatch(/figma/i);
			expect(source, name).not.toMatch(/brightness-110/);
			expect(source, name).not.toMatch(/active:scale-95/);
		}
	});

	it('transitions every material state change at the shared hover motion', () => {
		const material = css.slice(css.indexOf('@utility material {'));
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

	it('keeps kit components style-block free and dialog close-free', () => {
		for (const { name, source } of kitComponents) {
			expect(source, name).not.toContain('<style');
		}
		const dialog = kitComponents.find((entry) => entry.name === 'Dialog.svelte')?.source ?? '';
		expect(dialog).not.toContain('XIcon');
		expect(dialog).not.toContain('Dialog.Close');
		expect(dialog).toContain('confirmTone');
	});
});
