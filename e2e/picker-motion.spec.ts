import { expect, test } from './helpers/fixtures';
import type { Locator, Page } from '@playwright/test';
import { expectAttributeAbsent, readStored, seed } from './helpers/state';
import {
	parseTransitions,
	pauseAnimationsAt,
	resumeAnimations,
	settleAnimations,
	transitionsOf,
	transitionEndMs,
	transitionFor,
	zeroTransitionDurations,
	type RawTransitions
} from './helpers/motion';
import {
	MOTION_DELAY,
	MOTION_DURATION,
	MOTION_EASE,
	MOTION_SEQUENCE_CAP_MS,
	PICKER_SLIDER_DELAYS
} from '../src/lib/ui/motion';

const BASE_COLOURS = ['e7eb90', '632b30', '8fd0c0', 'c16a48', 'ceb700'];
const SLIDER_DELAYS = PICKER_SLIDER_DELAYS;

interface MorphEntry {
	morph: string | null;
	open: string | null;
	closing: string | null;
	frame: string | null;
	cx: number | null;
	cy: number | null;
	width: number | null;
	scale: string | null;
}

interface ControlsSnapshot {
	state: string;
	pill: RawTransitions;
	buttons: Record<string, RawTransitions>;
	inert: boolean;
	xHidden: string | null;
	remove: {
		inert: boolean;
		visibility: string;
		opacity: string;
		durations: string;
	} | null;
}

interface PickerRecord {
	entries: MorphEntry[];
	controlsOut: ControlsSnapshot | null;
	controlsIn: ControlsSnapshot | null;
}

interface SliderSample {
	state: string | null;
	channels: string;
}

async function seedPicker(page: Page, overrides: Record<string, unknown> = {}) {
	await seed(page, { colours: BASE_COLOURS, ...overrides });
	await page.goto('/');
	const colours = (overrides.colours as string[] | undefined) ?? BASE_COLOURS;
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(colours.length);
	await page.evaluate(() => document.fonts.ready);
}

async function openPicker(card: Locator): Promise<Locator> {
	await card.hover({ position: { x: 20, y: 220 } });
	await card.getByRole('button', { name: 'Edit' }).click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	await settleAnimations(card);
	return frame;
}

async function startPickerRecorder(card: Locator) {
	await card.evaluate((element) => {
		const raw = (node: Element) => {
			const style = getComputedStyle(node);
			return {
				properties: style.transitionProperty,
				durations: style.transitionDuration,
				delays: style.transitionDelay,
				timings: style.transitionTimingFunction
			};
		};
		const snapshotControls = (state: string) => {
			const controls = element.querySelector<HTMLElement>('.material-swatch-controls');
			if (!controls) return null;
			const buttons: Record<string, ReturnType<typeof raw>> = {};
			for (const role of ['edit', 'lock', 'shades']) {
				const button = controls.querySelector<HTMLElement>(`[data-controls-role="${role}"]`);
				if (button) buttons[role] = raw(button);
			}
			const remove = controls.querySelector<HTMLElement>('[data-controls-role="remove"]');
			return {
				state,
				pill: raw(controls),
				buttons,
				inert: controls.inert,
				xHidden: controls.dataset.pickerXHidden ?? null,
				remove: remove
					? {
							inert: remove.inert,
							visibility: getComputedStyle(remove).visibility,
							opacity: getComputedStyle(remove).opacity,
							durations: getComputedStyle(remove).transitionDuration
						}
					: null
			};
		};
		const record: PickerRecord = { entries: [], controlsOut: null, controlsIn: null };
		(window as unknown as { __pickerRecord?: PickerRecord }).__pickerRecord = record;
		let lastKey = '';
		const sample = () => {
			const wrap = element.querySelector<HTMLElement>('.material-picker-close-wrap');
			const frame = element.querySelector<HTMLElement>('[data-picker-frame]');
			const rect = wrap?.getBoundingClientRect();
			const morph = wrap?.dataset.pickerXMorph ?? null;
			const open = (element as HTMLElement).dataset.pickerOpen ?? null;
			const closing = (element as HTMLElement).dataset.pickerClosing ?? null;
			const frameState = frame?.dataset.pickerState ?? null;
			const key = [
				morph,
				open,
				closing,
				frameState,
				rect ? `${rect.left.toFixed(2)},${rect.top.toFixed(2)},${rect.width.toFixed(2)}` : ''
			].join('|');
			if (key !== lastKey) {
				lastKey = key;
				record.entries.push({
					morph,
					open,
					closing,
					frame: frameState,
					cx: rect ? +(rect.left + rect.width / 2).toFixed(2) : null,
					cy: rect ? +(rect.top + rect.height / 2).toFixed(2) : null,
					width: rect ? +rect.width.toFixed(2) : null,
					scale: wrap ? getComputedStyle(wrap).scale : null
				});
			}
			const controls = element.querySelector<HTMLElement>('.material-swatch-controls');
			const state = controls?.dataset.controlsPickerState ?? null;
			if (state === 'out' && !record.controlsOut) record.controlsOut = snapshotControls('out');
			if (state === 'in' && !record.controlsIn) record.controlsIn = snapshotControls('in');
		};
		sample();
		const observer = new MutationObserver(sample);
		observer.observe(element, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: [
				'data-picker-x-morph',
				'data-picker-open',
				'data-picker-closing',
				'data-picker-state',
				'data-controls-picker-state',
				'style'
			]
		});
	});
}

async function readPickerRecorder(card: Locator): Promise<PickerRecord> {
	return card.evaluate(() => {
		const record = (window as unknown as { __pickerRecord?: PickerRecord }).__pickerRecord;
		return {
			entries: (record?.entries ?? []).map((entry) => ({ ...entry })),
			controlsOut: record?.controlsOut ? structuredClone(record.controlsOut) : null,
			controlsIn: record?.controlsIn ? structuredClone(record.controlsIn) : null
		};
	});
}

async function startSlidersRecorder(picker: Locator) {
	await picker.evaluate((element) => {
		const sliders = element.querySelector<HTMLElement>('.material-picker-sliders')!;
		const record: { samples: SliderSample[] } = { samples: [] };
		(window as unknown as { __sliderRecord?: typeof record }).__sliderRecord = record;
		let lastKey = '';
		const sample = () => {
			const rows = Array.from(sliders.querySelectorAll<HTMLElement>('.material-picker-slider'));
			const channels = rows
				.map((row) => `${row.dataset.pickerChannel ?? '?'}:${row.dataset.pickerSliderPhase ?? '?'}`)
				.join(',');
			const state = sliders.dataset.pickerSlidersState ?? null;
			const key = `${state}|${channels}`;
			if (key === lastKey) return;
			lastKey = key;
			record.samples.push({ state, channels });
		};
		sample();
		const observer = new MutationObserver(sample);
		observer.observe(sliders, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: [
				'data-picker-sliders-state',
				'data-picker-channel',
				'data-picker-slider-phase'
			]
		});
	});
}

async function readSliderRecorder(picker: Locator): Promise<SliderSample[]> {
	return picker.evaluate(
		() =>
			(window as unknown as { __sliderRecord?: { samples: SliderSample[] } }).__sliderRecord
				?.samples ?? []
	);
}

function expectZeroDurations(raw: string) {
	expect(
		raw
			.split(',')
			.map((part) => Number.parseFloat(part))
			.every((value) => value === 0)
	).toBe(true);
}

test('Color Picker opens with the X morph and bounded controls exit, then closes with the reverse handoff', async ({
	page
}) => {
	await seedPicker(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	await card.hover({ position: { x: 20, y: 220 } });
	const remove = card.locator('[data-controls-role="remove"]');
	await expect(remove).toHaveCSS('opacity', '1');
	const sourceBox = (await remove.boundingBox())!;
	expect(sourceBox.width).toBeCloseTo(44, 0);
	const sourceCx = sourceBox.x + sourceBox.width / 2;
	const sourceCy = sourceBox.y + sourceBox.height / 2;
	await startPickerRecorder(card);

	await card.getByRole('button', { name: 'Edit' }).click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expect(card).toHaveAttribute('data-picker-open', 'true');
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	await settleAnimations(card);

	const openRecord = await readPickerRecorder(card);
	expect(openRecord.controlsOut).not.toBeNull();
	const controlsOut = openRecord.controlsOut!;
	expect(controlsOut.state).toBe('out');
	expect(controlsOut.inert).toBe(true);
	expect(controlsOut.xHidden).toBe('true');
	expect(controlsOut.remove).not.toBeNull();
	expect(controlsOut.remove!.inert).toBe(true);
	expect(controlsOut.remove!.visibility).toBe('hidden');
	expect(controlsOut.remove!.opacity).toBe('0');
	expectZeroDurations(controlsOut.remove!.durations);
	const pillTransitions = parseTransitions(controlsOut.pill);
	const pillHeight = transitionFor(pillTransitions, 'height');
	expect(pillHeight.durationMs).toBeCloseTo(MOTION_DURATION.pickerControls, 0);
	expect(pillHeight.timing).toContain(MOTION_EASE.pickerControlsCollapse);
	const pillOpacity = transitionFor(pillTransitions, 'opacity');
	expect(pillOpacity.durationMs).toBeCloseTo(MOTION_DURATION.pickerControls, 0);
	expect(pillOpacity.timing).toContain(MOTION_EASE.pickerControlsFill);
	expect(transitionEndMs(pillTransitions)).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
	for (const [role, delay] of [
		['edit', MOTION_DELAY.pickerControlExit1],
		['lock', MOTION_DELAY.pickerControlExit2],
		['shades', MOTION_DELAY.pickerControlExit3]
	] as const) {
		const transitions = parseTransitions(controlsOut.buttons[role]);
		expect(transitions.some((entry) => entry.property === 'translate')).toBe(false);
		for (const property of ['scale', 'opacity'] as const) {
			const transition = transitionFor(transitions, property);
			expect(transition.durationMs).toBeCloseTo(MOTION_DURATION.controls, 0);
			expect(transition.timing).toContain(MOTION_EASE.in);
			expect(transition.delayMs).toBeCloseTo(delay, 0);
		}
		expect(transitionEndMs(transitions)).toBeLessThanOrEqual(360);
	}

	// X morph: the close X starts exactly on the hover Remove X, then settles 46px
	// wide at its own slot below the picker card, preserving centre continuity.
	const placed = openRecord.entries.find((entry) => entry.morph === 'placed');
	const opening = openRecord.entries.find((entry) => entry.morph === 'opening');
	expect(placed, 'placed morph frame').toBeDefined();
	expect(opening, 'opening morph frame').toBeDefined();
	for (const entry of [placed!, opening!]) {
		expect(Math.abs(entry.cx! - sourceCx)).toBeLessThanOrEqual(0.6);
		expect(Math.abs(entry.cy! - sourceCy)).toBeLessThanOrEqual(0.6);
		expect(entry.width!).toBeGreaterThan(45.4);
		expect(entry.width!).toBeLessThanOrEqual(46.6);
	}
	const closeWrap = frame.locator('.material-picker-close-wrap');
	const closeButton = frame.locator(
		'.material-picker-close-wrap button[aria-label="Close colour picker"]'
	);
	await expect(closeButton).toHaveCount(1);
	await expect(card.locator('button[aria-label="Close colour picker"]')).toHaveCount(1);
	await expect(card.locator('[data-controls-role="remove"]')).toHaveCount(0);
	const pickerCard = frame.locator('.material-picker-card');
	const pickerCardBox = (await pickerCard.boundingBox())!;
	const closeBox = (await closeButton.boundingBox())!;
	expect(closeBox.width).toBeCloseTo(46, 0);
	expect(closeBox.height).toBeCloseTo(46, 0);
	const closeCx = closeBox.x + closeBox.width / 2;
	const closeCy = closeBox.y + closeBox.height / 2;
	expect(Math.abs(closeCx - sourceCx)).toBeLessThanOrEqual(0.6);
	expect(closeCy).toBeGreaterThan(sourceCy + 200);
	expect(closeBox.y).toBeGreaterThanOrEqual(pickerCardBox.y + pickerCardBox.height - 0.5);
	const wrapTransitions = await transitionsOf(closeWrap);
	expect(transitionFor(wrapTransitions, 'translate').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerCloseMorph,
		0
	);
	expect(transitionFor(wrapTransitions, 'translate').timing).toContain(MOTION_EASE.in);
	expect(wrapTransitions.some((entry) => entry.property === 'scale')).toBe(false);
	const closeTransitions = await transitionsOf(closeButton);
	const surface = transitionFor(closeTransitions, 'background-color');
	expect(surface.durationMs).toBeCloseTo(MOTION_DURATION.pickerCloseSurface, 0);
	expect(surface.timing).toContain(MOTION_EASE.fade);
	expect(transitionFor(closeTransitions, 'box-shadow').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerCloseSurface,
		0
	);
	expect(transitionFor(closeTransitions, 'backdrop-filter').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerCloseSurface,
		0
	);
	expect(
		await closeButton.evaluate((element) => getComputedStyle(element).backdropFilter)
	).not.toBe('none');
	expect(await closeButton.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
		'rgba(255, 255, 255, 0.35)'
	);

	const frameTransitions = await transitionsOf(frame);
	expect(transitionFor(frameTransitions, 'translate').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerFrame,
		0
	);
	expect(transitionFor(frameTransitions, 'translate').timing).toContain(MOTION_EASE.content);
	expect(frameTransitions.some((entry) => entry.property === 'opacity')).toBe(false);
	const cardTransitions = await transitionsOf(pickerCard);
	expect(transitionFor(cardTransitions, 'opacity').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerFrameFade,
		0
	);
	expect(transitionFor(cardTransitions, 'opacity').timing).toContain(MOTION_EASE.fade);
	expect(transitionFor(cardTransitions, 'opacity').delayMs).toBeCloseTo(
		MOTION_DELAY.pickerCardIn,
		0
	);
	await expect(pickerCard).toHaveCSS('opacity', '1');
	await expect(frame).toBeFocused();

	const handle = frame.locator('.material-picker-handle');
	const handleTransitions = await transitionsOf(handle);
	expect(transitionFor(handleTransitions, 'translate').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerHandleSlide,
		0
	);
	expect(transitionFor(handleTransitions, 'scale').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerHandleScale,
		0
	);
	expect(transitionFor(handleTransitions, 'opacity').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerHandleFade,
		0
	);
	const controls = frame.locator('[data-picker-enter]');
	await expect(controls).toHaveCount(2);
	let maxOpenEnd = Math.max(transitionEndMs(frameTransitions), transitionEndMs(handleTransitions));
	for (let index = 0; index < 2; index += 1) {
		const transitions = await transitionsOf(controls.nth(index));
		expect(transitionFor(transitions, 'opacity').durationMs).toBeCloseTo(
			MOTION_DURATION.pickerControlFade,
			0
		);
		expect(transitionFor(transitions, 'translate').durationMs).toBeCloseTo(
			MOTION_DURATION.pickerControlSlide,
			0
		);
		expect(transitionFor(transitions, 'scale').durationMs).toBeCloseTo(
			MOTION_DURATION.pickerControlScale,
			0
		);
		for (const entry of transitions) expect(entry.delayMs).toBeCloseTo(30, 0);
		maxOpenEnd = Math.max(maxOpenEnd, transitionEndMs(transitions));
	}
	expect(maxOpenEnd).toBe(450);
	expect(maxOpenEnd).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);

	// Close: frame goes leaving/inert immediately, focus returns to Edit, controls
	// return while the close X morphs back to its Remove slot.
	await page.keyboard.press('Escape');
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	const leaving = await card.evaluate((element) => {
		const raw = (node: Element) => {
			const style = getComputedStyle(node);
			return {
				properties: style.transitionProperty,
				durations: style.transitionDuration,
				delays: style.transitionDelay,
				timings: style.transitionTimingFunction
			};
		};
		const frame = element.querySelector<HTMLElement>('[data-picker-frame]');
		const controls = element.querySelector<HTMLElement>('.material-swatch-controls');
		const remove = element.querySelector<HTMLElement>('[data-controls-role="remove"]');
		const enter = Array.from(frame?.querySelectorAll<HTMLElement>('[data-picker-enter]') ?? []);
		return {
			open: (element as HTMLElement).dataset.pickerOpen ?? null,
			closing: (element as HTMLElement).dataset.pickerClosing ?? null,
			frameState: frame?.dataset.pickerState ?? null,
			frameInert: frame ? frame.inert : null,
			frameAriaHidden: frame?.getAttribute('aria-hidden') ?? null,
			framePointerEvents: frame ? getComputedStyle(frame).pointerEvents : null,
			frameTransitions: frame ? raw(frame) : null,
			enterTransitions: enter.map(raw),
			unhiddenDialogs: document.querySelectorAll('[role="dialog"]:not([aria-hidden="true"])')
				.length,
			controlsCount: element.querySelectorAll('.material-swatch-controls').length,
			controlsState: controls?.dataset.controlsPickerState ?? null,
			controlsXHidden: controls?.dataset.pickerXHidden ?? null,
			removeVisibility: remove ? getComputedStyle(remove).visibility : null,
			removeInert: remove ? remove.inert : null
		};
	});
	expect(leaving.open).toBeNull();
	expect(leaving.closing).toBe('true');
	expect(leaving.frameState).toBe('leaving');
	expect(leaving.frameInert).toBe(true);
	expect(leaving.frameAriaHidden).toBe('true');
	expect(leaving.framePointerEvents).toBe('none');
	expect(leaving.unhiddenDialogs).toBe(0);
	expect(leaving.controlsCount).toBe(1);
	expect(['in-arming', 'in']).toContain(leaving.controlsState);
	expect(leaving.controlsXHidden).toBe('true');
	expect(leaving.removeVisibility).toBe('hidden');
	expect(leaving.removeInert).toBe(true);
	const edit = card.getByRole('button', { name: 'Edit' });
	await expect(edit).toBeFocused();
	const leavingFrameTransitions = parseTransitions(leaving.frameTransitions!);
	expect(transitionFor(leavingFrameTransitions, 'translate').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerFrame,
		0
	);
	let maxExitEnd = transitionEndMs(leavingFrameTransitions);
	expect(leaving.enterTransitions).toHaveLength(2);
	for (const rawEnter of leaving.enterTransitions) {
		const transitions = parseTransitions(rawEnter);
		expect(transitionFor(transitions, 'translate').durationMs).toBeCloseTo(
			MOTION_DURATION.pickerControlSlide,
			0
		);
		for (const entry of transitions) expect(entry.delayMs).toBe(0);
		maxExitEnd = Math.max(maxExitEnd, transitionEndMs(transitions));
	}
	const leavingHandleTransitions = await transitionsOf(frame.locator('.material-picker-handle'));
	maxExitEnd = Math.max(maxExitEnd, transitionEndMs(leavingHandleTransitions));
	expect(leavingFrameTransitions.find((entry) => entry.property === 'translate')!.durationMs).toBe(
		MOTION_DURATION.pickerFrame
	);
	expect(maxExitEnd).toBe(450);
	expect(maxExitEnd).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);

	await expect(frame).toHaveCount(0);
	await expectAttributeAbsent(card, 'data-picker-closing');
	const closeRecord = await readPickerRecorder(card);
	const closingEntry = closeRecord.entries.find((entry) => entry.morph === 'closing');
	expect(closingEntry, 'closing morph frame').toBeDefined();
	expect(Math.abs(closingEntry!.cx! - closeCx)).toBeLessThanOrEqual(0.8);
	expect(Math.abs(closingEntry!.cy! - closeCy)).toBeLessThanOrEqual(0.8);
	expect(closingEntry!.width!).toBeCloseTo(46, 0);
	expect(closeRecord.controlsIn).not.toBeNull();
	const controlsIn = closeRecord.controlsIn!;
	expect(controlsIn.state).toBe('in');
	expect(controlsIn.xHidden).toBe('true');
	expect(controlsIn.remove?.inert).toBe(true);
	expect(controlsIn.remove?.visibility).toBe('hidden');
	const returnPill = parseTransitions(controlsIn.pill);
	for (const property of ['opacity', 'height', 'padding', 'gap'] as const) {
		const transition = transitionFor(returnPill, property);
		expect(transition.durationMs).toBeCloseTo(MOTION_DURATION.pickerControlsReturn, 0);
		expect(transition.timing).toContain(MOTION_EASE.out);
		expect(transition.delayMs).toBeCloseTo(MOTION_DELAY.pickerControlsReturn, 0);
	}
	for (const [role, delay] of [
		['shades', MOTION_DELAY.pickerControlExit1],
		['lock', MOTION_DELAY.pickerControlExit2],
		['edit', MOTION_DELAY.pickerControlExit3]
	] as const) {
		const transitions = parseTransitions(controlsIn.buttons[role]);
		expect(transitions.some((entry) => entry.property === 'translate')).toBe(false);
		for (const property of ['opacity', 'scale'] as const) {
			const transition = transitionFor(transitions, property);
			expect(transition.durationMs).toBeCloseTo(MOTION_DURATION.pickerControlReturn, 0);
			expect(transition.timing).toContain(MOTION_EASE.out);
			expect(transition.delayMs).toBeCloseTo(MOTION_DELAY.pickerControlsReturn + delay, 0);
		}
	}

	await expect(card.locator('.material-add-bubble')).toHaveCount(1);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
	await expect(card.locator('button[aria-label="Close colour picker"]')).toHaveCount(0);
	await expect(card.locator('[data-controls-role="remove"]')).toHaveCSS('visibility', 'visible');
	await expect(card.locator('[data-controls-role="remove"]')).toHaveCSS('opacity', '1');
	expect(
		await card
			.locator('.material-swatch-controls')
			.evaluate((element) => (element as HTMLElement).inert)
	).toBe(false);
});

test('Color Picker close returns the controls smoothly from the collapsed pill without ghosting or bunched buttons', async ({
	page
}) => {
	await seedPicker(page);
	const card = page.locator('#palette [role="listitem"]').nth(0);
	await card.hover({ position: { x: 20, y: 220 } });
	const sourceRemove = card.locator('[data-controls-role="remove"]');
	await expect(sourceRemove).toHaveCSS('opacity', '1');
	const sourceBox = (await sourceRemove.boundingBox())!;
	const sourceCx = sourceBox.x + sourceBox.width / 2;
	const sourceCy = sourceBox.y + sourceBox.height / 2;
	await card.getByRole('button', { name: 'Edit' }).click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	await settleAnimations(card);
	const closeButton = frame.locator('button[aria-label="Close colour picker"]');
	const closeBox = (await closeButton.boundingBox())!;
	const destinationCy = closeBox.y + closeBox.height / 2;

	// Freeze the 450ms leaving-frame retention timer so the close samples stay inspectable.
	await page.evaluate(() => {
		const original = window.setTimeout.bind(window);
		const timers: Array<() => void> = [];
		(window as unknown as { __e2eTimers?: Array<() => void> }).__e2eTimers = timers;
		window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) => {
			if (delay === 450 && typeof handler === 'function') {
				const invoke = handler as (...callbackArgs: unknown[]) => unknown;
				timers.push(() => {
					invoke(...args);
				});
				return 1;
			}
			return original(handler, delay, ...args);
		}) as typeof window.setTimeout;
	});
	await page.keyboard.press('Escape');
	const controls = card.locator('.material-swatch-controls');
	await expect(controls).toHaveAttribute('data-controls-picker-state', 'in');

	const sample = () =>
		card.evaluate((element) => {
			const controlsEl = element.querySelector<HTMLElement>('.material-swatch-controls')!;
			const pill = controlsEl.getBoundingClientRect();
			const pickerCard = element.querySelector<HTMLElement>('.material-picker-card')!;
			const wrap = element.querySelector<HTMLElement>('.material-picker-close-wrap')!;
			const wrapRect = wrap.getBoundingClientRect();
			const style = getComputedStyle(controlsEl);
			const buttons = ['remove', 'shades', 'lock', 'edit'].map((role) => {
				const button = controlsEl.querySelector<HTMLElement>(`[data-controls-role="${role}"]`)!;
				const rect = button.getBoundingClientRect();
				const buttonStyle = getComputedStyle(button);
				return {
					role,
					top: rect.top,
					bottom: rect.bottom,
					centreY: rect.top + rect.height / 2,
					opacity: Number(buttonStyle.opacity),
					scale: buttonStyle.scale,
					translate: buttonStyle.translate,
					visibility: buttonStyle.visibility
				};
			});
			return {
				cardOpacity: Number(getComputedStyle(pickerCard).opacity),
				pillHeight: Number.parseFloat(style.height),
				pillOpacity: Number(style.opacity),
				pillTop: pill.top,
				pillWidth: pill.width,
				overflowY: style.overflowY,
				scrollTop: controlsEl.scrollTop,
				xHidden: controlsEl.dataset.pickerXHidden ?? null,
				buttons,
				wrapCx: wrapRect.left + wrapRect.width / 2,
				wrapCy: wrapRect.top + wrapRect.height / 2,
				wrapWidth: wrapRect.width
			};
		});
	const expectOrdered = (state: Awaited<ReturnType<typeof sample>>) => {
		expect(state.overflowY).toBe('clip');
		expect(state.scrollTop).toBe(0);
		expect(state.pillWidth).toBeCloseTo(58, 0);
		for (let index = 0; index < state.buttons.length; index += 1) {
			const button = state.buttons[index];
			expect(button.translate).toBe('none');
			expect(button.top).toBeGreaterThanOrEqual(state.pillTop - 0.5);
			if (index > 0) {
				const previous = state.buttons[index - 1];
				expect(button.top).toBeGreaterThanOrEqual(previous.bottom - 0.5);
				expect(button.centreY - previous.centreY).toBeGreaterThanOrEqual(43.5);
			}
		}
		expect(state.xHidden).toBe('true');
		expect(state.buttons[0].visibility).toBe('hidden');
		expect(state.buttons[0].opacity).toBe(0);
	};

	await pauseAnimationsAt(card, 250);
	const mid = await sample();
	expect(mid.cardOpacity).toBeLessThan(0.2);
	expect(mid.pillHeight).toBeGreaterThan(90);
	expect(mid.pillHeight).toBeLessThan(200);
	expect(mid.pillOpacity).toBeGreaterThan(0.1);
	expect(mid.pillOpacity).toBeLessThan(0.8);
	expectOrdered(mid);
	expect(mid.buttons[1].opacity).toBeGreaterThan(mid.buttons[2].opacity);
	expect(mid.buttons[2].opacity).toBeGreaterThan(mid.buttons[3].opacity);
	expect(mid.buttons[3].opacity).toBeGreaterThan(0.2);
	expect(Math.abs(mid.wrapCx - sourceCx)).toBeLessThanOrEqual(0.8);
	expect(mid.wrapCy).toBeGreaterThan(sourceCy - 1);
	expect(mid.wrapCy).toBeLessThan((sourceCy + destinationCy) / 2);

	await pauseAnimationsAt(card, 330);
	const later = await sample();
	expect(later.cardOpacity).toBeLessThan(0.01);
	expect(later.pillHeight).toBeGreaterThan(150);
	expect(later.pillHeight).toBeLessThan(212);
	expect(later.wrapWidth).toBeCloseTo(46, 0);
	expect(Math.abs(later.wrapCx - sourceCx)).toBeLessThanOrEqual(0.8);
	expect(Math.abs(later.wrapCy - sourceCy)).toBeLessThanOrEqual(0.8);
	expectOrdered(later);

	await pauseAnimationsAt(card, 430);
	const settled = await sample();
	expect(settled.pillHeight).toBeCloseTo(212, 0);
	expect(settled.pillOpacity).toBeCloseTo(1, 2);
	for (const button of settled.buttons.slice(1)) {
		expect(button.opacity).toBe(1);
		expect(button.scale).toBe('1');
	}
	for (let index = 1; index < settled.buttons.length; index += 1) {
		expect(settled.buttons[index].centreY - settled.buttons[index - 1].centreY).toBeCloseTo(50, 1);
	}
	expect(Math.abs(settled.wrapCx - sourceCx)).toBeLessThanOrEqual(0.8);
	expect(Math.abs(settled.wrapCy - sourceCy)).toBeLessThanOrEqual(0.8);
	expect(settled.buttons[0].visibility).toBe('hidden');
	await resumeAnimations(card);
	await page.evaluate(() => {
		const timers = (window as unknown as { __e2eTimers?: Array<() => void> }).__e2eTimers ?? [];
		for (const timer of timers.splice(0)) timer();
	});
	await expect(frame).toHaveCount(0);
	await expectAttributeAbsent(card, 'data-picker-closing');
	const remove = card.locator('[data-controls-role="remove"]');
	await expect(remove).toHaveCSS('visibility', 'visible');
	await expect(remove).toHaveCSS('opacity', '1');
	const finalBox = (await remove.boundingBox())!;
	expect(finalBox.width).toBeCloseTo(44, 0);
	expect(Math.abs(finalBox.x + finalBox.width / 2 - sourceCx)).toBeLessThanOrEqual(0.6);
	expect(Math.abs(finalBox.y + finalBox.height / 2 - sourceCy)).toBeLessThanOrEqual(0.6);
	await expect(card.locator('button[aria-label="Close colour picker"]')).toHaveCount(0);
	await expect(card.locator('.material-add-bubble')).toHaveCount(1);
});

test('Color Picker reopen mid-close retargets the same X frame, and X/outside close restore logical state', async ({
	page
}) => {
	await seedPicker(page);
	const card = page.locator('#palette [role="listitem"]').nth(0);
	const frame = await openPicker(card);
	await frame.evaluate((element) => {
		element.dataset.testFrame = 'original';
	});
	await frame
		.locator('.material-picker-close-wrap button[aria-label="Close colour picker"]')
		.evaluate((element) => {
			element.dataset.testClose = 'original';
		});
	await page.keyboard.press('Escape');
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expect(frame).toHaveAttribute('data-picker-state', 'leaving');

	// Reopen while the frame is still leaving; direct DOM activation avoids
	// Playwright waiting for the returning controls to finish sliding in.
	await card
		.getByRole('button', { name: 'Edit' })
		.evaluate((element) => (element as HTMLButtonElement).click());
	await expect(card).toHaveAttribute('data-picker-open', 'true');
	await expectAttributeAbsent(card, 'data-picker-closing');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expect(frame).toHaveAttribute('data-test-frame', 'original');
	await expect(frame.locator('[data-test-close="original"]')).toHaveCount(1);
	await expect(card.locator('[data-picker-frame]')).toHaveCount(1);
	expect(await frame.evaluate((element) => (element as HTMLElement).inert)).toBe(false);
	await expect(frame).not.toHaveAttribute('aria-hidden', /.*/);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	await settleAnimations(card);
	await expect(frame).toHaveCount(1);
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expectAttributeAbsent(card, 'data-picker-closing');

	await frame.getByRole('button', { name: 'Close colour picker' }).click();
	await expect(frame).toHaveAttribute('data-picker-state', 'leaving');
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expect(card.getByRole('button', { name: 'Edit' })).toBeFocused();
	await expect(frame).toHaveCount(0);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);

	const reopenedFrame = await openPicker(card);
	await page.mouse.click(2, 2);
	await expectAttributeAbsent(card, 'data-picker-open');
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expect(reopenedFrame).toHaveAttribute('data-picker-state', 'leaving');
	await expect(reopenedFrame).toHaveCount(0);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
});

test('split picker frame stays absolutely positioned and in the top half while closing', async ({
	page
}) => {
	await seedPicker(page, { activeView: 'split', colorblindType: 'protanopia' });
	const card = page.locator('#palette [role="listitem"]').nth(0);
	await expect(card).toHaveAttribute('data-view', 'split');
	const frame = await openPicker(card);
	await expect(frame.getByRole('button', { name: 'Close colour picker' })).toHaveCount(0);
	await expect(card.getByRole('button', { name: 'Close colour picker' })).toHaveCount(1);
	await card.getByRole('button', { name: 'Close colour picker' }).click();
	await expect(card).toHaveAttribute('data-picker-closing', 'true');
	await expectAttributeAbsent(card, 'data-picker-open');
	await expect(frame).toHaveAttribute('data-picker-state', 'leaving');
	expect(await frame.evaluate((element) => getComputedStyle(element).position)).toBe('absolute');
	expect(await frame.evaluate((element) => getComputedStyle(element).paddingTop)).toBe('40px');
	const cardBox = await card.boundingBox();
	if (!cardBox) throw new Error('missing split card box');
	const layout = await frame.evaluate((element) => {
		const style = getComputedStyle(element);
		return {
			position: style.position,
			top: style.top,
			left: style.left,
			right: style.right,
			height: Number.parseFloat(style.height),
			paddingTop: style.paddingTop
		};
	});
	expect(layout.position).toBe('absolute');
	expect(layout.top).toBe('0px');
	expect(layout.left).toBe('0px');
	expect(layout.right).toBe('0px');
	expect(layout.height).toBeLessThanOrEqual(cardBox.height / 2);
	expect(layout.paddingTop).toBe('40px');
	await expect(card.locator('[data-split-part="original"]')).toHaveCSS('visibility', 'visible');
	await expect(frame).toHaveCount(0);
	await expect(card.locator('.material-swatch-actions')).toBeVisible();
});

test('format change keeps shared slider nodes, exits old rows first and stays within 420ms', async ({
	page
}) => {
	await seedPicker(page);
	const cards = page.locator('#palette [role="listitem"]');
	const card = cards.nth(0);
	const frame = await openPicker(card);
	const picker = frame.locator('.material-picker-card');
	const sliders = picker.locator('.material-picker-sliders');
	const rows = picker.locator('.material-picker-slider');
	await expect(picker).toHaveAttribute('data-format', 'hex');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'idle');
	await expect(rows).toHaveCount(1);
	expect(zeroTransitionDurations(await transitionsOf(rows.first()))).toBe(true);
	expect(Math.round((await sliders.boundingBox())!.height)).toBe(31);
	await picker
		.locator('[data-picker-channel="h"]')
		.evaluate((element) => element.setAttribute('data-test-identity', 'hue-node'));

	await frame.getByRole('button', { name: 'Colour format Hex' }).click();
	const menu = page.getByRole('menu');
	await expect(menu).toBeVisible();
	const menuMotion = await menu.evaluate((element) => {
		const row = element.querySelector('.motion-option-row')!;
		const chevron = document.querySelector('.menu-chevron')!;
		return {
			listAnimation: getComputedStyle(element).animationName,
			rowAnimation: getComputedStyle(row).animationName,
			chevronProperty: getComputedStyle(chevron).transitionProperty,
			chevronDuration: getComputedStyle(chevron).transitionDuration
		};
	});
	expect(menuMotion.listAnimation).toContain('motion-option-list-in-height');
	expect(menuMotion.rowAnimation).toContain('motion-option-row-in-position');
	expect(menuMotion.chevronProperty).toContain('transform');
	expect(menuMotion.chevronDuration).toBe('0.25s');

	// Hex→HSB shares Hue; Saturation and Value enter staggered with no outgoing rows.
	await page.getByRole('menuitemradio', { name: 'HSB' }).click();
	await expect(picker).toHaveAttribute('data-format', 'hsb');
	await expect(frame.getByRole('button', { name: 'Colour format HSB' })).toBeVisible();
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'open');
	await expect(picker.locator('[data-picker-channel="h"]')).toHaveAttribute(
		'data-test-identity',
		'hue-node'
	);
	const hsbChannels = await rows.evaluateAll((elements) =>
		elements.map((element) => (element as HTMLElement).dataset.pickerChannel)
	);
	expect(hsbChannels).toEqual(['h', 's', 'v']);
	const hueRow = picker.locator('[data-picker-channel="h"]');
	expect(zeroTransitionDurations(await transitionsOf(hueRow))).toBe(true);
	await expect(hueRow).toHaveAttribute('data-picker-slider-phase', 'stable');
	const hsbIncoming = picker.locator(
		'.material-picker-slider[data-picker-slider-phase="entering"]'
	);
	await expect(hsbIncoming).toHaveCount(2);
	expect(
		await hsbIncoming.evaluateAll((elements) =>
			elements.map((element) => (element as HTMLElement).dataset.pickerChannel)
		)
	).toEqual(['s', 'v']);
	const heightTransition = transitionFor(await transitionsOf(sliders), 'height');
	expect(heightTransition.durationMs).toBeCloseTo(MOTION_DURATION.pickerFormat, 0);
	expect(heightTransition.timing).toContain(MOTION_EASE.formatMorph);
	for (const [index, channel] of (['s', 'v'] as const).entries()) {
		const selected = picker.locator(`[data-picker-channel="${channel}"]`);
		const transitions = await transitionsOf(selected);
		const translate = transitionFor(transitions, 'translate');
		const scale = transitionFor(transitions, 'scale');
		const opacity = transitionFor(transitions, 'opacity');
		expect(translate.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderSlide, 0);
		expect(translate.timing).toContain(MOTION_EASE.rise);
		expect(scale.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderScale, 0);
		expect(scale.timing).toContain(MOTION_EASE.pop);
		expect(opacity.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderFade, 0);
		expect(opacity.timing).toContain(MOTION_EASE.reveal);
		expect(translate.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		expect(scale.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		expect(opacity.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
	}
	await expect
		.poll(() => sliders.evaluate((element) => getComputedStyle(element).height))
		.toBe('101px');
	expect(Math.round((await picker.boundingBox())!.height)).toBe(283);
	const hex = frame.getByLabel('Hex value');
	await expect(hex).toHaveValue('E7EB90');
	await hex.fill('aabbcc');
	await page.keyboard.press('Enter');
	await expect.poll(async () => (await readStored(page)).colours[0]).toBe('aabbcc');
	await expect(hex).toHaveValue('AABBCC');

	// HSB→HSL keeps Hue and Saturation nodes, removes Value after its exit delay,
	// then brings in Lightness after the outgoing row has finished.
	await picker
		.locator('[data-picker-channel="s"]')
		.evaluate((element) => element.setAttribute('data-test-identity', 'sat-node'));
	await startSlidersRecorder(picker);
	await frame.getByRole('button', { name: 'Colour format HSB' }).click();
	await page.getByRole('menuitemradio', { name: 'HSL' }).click();
	await expect(picker).toHaveAttribute('data-format', 'hsl');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'open');
	await expect(rows).toHaveCount(3);
	expect(
		await rows.evaluateAll((elements) =>
			elements.map((element) => (element as HTMLElement).dataset.pickerChannel)
		)
	).toEqual(['h', 's', 'l']);
	await expect(picker.locator('[data-picker-channel="h"]')).toHaveAttribute(
		'data-test-identity',
		'hue-node'
	);
	await expect(picker.locator('[data-picker-channel="s"]')).toHaveAttribute(
		'data-test-identity',
		'sat-node'
	);
	await expect(picker.locator('[data-picker-channel="v"]')).toHaveCount(0);
	const hsbToHsl = await readSliderRecorder(picker);
	const exitSampleIndex = hsbToHsl.findIndex(
		(sample) => sample.state === 'exiting' && sample.channels === 'h:stable,s:stable,v:exiting'
	);
	expect(exitSampleIndex, 'HSB rows exit first').toBeGreaterThanOrEqual(0);
	expect(
		hsbToHsl.some((sample) => sample.channels.includes('l:') && sample.channels.includes('v:'))
	).toBe(false);
	const firstLightness = hsbToHsl.findIndex((sample) => sample.channels.includes('l:'));
	expect(firstLightness).toBeGreaterThan(exitSampleIndex);
	expect(hsbToHsl[firstLightness].channels).toContain('l:entering');
	const lightness = picker.locator('[data-picker-channel="l"]');
	const lightnessTransitions = await transitionsOf(lightness);
	expect(transitionFor(lightnessTransitions, 'translate').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerSliderSlide,
		0
	);
	expect(transitionFor(lightnessTransitions, 'translate').delayMs).toBeCloseTo(SLIDER_DELAYS[0], 0);
	expect(
		MOTION_DURATION.pickerSliderExit + SLIDER_DELAYS[0] + MOTION_DURATION.pickerSliderSlide
	).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
	expect(transitionFor(await transitionsOf(sliders), 'height').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerFormat,
		0
	);

	// HSL→CMYK replaces all rows: HSL exits first, CMYK enters with 0/40/80/120ms
	// stagger (80 + 120 + 220 = 420ms total).
	await startSlidersRecorder(picker);
	await frame.getByRole('button', { name: 'Colour format HSL' }).click();
	await page.getByRole('menuitemradio', { name: 'CMYK' }).click();
	await expect(picker).toHaveAttribute('data-format', 'cmyk');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'open');
	await expect(rows).toHaveCount(4);
	expect(
		await rows.evaluateAll((elements) =>
			elements.map((element) => (element as HTMLElement).dataset.pickerChannel)
		)
	).toEqual(['c', 'm', 'y', 'k']);
	const hslToCmyk = await readSliderRecorder(picker);
	const allExitIndex = hslToCmyk.findIndex(
		(sample) => sample.state === 'exiting' && sample.channels === 'h:exiting,s:exiting,l:exiting'
	);
	expect(allExitIndex, 'HSL rows exit first').toBeGreaterThanOrEqual(0);
	expect(
		hslToCmyk.some((sample) => /[cmyk]:/.test(sample.channels) && /[hsl]:/.test(sample.channels))
	).toBe(false);
	const firstIncomingIndex = hslToCmyk.findIndex((sample) => /[cmyk]:/.test(sample.channels));
	expect(firstIncomingIndex).toBeGreaterThan(allExitIndex);
	expect(hslToCmyk[firstIncomingIndex].channels).toContain('c:entering');
	const cmykChannels = ['c', 'm', 'y', 'k'] as const;
	const rowEnds: number[] = [];
	for (const [index, channel] of cmykChannels.entries()) {
		const selected = picker.locator(`[data-picker-channel="${channel}"]`);
		await expect(selected).toHaveAttribute('data-picker-slider-phase', 'entering');
		const transitions = await transitionsOf(selected);
		const translate = transitionFor(transitions, 'translate');
		const scale = transitionFor(transitions, 'scale');
		const opacity = transitionFor(transitions, 'opacity');
		expect(translate.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderSlide, 0);
		expect(scale.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderScale, 0);
		expect(opacity.durationMs).toBeCloseTo(MOTION_DURATION.pickerSliderFade, 0);
		expect(translate.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		expect(scale.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		expect(opacity.delayMs).toBeCloseTo(SLIDER_DELAYS[index], 0);
		rowEnds.push(transitionEndMs(transitions));
	}
	expect(SLIDER_DELAYS).toEqual([0, 40, 80, 120]);
	expect(Math.max(...rowEnds)).toBe(340);
	const formatSpan =
		MOTION_DURATION.pickerSliderExit +
		SLIDER_DELAYS[SLIDER_DELAYS.length - 1] +
		MOTION_DURATION.pickerSliderSlide;
	expect(formatSpan).toBe(420);
	expect(formatSpan).toBeLessThanOrEqual(MOTION_SEQUENCE_CAP_MS);
	expect(transitionFor(await transitionsOf(sliders), 'height').durationMs).toBeCloseTo(
		MOTION_DURATION.pickerFormat,
		0
	);
	await expect
		.poll(() => sliders.evaluate((element) => getComputedStyle(element).height))
		.toBe('136px');
	expect(Math.round((await picker.boundingBox())!.height)).toBe(318);
	await expect(picker.getByRole('button', { name: 'Colour format CMYK' })).toBeVisible();
});

test('Color Picker and format change snap at 0ms under OS reduced motion', async ({ page }) => {
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await seedPicker(page);
	expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
		true
	);
	const card = page.locator('#palette [role="listitem"]').nth(0);
	await card.hover({ position: { x: 20, y: 220 } });
	await card.getByRole('button', { name: 'Edit' }).click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	const closeWrap = frame.locator('.material-picker-close-wrap');
	const closeButton = frame.getByRole('button', { name: 'Close colour picker' });
	await expect(closeWrap).toHaveAttribute('data-picker-x-morph', 'idle');
	await expect(closeButton).toHaveCount(1);
	expect((await closeButton.boundingBox())!.width).toBeCloseTo(46, 0);
	for (const element of [
		frame,
		frame.locator('.material-picker-handle'),
		frame.locator('[data-picker-enter]').first(),
		closeWrap,
		closeButton
	]) {
		expect(zeroTransitionDurations(await transitionsOf(element))).toBe(true);
	}
	const picker = frame.locator('.material-picker-card');
	await expect(picker).toHaveCSS('opacity', '1');
	const sliders = picker.locator('.material-picker-sliders');
	await frame.getByRole('button', { name: 'Colour format Hex' }).click();
	await page.getByRole('menuitemradio', { name: 'HSB' }).click();
	await expect(picker).toHaveAttribute('data-format', 'hsb');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'idle');
	expect(zeroTransitionDurations(await transitionsOf(sliders))).toBe(true);
	expect(Math.round((await sliders.boundingBox())!.height)).toBe(101);
	expect(Math.round((await picker.boundingBox())!.height)).toBe(283);
	const rows = picker.locator('.material-picker-slider');
	await expect(rows).toHaveCount(3);
	for (const row of await rows.all()) {
		expect(zeroTransitionDurations(await transitionsOf(row))).toBe(true);
		expect(await row.evaluate((element) => getComputedStyle(element).opacity)).toBe('1');
	}
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);

	await page.keyboard.press('Escape');
	await expect(frame).toHaveCount(0);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
	await expect(card.getByRole('button', { name: 'Edit' })).toBeFocused();
	await expect(card.locator('.material-add-bubble')).toHaveCount(1);
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});

test('Color Picker and format change snap at 0ms under the manual reduce-motion attribute', async ({
	page
}) => {
	await seedPicker(page);
	await page.evaluate(() => {
		document.documentElement.dataset.reduceMotion = 'true';
	});
	const card = page.locator('#palette [role="listitem"]').nth(0);
	await card.hover({ position: { x: 20, y: 220 } });
	await card.getByRole('button', { name: 'Edit' }).click();
	const frame = card.locator('[data-picker-frame]');
	await expect(frame).toHaveAttribute('data-picker-state', 'open');
	await expect(card.locator('.material-swatch-controls')).toHaveCount(0);
	const closeWrap = frame.locator('.material-picker-close-wrap');
	const closeButton = frame.getByRole('button', { name: 'Close colour picker' });
	await expect(closeWrap).toHaveAttribute('data-picker-x-morph', 'idle');
	await expect(closeButton).toHaveCount(1);
	expect(zeroTransitionDurations(await transitionsOf(frame))).toBe(true);
	expect(zeroTransitionDurations(await transitionsOf(closeWrap))).toBe(true);
	expect(zeroTransitionDurations(await transitionsOf(closeButton))).toBe(true);
	const picker = frame.locator('.material-picker-card');
	const sliders = picker.locator('.material-picker-sliders');
	await frame.getByRole('button', { name: 'Colour format Hex' }).click();
	await page.getByRole('menuitemradio', { name: 'RGB' }).click();
	await expect(picker).toHaveAttribute('data-format', 'rgb');
	await expect(sliders).toHaveAttribute('data-picker-sliders-state', 'idle');
	expect(zeroTransitionDurations(await transitionsOf(sliders))).toBe(true);
	expect(Math.round((await sliders.boundingBox())!.height)).toBe(101);
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
	await page.keyboard.press('Escape');
	await expect(frame).toHaveCount(0);
	await expect(card.locator('.material-swatch-controls')).toHaveCount(1);
	await expect(card.getByRole('button', { name: 'Edit' })).toBeFocused();
	expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
