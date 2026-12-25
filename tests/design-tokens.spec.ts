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
		expect(css).toContain('--material-blur-tooltip: 8px;');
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

	it('defines swatch actions and controls motion recipes in the components layer', () => {
		expect(css).toContain('--motion-ease-content: cubic-bezier(0.05, 0.4, 0.5, 1);');
		expect(css).toContain('--motion-ease-fade: cubic-bezier(0.5, 0, 0.5, 1);');
		expect(css).toContain('--motion-ease-drag: cubic-bezier(0.42, 0, 0.24, 1);');
		expect(css).toContain('--motion-ease-overshoot: cubic-bezier(0.45, 1.45, 0.8, 1);');
		expect(css).toContain('--motion-duration-contrast: 400ms;');
		expect(css).toContain('--motion-duration-contrast-group: 480ms;');
		expect(css).toContain('--motion-duration-contrast-tag: 720ms;');
		const components = materials.slice(materials.indexOf('@layer components {'));
		const actions = components.match(/\.material-swatch-actions \{([^}]+)\}/)?.[1] ?? '';
		expect(actions).toContain('opacity: 0;');
		expect(actions).toContain('opacity 360ms var(--motion-ease-out)');
		expect(actions).toContain('transform 400ms var(--motion-ease-out)');
		expect(components).toMatch(
			/\.material-swatch-actions\[data-actions-state='open'\] \{[^}]*opacity: 1;[^}]*motion-actions-rise 400ms var\(--motion-ease-out\) backwards,?[^}]*motion-fade-in 360ms var\(--motion-ease-out\) backwards;/
		);
		expect(components).toMatch(
			/\.material-swatch-actions\[data-actions-state='out'\] \{[^}]*opacity: 0;[^}]*transition-delay: 0ms;/
		);
		expect(components).toMatch(
			/\.material-swatch-actions\[data-actions-state='out'\] \{[^}]*pointer-events: none;/
		);
		expect(components).toMatch(
			/\.material-swatch-actions\[data-actions-state='out'\] \.material-swatch-actions-grip \{[^}]*opacity: 0;[^}]*transform: translate\(-12px, -36px\);/
		);
		expect(components).toMatch(
			/\.material-swatch-actions\[data-actions-state='out'\] \.material-swatch-actions-contrast \{[^}]*opacity: 0;[^}]*transform: translate\(24px, 37px\);/
		);
		expect(components).toContain(".material-swatch-controls[data-controls-inactive='true']");
		expect(components).toContain('opacity 240ms var(--motion-ease-out)');
		expect(components).toMatch(/\.material-contrast-check \{[^}]*cursor: copy;/);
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
		expect(css).toContain('--motion-duration-controls: 300ms;');
		expect(css).toContain('--motion-ease-swift: cubic-bezier(0.514, -0.002, 0.251, 1);');
		const components = materials.slice(materials.indexOf('@layer components {'));
		for (const state of ['hidden', 'open', 'locked-rest']) {
			expect(components).toContain(`.material-swatch-controls[data-controls-state='${state}']`);
		}
		expect(components).not.toContain('collapsed');
		expect(components).toContain('.material-swatch-controls-group');
		expect(components).toContain('.material-swatch-lock-icon');
		expect(components).toContain("aria-pressed='true'");
		expect(materials).not.toMatch(/\[--material-/);
		const controls = components.match(/\.material-swatch-controls \{([^}]+)\}/)?.[1] ?? '';
		expect(controls).toContain('width var(--motion-duration-controls) var(--motion-ease-swift)');
		expect(controls).toContain('height var(--motion-duration-controls) var(--motion-ease-swift)');
		expect(controls).toContain(
			'border-radius var(--motion-duration-controls) var(--motion-ease-swift)'
		);
		expect(controls).not.toContain('backdrop-filter');
		const group = components.match(/\.material-swatch-controls-group \{([^}]+)\}/)?.[1] ?? '';
		expect(group).toContain('overflow: visible;');
		const lockedGroup =
			components.match(
				/\.material-swatch-controls\[data-controls-state='locked-rest'\] \.material-swatch-controls-group \{([^}]+)\}/
			)?.[1] ?? '';
		expect(lockedGroup).toContain('overflow: hidden;');
		const lockIcon = components.match(/\.material-swatch-lock-icon > \* \{([^}]+)\}/)?.[1] ?? '';
		expect(lockIcon).toContain('opacity var(--motion-duration-controls) var(--motion-ease-swift)');
		expect(lockIcon).toContain('scale var(--motion-duration-controls) var(--motion-ease-swift)');
	});

	it('anchors split controls in the top half and hides the original label while controls are open', () => {
		const components = materials.slice(materials.indexOf('@layer components {'));
		const controls = components.match(/\.material-swatch-controls \{([^}]+)\}/)?.[1] ?? '';
		expect(controls).toContain('top: calc(50% - 106px);');
		const lockedRest =
			components.match(
				/\.material-swatch-controls\[data-controls-state='locked-rest'\] \{([^}]+)\}/
			)?.[1] ?? '';
		expect(lockedRest).toContain('top: calc(100% - 246px);');

		const splitControls =
			components.match(/\[data-view='split'\] \.material-swatch-controls \{([^}]+)\}/)?.[1] ?? '';
		expect(splitControls).toContain('top: calc(25% - 108px);');
		expect(splitControls).not.toContain('transition');

		const splitLocked =
			components.match(
				/\[data-view='split'\] \.material-swatch-controls\[data-controls-state='locked-rest'\] \{([^}]+)\}/
			)?.[1] ?? '';
		expect(splitLocked).toContain('top: calc(50% - 112px);');
		expect(splitLocked).not.toContain('transition');

		const splitReveal =
			components.match(/\[data-view='split'\] \[data-split-part='original'\] \{([^}]+)\}/)?.[1] ??
			'';
		expect(splitReveal).toContain('opacity: 1;');
		expect(splitReveal).toContain(
			'transition: opacity var(--motion-duration-controls) var(--motion-ease-out);'
		);
		expect(splitReveal).not.toContain('visibility');
		expect(splitReveal).not.toContain('backdrop-filter');

		const splitHide =
			components.match(
				/\[data-view='split'\]\[data-split-controls-open='true'\] \[data-split-part='original'\],\s*\[data-view='split'\]\[data-picker-open='true'\] \[data-split-part='original'\] \{([^}]+)\}/
			)?.[1] ?? '';
		expect(splitHide).toContain('visibility: hidden;');
		expect(splitHide).toContain('opacity: 0;');
		expect(splitHide).toContain('transition: none;');
		expect(splitHide).not.toMatch(/transition:\s*visibility/);
		expect(splitHide).not.toContain('backdrop-filter');

		const splitPickerFrame =
			components.match(
				/\[data-view='split'\]\[data-picker-open='true'\] \[data-picker-frame\] \{([^}]+)\}/
			)?.[1] ?? '';
		expect(splitPickerFrame).toContain('position: absolute;');
		expect(splitPickerFrame).toContain('top: 0;');
		expect(splitPickerFrame).toContain('left: 0;');
		expect(splitPickerFrame).toContain('right: 0;');
		expect(splitPickerFrame).toContain('height: calc(50% - 4px);');
		expect(splitPickerFrame).toContain('padding-block: 40px;');
		expect(splitPickerFrame).not.toContain('transition');

		expect(components.indexOf("[data-view='split'] .material-swatch-controls")).toBeGreaterThan(
			components.indexOf(".material-swatch-controls[data-controls-state='locked-rest']")
		);
		const swatchButton = components.match(/\.material-swatch-button \{([^}]+)\}/)?.[1] ?? '';
		expect(swatchButton).toContain('--material-ink-disabled: var(--scheme-ink-disabled);');
		expect(materials).not.toMatch(/\[--material-/);
	});

	it('uses fixed light ink on the compact trigger and glass recipes for picker controls', () => {
		const trigger = materials.match(/\.material-dropdown-small-trigger \{([^}]+)\}/)?.[1];
		expect(trigger).toContain('height: 23px;');
		expect(trigger).toContain('padding: 2px 8px 2px 12px;');
		expect(trigger).toContain('gap: 4px;');
		expect(trigger).toContain('border-radius: var(--radius-control);');
		expect(trigger).toContain('--material-ink: var(--ink-light);');
		expect(trigger).toContain('--material-fill: var(--glass-bg-light);');
		expect(trigger).toContain('--material-shine: var(--shine-light);');
		expect(trigger).toContain('--material-stroke-width: 0.5px;');
		expect(trigger).toContain('--material-blur: 0px;');
		expect(trigger).toContain('--material-backdrop: none;');
		expect(trigger).toContain('--material-disabled-opacity: 0.4;');
		expect(css).toContain('--radius-dropdown-small: 16px;');
		expect(materials).toMatch(
			/\.material-option-list\[data-size='sm'\] \{[^}]*border-radius: var\(--radius-dropdown-small\)/
		);
		expect(materials).toMatch(
			/\.material-icon-button\[data-size='xs'\] \{[^}]*width: 24px;[^}]*height: 24px;/
		);
		const iconButton =
			kitComponents.find((entry) => entry.name === 'IconButton.svelte')?.source ?? '';
		expect(iconButton).toContain('{ md: 24, sm: 18, xs: 12 }');
	});

	it('uses 8px tooltip blur and never blurs nested controls on materials', () => {
		const tooltip = materials.match(/\.material-tooltip \{([^}]+)\}/)?.[1] ?? '';
		expect(tooltip).toContain('--material-blur: var(--material-blur-tooltip);');
		for (const selector of [
			/\.material-dropdown-small-trigger \{([^}]+)\}/,
			/\.material-option-row \{([^}]+)\}/,
			/\.material-swatch-button \{([^}]+)\}/
		]) {
			const block = materials.match(selector)?.[1] ?? '';
			expect(block).toContain('--material-blur: 0px;');
			expect(block).toContain('--material-backdrop: none;');
			const hoverBlur = block.match(/--material-blur-hover:\s*([^;]+);/)?.[1];
			expect(hoverBlur ?? '0px').toBe('0px');
		}
		const transparentIcon =
			materials.match(/\.material-icon-button\[data-variant='transparent'\] \{([^}]+)\}/)?.[1] ??
			'';
		expect(transparentIcon).not.toContain('--material-blur');
		expect(transparentIcon).toContain('--material-backdrop: none;');
		expect(materials.match(/\.material-button \{([^}]+)\}/)?.[1]).toContain(
			'--material-backdrop: none;'
		);
		expect(materials).not.toContain('--material-blur-hover: var(--material-blur-strong)');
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
		expect(materials).toMatch(
			/\.material-option-list-fade \{[^}]*border-radius: inherit;[^}]*pointer-events: none;/
		);
	});

	it('uses channel-specific gradient stops for picker tracks', () => {
		const picker = `.material-slider-track[data-variant='picker']`;
		expect(materials.split(picker)[1]?.split('}')[0]).toContain(
			'linear-gradient(90deg, var(--slider-stops))'
		);
		expect(materials).not.toContain('--slider-hue');
	});

	it('uses shared dark slider thumb tokens and the Figma Medium md slider contract', () => {
		expect(css).toContain('--slider-thumb-fill: var(--glass-dark-bg-dark);');
		expect(css).toContain('--slider-thumb-fill-hover: #00000080;');
		expect(css).toContain('--slider-thumb-shine: var(--shine-dark);');
		expect(css).toContain('--slider-thumb-stroke-base: #0000001a;');
		expect(css).not.toContain('--scheme-thumb-fill');
		const components = materials.slice(materials.indexOf('@layer components {'));
		const thumb = components.match(/\.material-slider-thumb \{([^}]+)\}/)?.[1] ?? '';
		expect(thumb).toContain('--material-fill: var(--slider-thumb-fill);');
		expect(thumb).toContain('--material-shine: var(--slider-thumb-shine);');
		expect(thumb).toContain('--material-stroke-base: var(--slider-thumb-stroke-base);');
		expect(thumb).toContain('--material-fill-hover: var(--slider-thumb-fill-hover);');
		expect(thumb).toContain('--material-blur: var(--material-blur-thumb);');
		expect(thumb).toContain('--material-shadow-hover: var(--elevation-strong);');
		const slider = kitComponents.find((entry) => entry.name === 'Slider.svelte')?.source ?? '';
		expect(slider).toContain('font-display text-[11px] leading-3 font-normal');
		expect(slider).toContain('flex h-3 items-center justify-between');
		expect(slider).toContain('relative flex h-[18px] w-full touch-none items-center select-none');
		expect(slider).toContain('top-1 h-2.5 rounded-[16px] shadow-track');
		expect(slider).toContain('material-slider-thumb block size-4 rounded-full');
		expect(slider).not.toContain('h-5');
		expect(slider).not.toContain('text-[13px]');
		expect(slider).not.toContain('leading-[18px]');
		expect(slider).not.toContain('top-[5px]');
	});

	it('animates slider thumb states and action button press feedback inside the components layer', () => {
		const components = materials.slice(materials.indexOf('@layer components {'));
		const thumb = components.match(/\.material-slider-thumb \{([^}]+)\}/)?.[1] ?? '';
		expect(thumb).toContain('scale: 1;');
		expect(thumb).toContain('scale var(--motion-duration-fast) var(--motion-ease-out)');
		expect(components).toContain(
			'.material-slider-thumb:not([data-disabled]):not([data-active]):hover'
		);
		expect(components).toMatch(
			/\.material-slider-thumb:not\(\[data-disabled\]\):not\(\[data-active\]\):hover \{\s*scale: 1\.08;\s*\}/
		);
		expect(components).toMatch(/\.material-slider-thumb\[data-active\] \{\s*scale: 0\.94;\s*\}/);

		for (const recipe of ['material-button', 'material-icon-button']) {
			const block = components.match(new RegExp(`\\.${recipe} \\{([^}]+)\\}`))?.[1] ?? '';
			expect(block, recipe).toContain('scale: 1;');
			expect(block, recipe).toContain('scale var(--motion-duration-fast) var(--motion-ease-out)');
			expect(components, recipe).toMatch(
				new RegExp(
					`\\.${recipe}:not\\(:disabled\\):not\\(\\[aria-disabled='true'\\]\\):active \\{\\s*scale: 0\\.94;\\s*\\}`
				)
			);
		}
	});

	it('uses the dedicated picker slider geometry and typography without the old sm variant', () => {
		const slider = kitComponents.find((entry) => entry.name === 'Slider.svelte')?.source ?? '';
		expect(slider).toContain("size?: 'md' | 'picker';");
		expect(slider).toContain('data-[size=picker]:h-[34px]');
		expect(slider).toContain('data-[size=picker]:w-[176px]');
		expect(slider).toContain('group-data-[size=picker]/slider:h-4');
		expect(slider).toContain('group-data-[size=picker]/slider:font-display');
		expect(slider).toContain('group-data-[size=picker]/slider:text-[11px]');
		expect(slider).toContain('group-data-[size=picker]/slider:leading-3');
		expect(slider).toContain('group-data-[size=picker]/slider:top-1');
		expect(slider).not.toContain('size=sm');
		expect(slider).not.toContain('data-[size=sm]');
	});

	it('defines pure black picker card paints, overlay-blend rim and recipes inside the components layer', () => {
		expect(css).toContain('--picker-card-fill: #000000;');
		expect(css).toContain('--picker-card-stroke: #ffffff1a;');
		expect(css).not.toContain('--picker-card-overlay');
		expect(css).toContain('--color-ink-disabled-light: var(--ink-disabled-light);');
		expect(css).toContain('--radius-picker: 12px;');
		expect(css).toContain('--picker-scrollbar-thumb: #ffffff59;');
		const components = materials.slice(materials.indexOf('@layer components {'));
		for (const recipe of [
			'.material-picker-card',
			'.material-picker-pad',
			'.material-picker-handle',
			'.material-picker-sliders'
		]) {
			expect(components).toContain(recipe);
		}
		const card = components.match(/\.material-picker-card \{([^}]+)\}/)?.[1] ?? '';
		expect(card).toContain('width: 200px;');
		expect(card).toContain('border-radius: var(--radius-picker);');
		expect(card).toContain('--material-fill: var(--picker-card-fill);');
		expect(card).toContain('--material-shine: var(--shine-light);');
		expect(card).not.toContain('overflow');
		expect(card).not.toContain('background-image');
		expect(components).toMatch(
			/\.material-picker-card::before,\s*\.material-picker-card::after \{[^}]*z-index: 2;[^}]*mix-blend-mode: overlay;/
		);
		const pad = components.match(/\.material-picker-pad \{([^}]+)\}/)?.[1] ?? '';
		expect(pad).toContain('overflow: hidden;');
		expect(pad).toContain('border-radius: var(--radius-picker) var(--radius-picker) 0 0;');
		const handle = components.match(/\.material-picker-handle \{([^}]+)\}/)?.[1] ?? '';
		expect(handle).toContain('z-index: 10;');
		expect(components).toContain('scrollbar-color: var(--picker-scrollbar-thumb) transparent;');
		expect(components).not.toContain(".material-picker-card[data-variant='hex']");
		expect(components).not.toContain(".material-picker-card[data-variant='sliders']");
		for (const height of ['174px', '280px', '292px', '314px', '330px']) {
			expect(components, height).not.toContain(`height: ${height};`);
		}
		expect(components).not.toContain('data-controls-layout');
	});

	it('keeps the color-shade visibility recipe inside the components layer with a base-only dot', () => {
		const components = materials.slice(materials.indexOf('@layer components {'));
		const beforeLayer = materials.slice(0, materials.indexOf('@layer components {'));
		expect(beforeLayer).not.toContain('.material-color-shade');
		expect(components).toContain('.material-color-shade {');
		expect(components).toContain(
			".material-color-shade[data-selected='true'] .material-color-shade-dot"
		);
		expect(components).toContain(
			".material-color-shade[data-selected='true'] .material-color-shade-label"
		);
		expect(components).toContain('.material-color-shade-label');
		expect(components).toContain('.material-color-shade-delta');
		const recipe = components.slice(
			components.indexOf('.material-color-shade {'),
			components.indexOf('.material-picker-card {')
		);
		expect(recipe).toContain('outline: 2px solid var(--scheme-ink);');
		expect(recipe).not.toMatch(/#[0-9a-f]{3,8}/i);
		expect(recipe).not.toContain('transition');
		expect(recipe).not.toContain('animation');
		const dotBlocks = Array.from(
			recipe.matchAll(/([^{}]+\.material-color-shade-dot[^{}]*)\{([^{}]*)\}/g)
		);
		expect(dotBlocks.length).toBeGreaterThanOrEqual(2);
		for (const [, selector, body] of dotBlocks) {
			expect(selector).not.toMatch(/:hover|:focus-visible/);
			if (body.includes('visibility: visible') || body.includes('opacity: 1')) {
				expect(selector).toContain("data-selected='true'");
			}
		}
	});

	it('keeps dialog close-free with a centered title and no divider line', () => {
		const dialog = kitComponents.find((entry) => entry.name === 'Dialog.svelte')?.source ?? '';
		expect(dialog).not.toContain('XIcon');
		expect(dialog).not.toContain('Dialog.Close');
		expect(dialog).toContain('confirmTone');
		expect(dialog).toMatch(/BitsDialog\.Title[\s\S]*?text-center/);
		expect(dialog).not.toMatch(/border-b|divide-y|Divider/);
	});
});
