import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	ADD_COLOR_SEQUENCE_MAX_MS,
	ADD_COLOR_SEQUENCE_MIN_MS,
	cubicBezierEasing,
	DROPDOWN_ROW_DELAYS,
	dropdownRowCloseDelay,
	dropdownRowDelay,
	effectiveDelay,
	effectiveDuration,
	forcedReducedMotion,
	isReducedMotionAttribute,
	MOTION_DELAY,
	MOTION_DURATION,
	MOTION_EASE,
	MOTION_SEQUENCE_CAP_MS,
	PICKER_FRAME_EXIT_MS,
	PICKER_SLIDER_DELAYS,
	pickerFrameExitMs,
	prefersReducedMotion,
	REDUCED_MOTION_QUERY,
	reducedMotionActive,
	resolveReducedMotion,
	ROLLING_HEX_SCRAMBLE,
	ROLLING_NUMBER_MOTION,
	sequenceSpanMs,
	sequenceWithinCap,
	SPRING_BOUNCE,
	SPRING_PRESETS,
	springOptions,
	type MotionSequencePart
} from '#lib/ui/motion';

const css = readFileSync(new URL('../src/lib/styles/motion.css', import.meta.url), 'utf8');
const tokensCss = readFileSync(new URL('../src/lib/styles/tokens.css', import.meta.url), 'utf8');
const materialsCss = readFileSync(
	new URL('../src/lib/styles/materials.css', import.meta.url),
	'utf8'
);
const compactCss = css.replace(/\s+/g, ' ');
const compactMaterials = materialsCss.replace(/\s+/g, ' ');

function kebabCase(key: string): string {
	return key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}

function ruleBodies(source: string, selectorPattern: RegExp): string[] {
	const bodies: string[] = [];
	const pattern = new RegExp(
		selectorPattern.source,
		selectorPattern.flags.includes('g') ? selectorPattern.flags : `${selectorPattern.flags}g`
	);
	for (const match of source.matchAll(pattern)) {
		const start = source.indexOf('{', (match.index ?? 0) + match[0].length);
		if (start === -1) continue;
		let depth = 0;
		for (let index = start; index < source.length; index += 1) {
			if (source[index] === '{') depth += 1;
			else if (source[index] === '}') {
				depth -= 1;
				if (depth === 0) {
					bodies.push(source.slice(start, index + 1));
					break;
				}
			}
		}
	}
	return bodies;
}

const RAW_TIME = /(?<![\w-])\d*\.?\d+(?:ms|s)\b/;
const RAW_EASE =
	/(?<![\w-])(?:linear|ease|ease-in|ease-out|ease-in-out|step-start|step-end)(?![\w-])/;

function motionTokenViolations(blocks: string[]): string[] {
	const violations: string[] = [];
	for (const block of blocks) {
		const declarations = [
			...block.matchAll(
				/(?:^|[;{]\s*)(transition(?:-duration|-delay|-timing-function)?|animation(?:-duration|-delay|-timing-function)?)\s*:\s*([^;]+);/g
			)
		];
		for (const [, property, value] of declarations) {
			const trimmed = value.trim();
			if (RAW_TIME.test(trimmed)) violations.push(`${property} raw time: ${trimmed}`);
			if (trimmed.includes('cubic-bezier(') || RAW_EASE.test(trimmed)) {
				violations.push(`${property} raw ease: ${trimmed}`);
			}
			if (!trimmed.includes('var(--motion-')) {
				violations.push(`${property} missing motion token: ${trimmed}`);
			}
		}
	}
	return violations;
}

function reducedMotionParts(
	parts: readonly MotionSequencePart[],
	reducedMotion: boolean
): MotionSequencePart[] {
	return parts.map((part) => ({
		duration: effectiveDuration(part.duration, reducedMotion),
		delay: effectiveDelay(part.delay ?? 0, reducedMotion)
	}));
}

const contrastSchedule: MotionSequencePart[] = [
	{ duration: MOTION_DURATION.contrast },
	{ duration: MOTION_DURATION.contrastGroup, delay: MOTION_DELAY.contrastPreviewUi },
	{ duration: MOTION_DURATION.contrastPreviewFade, delay: MOTION_DELAY.contrastPreviewUi },
	{ duration: MOTION_DURATION.contrastTagFade, delay: MOTION_DELAY.contrastTag },
	{ duration: MOTION_DURATION.contrastTagRise, delay: MOTION_DELAY.contrastTag },
	{ duration: MOTION_DURATION.contrastTagScale, delay: MOTION_DELAY.contrastTag },
	{ duration: MOTION_DURATION.contrastTag, delay: MOTION_DELAY.contrastTag },
	{ duration: MOTION_DURATION.contrast, delay: MOTION_DELAY.contrastStats },
	{ duration: MOTION_DURATION.contrast, delay: MOTION_DELAY.contrastStat1 },
	{ duration: MOTION_DURATION.contrast, delay: MOTION_DELAY.contrastStat2 },
	{ duration: MOTION_DURATION.contrast, delay: MOTION_DELAY.contrastStat3 },
	{ duration: MOTION_DURATION.contrast, delay: MOTION_DELAY.contrastStat4 }
];

const pickerOpenSchedule: MotionSequencePart[] = [
	{ duration: MOTION_DURATION.pickerFrame },
	{ duration: MOTION_DURATION.pickerControlsOut },
	{ duration: MOTION_DURATION.pickerFrameFade, delay: MOTION_DELAY.pickerCardIn },
	{ duration: MOTION_DURATION.pickerHandleSlide },
	{ duration: MOTION_DURATION.pickerHandleScale },
	{ duration: MOTION_DURATION.pickerHandleFade },
	{ duration: MOTION_DURATION.pickerControlSlide, delay: MOTION_DELAY.pickerControl },
	{ duration: MOTION_DURATION.pickerControlScale, delay: MOTION_DELAY.pickerControl },
	{ duration: MOTION_DURATION.pickerControlFade, delay: MOTION_DELAY.pickerControl },
	{ duration: MOTION_DURATION.pickerCloseMorph },
	{ duration: MOTION_DURATION.pickerCloseSurface },
	{ duration: MOTION_DURATION.pickerControls },
	{ duration: MOTION_DURATION.controls, delay: MOTION_DELAY.pickerControlExit3 }
];

const pickerCloseSchedule: MotionSequencePart[] = [
	{ duration: MOTION_DURATION.pickerFrame },
	{ duration: MOTION_DURATION.pickerCardOut },
	{ duration: MOTION_DURATION.pickerHandleSlide },
	{ duration: MOTION_DURATION.pickerHandleScale },
	{ duration: MOTION_DURATION.pickerHandleFade },
	{ duration: MOTION_DURATION.pickerControlSlide },
	{ duration: MOTION_DURATION.pickerControlScale },
	{ duration: MOTION_DURATION.pickerControlFade },
	{ duration: MOTION_DURATION.pickerCloseMorph },
	{
		duration: MOTION_DURATION.pickerControlsReturn,
		delay: MOTION_DELAY.pickerControlsReturn
	},
	{
		duration: MOTION_DURATION.pickerControlReturn,
		delay: MOTION_DELAY.pickerControlReturn + MOTION_DELAY.pickerControlExit3
	}
];

const lastSliderDelay = PICKER_SLIDER_DELAYS[PICKER_SLIDER_DELAYS.length - 1];

const formatChangeSchedule: MotionSequencePart[] = [
	{ duration: MOTION_DURATION.pickerFormat },
	{
		duration: MOTION_DURATION.pickerSliderExit + MOTION_DURATION.pickerSliderSlide,
		delay: lastSliderDelay
	},
	{
		duration: MOTION_DURATION.pickerSliderExit + MOTION_DURATION.pickerSliderScale,
		delay: lastSliderDelay
	},
	{
		duration: MOTION_DURATION.pickerSliderExit + MOTION_DURATION.pickerSliderFade,
		delay: lastSliderDelay
	}
];

const addEnterSchedule: MotionSequencePart[] = [
	{ duration: MOTION_DURATION.addBubble },
	{ duration: MOTION_DURATION.fast },
	{ duration: MOTION_DURATION.addVector },
	{ duration: MOTION_DURATION.addPlus },
	{ duration: MOTION_DURATION.addRotate, delay: MOTION_DELAY.addRotate }
];

const addExitSchedule: MotionSequencePart[] = [
	{ duration: MOTION_DURATION.addBubble },
	{ duration: MOTION_DURATION.addVector },
	{ duration: MOTION_DURATION.addPlus },
	{ duration: MOTION_DURATION.addFadeOut }
];

describe('overlay and dropdown motion', () => {
	it('staggers dropdown rows using the animation timeline delays', () => {
		expect(DROPDOWN_ROW_DELAYS).toEqual([0, 30, 60, 90, 120, 150, 180, 220]);
		expect(dropdownRowDelay(0, 8)).toBe(0);
		expect(dropdownRowDelay(7, 8)).toBe(220);
		expect(dropdownRowDelay(2, 4)).toBe(60);
	});

	it('clamps out-of-range dropdown row indices', () => {
		expect(dropdownRowDelay(-1, 8)).toBe(0);
		expect(dropdownRowDelay(99, 8)).toBe(220);
		expect(dropdownRowDelay(-1, 4)).toBe(0);
		expect(dropdownRowDelay(0, 0)).toBe(0);
	});

	it('reverses the row stagger when the dropdown closes', () => {
		expect(dropdownRowCloseDelay(7, 8)).toBe(0);
		expect(dropdownRowCloseDelay(0, 8)).toBe(220);
		expect(dropdownRowCloseDelay(1, 4)).toBe(60);
		expect(dropdownRowCloseDelay(-1, 4)).toBe(90);
	});

	it('defines the dialog and dropdown animations and reduced-motion guard', () => {
		for (const keyframe of [
			'motion-dialog-panel-in-position',
			'motion-dialog-panel-in-scale',
			'motion-dialog-panel-out-scale',
			'motion-dialog-body-in-position',
			'motion-dialog-action-in-position',
			'motion-dialog-action-out-position',
			'motion-option-list-in-height',
			'motion-option-list-out-height',
			'motion-option-row-in-position',
			'motion-option-row-out-position'
		]) {
			expect(css).toContain(`@keyframes ${keyframe}`);
		}
		expect(css).toContain('@utility motion-dialog-panel');
		expect(css).toContain('@utility motion-option-list');
		expect(css).toContain('@utility motion-option-row');
		expect(css).toContain("&[data-state='closed']");
		expect(css).toContain("&[data-open='false']");
		expect(css).toContain('animation: none !important;');
		expect(css).toContain('transition: none !important;');
		expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
		expect(css).toContain("[data-reduce-motion='true']");
	});

	it('defines retimed Contrast Check entrance, tag, focus swipe and Color Code fade motion', () => {
		for (const keyframe of [
			'motion-actions-rise',
			'motion-slide-in-top',
			'motion-rise-in',
			'motion-tag-rise',
			'motion-tag-scale',
			'motion-tag-rotate',
			'motion-focus-swipe',
			'motion-contrast-code-fade'
		]) {
			expect(css).toContain(`@keyframes ${keyframe}`);
		}
		for (const utility of [
			'motion-contrast-view',
			'motion-contrast-preview',
			'motion-contrast-tag',
			'motion-contrast-stats',
			'motion-contrast-stat',
			'motion-contrast-color-code',
			'motion-contrast-arrow-in',
			'motion-swatch-surface'
		]) {
			expect(css).toContain(`@utility ${utility}`);
		}
		expect(compactCss).toContain(
			'@utility motion-contrast-view { animation: motion-fade-in var(--motion-duration-contrast) var(--motion-ease-out) backwards; }'
		);
		expect(compactCss).toContain(
			'@utility motion-contrast-preview { animation: motion-slide-in-top var(--motion-duration-contrast-group) var(--motion-ease-content) backwards, motion-fade-in var(--motion-duration-contrast-preview-fade) var(--motion-ease-fade) backwards;'
		);
		expect(compactCss).toContain(
			"&[data-preview='body'] { animation-delay: var(--motion-delay-contrast-preview-body), var(--motion-delay-contrast-preview-body); }"
		);
		expect(compactCss).toContain(
			"&[data-preview='ui'] { animation-delay: var(--motion-delay-contrast-preview-ui), var(--motion-delay-contrast-preview-ui); }"
		);
		expect(compactCss).toContain(
			'motion-fade-in var(--motion-duration-contrast-tag-fade) var(--motion-ease-fade) var(--motion-delay-contrast-tag) backwards'
		);
		expect(compactCss).toContain(
			'motion-tag-rise var(--motion-duration-contrast-tag-rise) var(--motion-ease-content) var(--motion-delay-contrast-tag) backwards'
		);
		expect(compactCss).toContain(
			'motion-tag-scale var(--motion-duration-contrast-tag-scale) var(--motion-ease-content) var(--motion-delay-contrast-tag) backwards'
		);
		expect(compactCss).toContain(
			'motion-tag-rotate var(--motion-duration-contrast-tag) var(--motion-ease-content) var(--motion-delay-contrast-tag) backwards'
		);
		expect(compactCss).toContain(
			'@utility motion-contrast-stats { animation: motion-fade-in var(--motion-duration-contrast) var(--motion-ease-out) var(--motion-delay-contrast-stats) backwards; }'
		);
		expect(compactCss).toContain(
			'@utility motion-contrast-stat { animation: motion-focus-swipe var(--motion-duration-contrast) var(--motion-ease-out) var(--motion-delay-contrast-stat1) backwards;'
		);
		expect(compactCss).toContain('animation-delay: var(--motion-delay-contrast-stat2);');
		expect(compactCss).toContain('animation-delay: var(--motion-delay-contrast-stat3);');
		expect(compactCss).toContain('animation-delay: var(--motion-delay-contrast-stat4);');
		expect(compactCss).toContain(
			'motion-contrast-code-fade var(--motion-duration-contrast) var(--motion-ease-out) backwards'
		);
		expect(compactCss).toContain(
			'motion-rise-in var(--motion-duration-contrast) var(--motion-ease-out) backwards'
		);
		expect(css).toContain('transition: opacity 400ms var(--motion-ease-out);');
		expect(css).toContain('clip-path: inset(0 100% 0 0)');
	});

	it('keeps retimed Contrast Check utilities token-only with no raw time literals', () => {
		const retimed = ruleBodies(
			css,
			/@utility motion-contrast-(?:view|preview|tag|stats|stat|color-code|arrow-in)\b/
		);
		expect(retimed).toHaveLength(7);
		expect(motionTokenViolations(retimed)).toEqual([]);
		for (const body of retimed) {
			expect(body).not.toMatch(RAW_TIME);
			expect(body).not.toMatch(RAW_EASE);
			expect(body).not.toContain('cubic-bezier(');
		}
	});

	it('defines snappy, token-based split fill and label motion without new keyframes', () => {
		expect(css).toMatch(
			/@utility motion-split-fill \{\s*transition: fill var\(--motion-duration-controls\) var\(--motion-ease-out\);\s*\}/
		);
		expect(css).toMatch(
			/@utility motion-split-label \{\s*animation: motion-fade-in var\(--motion-duration-fast\) var\(--motion-ease-out\) backwards;\s*\}/
		);
		expect(css).not.toContain('@keyframes motion-split');
		expect(css).not.toContain('motion-split-fill 4');
	});

	it('defines token-based Tweak preview entry motion capped at the controls duration', () => {
		expect(css).toMatch(
			/@keyframes motion-tweak-preview-in \{\s*from \{\s*opacity: 0;\s*\}\s*to \{\s*opacity: 1;\s*\}\s*\}/
		);
		expect(css).toMatch(
			/@utility motion-tweak-preview \{\s*animation: motion-tweak-preview-in var\(--motion-duration-controls\) var\(--motion-ease-out\)\s+backwards;\s*\}/
		);
		expect(css).not.toContain('motion-tweak-preview-in 4');
	});

	it('keeps Add Color and Color Picker recipes token-only with semantic state hooks', () => {
		const newRecipes = ruleBodies(
			materialsCss,
			/\.material-(?:add-bubble|picker-frame|picker-enter|picker-handle|picker-sliders|picker-slider|picker-card|picker-close|picker-close-wrap)\b|\.material-swatch-controls\[data-controls-picker-state|\.material-icon-button\.material-picker-close/
		);
		expect(newRecipes.length).toBeGreaterThan(10);
		expect(motionTokenViolations(newRecipes)).toEqual([]);
		for (const body of newRecipes) {
			expect(body).not.toMatch(RAW_TIME);
			expect(body).not.toMatch(RAW_EASE);
			expect(body).not.toContain('cubic-bezier(');
		}
		expect(
			motionTokenViolations(['.x { transition: opacity 200ms var(--motion-ease-out); }'])
		).not.toEqual([]);
		expect(
			motionTokenViolations(['.x { transition: opacity var(--motion-duration-fast) ease; }'])
		).not.toEqual([]);
		expect(compactMaterials).toContain('.material-add-bubble');
		expect(compactMaterials).toContain('.material-picker-frame');
		expect(compactMaterials).toContain('.material-picker-enter');
		expect(compactMaterials).not.toContain('@starting-style');
		expect(compactMaterials).toContain("data-picker-sliders-state='arming'");
		expect(compactMaterials).toContain("data-picker-sliders-state='open'");
		expect(compactMaterials).toContain("data-picker-slider-phase='entering'");
		expect(compactMaterials).toContain("data-picker-slider-phase='exiting'");
		expect(compactMaterials).toContain("data-controls-picker-state='out'");
		expect(compactMaterials).toContain("data-picker-x-morph='opening'");
		expect(compactMaterials).toContain('var(--motion-ease-picker-controls-collapse)');
		expect(compactMaterials).toContain('var(--motion-duration-picker-slider-exit)');
		expect(compactMaterials).toContain('var(--motion-duration-picker-close-morph)');
		expect(compactMaterials).toContain('var(--motion-ease-add-bubble-in)');
		expect(compactMaterials).toContain('var(--motion-ease-add-bubble-out)');
		expect(compactMaterials).toContain('.material-add-bubble-shape');
		expect(compactMaterials).toContain('.material-add-bubble-path');
		expect(compactMaterials).not.toContain('.material-add-bubble-vector');
		expect(compactMaterials).not.toContain('.material-add-bubble-disc');
		expect(compactMaterials).toContain('var(--motion-ease-picker-control-rise)');
		expect(compactMaterials).toContain('var(--motion-ease-format-morph)');
		expect(compactMaterials).toContain('var(--motion-delay-picker-control)');
		expect(compactMaterials).toContain('var(--motion-delay-add-rotate)');
		expect(compactMaterials).toContain('var(--motion-delay-picker-slider2)');
		expect(compactMaterials).toContain('var(--motion-delay-picker-slider3)');
		expect(compactMaterials).toContain('var(--motion-delay-picker-slider4)');
		expect(css).not.toContain('.material-add-bubble');
		expect(css).not.toContain('.material-picker-');
	});
});

describe('shared motion presets, bounds and helpers', () => {
	it('aligns canonical presets one-to-one with CSS motion tokens', () => {
		const cssDurations = new Map(
			Array.from(tokensCss.matchAll(/--motion-duration-([a-z0-9-]+):\s*(\d+)ms;/g)).map((match) => [
				match[1],
				Number(match[2])
			])
		);
		const cssEases = new Map(
			Array.from(tokensCss.matchAll(/--motion-ease-([a-z0-9-]+):\s*([^;]+);/g)).map((match) => [
				match[1],
				match[2].trim()
			])
		);
		const cssDelays = new Map(
			Array.from(tokensCss.matchAll(/--motion-delay-([a-z0-9-]+):\s*(\d+)ms;/g)).map((match) => [
				match[1],
				Number(match[2])
			])
		);
		const tsDurations = new Map(
			Object.entries(MOTION_DURATION).map(([key, value]) => [kebabCase(key), value])
		);
		const tsEases = new Map(
			Object.entries(MOTION_EASE).map(([key, value]) => [kebabCase(key), value])
		);
		const tsDelays = new Map(
			Object.entries(MOTION_DELAY).map(([key, value]) => [kebabCase(key), value])
		);

		expect(cssDurations).toEqual(tsDurations);
		expect(cssEases).toEqual(tsEases);
		expect(cssDelays).toEqual(tsDelays);
		expect(PICKER_SLIDER_DELAYS).toEqual([0, 40, 80, 120]);
		expect(MOTION_SEQUENCE_CAP_MS).toBe(450);
		expect(ADD_COLOR_SEQUENCE_MIN_MS).toBe(180);
		expect(ADD_COLOR_SEQUENCE_MAX_MS).toBe(250);
	});

	it('settles every 6.2 sequence within the 450ms cap', () => {
		expect(sequenceSpanMs(contrastSchedule)).toBe(430);
		expect(sequenceSpanMs(contrastSchedule)).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
		expect(
			sequenceSpanMs([
				{ duration: MOTION_DURATION.contrastGroup, delay: MOTION_DELAY.contrastPreviewUi },
				{ duration: MOTION_DURATION.contrastPreviewFade, delay: MOTION_DELAY.contrastPreviewUi }
			])
		).toBe(430);
		expect(sequenceSpanMs(contrastSchedule.slice(3, 7))).toBe(370);
		expect(
			sequenceSpanMs([{ duration: MOTION_DURATION.contrast, delay: MOTION_DELAY.contrastStat4 }])
		).toBe(380);
		expect(sequenceSpanMs(pickerOpenSchedule)).toBe(450);
		expect(sequenceSpanMs(pickerCloseSchedule)).toBe(450);
		expect(PICKER_FRAME_EXIT_MS).toBe(450);
		expect(pickerFrameExitMs(false)).toBe(450);
		expect(pickerFrameExitMs(true)).toBe(0);
		expect(sequenceSpanMs(formatChangeSchedule)).toBe(420);
		for (const schedule of [
			contrastSchedule,
			pickerOpenSchedule,
			pickerCloseSchedule,
			formatChangeSchedule
		]) {
			expect(sequenceWithinCap(schedule)).toBe(true);
		}
	});

	it('exposes tuned rolling-number timing inside the shared sequence cap', () => {
		expect(ROLLING_HEX_SCRAMBLE).toBe('0123456789ABCDEF');
		expect(Object.keys(ROLLING_NUMBER_MOTION).sort()).toEqual([
			'bounce',
			'duration',
			'speed',
			'stagger'
		]);
		expect(ROLLING_NUMBER_MOTION.duration).toBeGreaterThanOrEqual(0.05);
		expect(ROLLING_NUMBER_MOTION.duration * 1000).toBeLessThan(MOTION_SEQUENCE_CAP_MS);
		expect(ROLLING_NUMBER_MOTION.bounce).toBeGreaterThanOrEqual(0);
		expect(ROLLING_NUMBER_MOTION.bounce).toBeLessThanOrEqual(0.9);
		expect(ROLLING_NUMBER_MOTION.stagger).toBeGreaterThanOrEqual(0);
		expect(ROLLING_NUMBER_MOTION.speed).toBeGreaterThanOrEqual(0.05);
	});

	it('turns CSS cubic-bezier tokens into deterministic easing functions', () => {
		const addBubbleIn = cubicBezierEasing(MOTION_EASE.addBubbleIn);
		expect(addBubbleIn(0)).toBe(0);
		expect(addBubbleIn(1)).toBe(1);
		const midpoint = addBubbleIn(0.5);
		expect(midpoint).toBeGreaterThan(0.5);
		expect(midpoint).toBeLessThan(1);
		const linear = cubicBezierEasing('cubic-bezier(0, 0, 1, 1)');
		expect(linear(0.25)).toBeCloseTo(0.25, 2);
		expect(linear(0.75)).toBeCloseTo(0.75, 2);
		expect(() => cubicBezierEasing('ease')).toThrow();
	});

	it('keeps Add Color enter and exit inside the 180-250ms target window', () => {
		expect(sequenceSpanMs(addEnterSchedule)).toBe(210);
		expect(sequenceSpanMs(addExitSchedule)).toBe(180);
		for (const span of [sequenceSpanMs(addEnterSchedule), sequenceSpanMs(addExitSchedule)]) {
			expect(span).toBeGreaterThanOrEqual(ADD_COLOR_SEQUENCE_MIN_MS);
			expect(span).toBeLessThanOrEqual(ADD_COLOR_SEQUENCE_MAX_MS);
		}
	});

	it('rejects schedules that exceed the cap and counts delays', () => {
		expect(sequenceSpanMs([])).toBe(0);
		expect(sequenceSpanMs([{ duration: 200 }, { duration: 300, delay: 50 }])).toBe(350);
		expect(sequenceWithinCap([{ duration: 450 }])).toBe(true);
		expect(sequenceWithinCap([{ duration: 450, delay: 1 }])).toBe(false);
		expect(sequenceWithinCap([{ duration: 200, delay: 251 }])).toBe(false);
		expect(sequenceWithinCap([{ duration: 500 }])).toBe(false);
		expect(sequenceWithinCap([{ duration: 500 }], 500)).toBe(true);
	});

	it('collapses sequence spans to zero under reduced motion', () => {
		for (const schedule of [
			contrastSchedule,
			pickerOpenSchedule,
			pickerCloseSchedule,
			formatChangeSchedule,
			addEnterSchedule,
			addExitSchedule
		]) {
			expect(sequenceSpanMs(reducedMotionParts(schedule, true))).toBe(0);
			expect(sequenceSpanMs(reducedMotionParts(schedule, false))).toBe(sequenceSpanMs(schedule));
		}
	});

	it('keeps every raw easing in motion.css and materials.css on shared CSS tokens', () => {
		expect(css).not.toMatch(/cubic-bezier\(/);
		expect(materialsCss).not.toMatch(/cubic-bezier\(/);
		expect(css).toContain('var(--motion-ease-pop)');
		expect(css).toContain('var(--motion-ease-exit)');
		expect(materialsCss).toContain('var(--motion-duration-controls)');
	});

	it('exposes persistent spring presets and Figma spring bounce presets', () => {
		expect(springOptions()).toEqual(SPRING_PRESETS.notch);
		for (const [name, preset] of Object.entries(SPRING_PRESETS)) {
			expect(name.length).toBeGreaterThan(0);
			expect(preset.stiffness).toBeGreaterThan(0);
			expect(preset.damping).toBeGreaterThan(0);
			expect(preset.precision).toBeGreaterThan(0);
		}
		expect(SPRING_BOUNCE.soft).toBe(0.25);
		expect(SPRING_BOUNCE.pop).toBe(0.423);
	});

	it('collapses animation delays under reduced motion', () => {
		expect(effectiveDelay(120, false)).toBe(120);
		expect(effectiveDelay(120, true)).toBe(0);
		expect(effectiveDelay(0, false)).toBe(0);
	});

	it('resolves manual and OS reduced-motion signals through pure helpers', () => {
		expect(isReducedMotionAttribute('true')).toBe(true);
		expect(isReducedMotionAttribute('false')).toBe(false);
		expect(isReducedMotionAttribute(undefined)).toBe(false);
		expect(isReducedMotionAttribute(null)).toBe(false);
		expect(resolveReducedMotion(true, undefined)).toBe(true);
		expect(resolveReducedMotion(false, 'true')).toBe(true);
		expect(resolveReducedMotion(false, 'false')).toBe(false);
		expect(resolveReducedMotion(false, undefined)).toBe(false);
	});

	it('reads the manual attribute and OS query through the shared helpers', () => {
		let osMatches = true;
		expect(prefersReducedMotion()).toBe(false);
		vi.stubGlobal('document', {
			documentElement: { dataset: { reduceMotion: 'false' } }
		});
		vi.stubGlobal('window', {
			matchMedia: (query: string) => ({
				matches: query === REDUCED_MOTION_QUERY && osMatches
			})
		});
		expect(REDUCED_MOTION_QUERY).toBe('(prefers-reduced-motion: reduce)');
		expect(prefersReducedMotion()).toBe(true);
		expect(reducedMotionActive(false)).toBe(false);
		expect(forcedReducedMotion()).toBe(false);

		document.documentElement.dataset.reduceMotion = 'true';
		expect(forcedReducedMotion()).toBe(true);
		expect(reducedMotionActive(false)).toBe(true);

		osMatches = false;
		expect(prefersReducedMotion()).toBe(true);
		delete document.documentElement.dataset.reduceMotion;
		expect(prefersReducedMotion()).toBe(false);
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});
});
