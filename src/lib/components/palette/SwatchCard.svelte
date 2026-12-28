<script lang="ts">
	import { tick } from 'svelte';
	import { Tooltip } from 'bits-ui';
	import ArrowDownIcon from '@lucide/svelte/icons/arrow-down';
	import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
	import ContrastIcon from '@lucide/svelte/icons/contrast';
	import GripIcon from '@lucide/svelte/icons/grip';
	import LockIcon from '@lucide/svelte/icons/lock';
	import LockOpenIcon from '@lucide/svelte/icons/lock-open';
	import Rows3Icon from '@lucide/svelte/icons/rows-3';
	import SquarePenIcon from '@lucide/svelte/icons/square-pen';
	import XIcon from '@lucide/svelte/icons/x';
	import { m } from '#lib/paraglide/messages.js';
	import { formatHex, type PickerColorFormat } from '#lib/color/color';
	import { nearestColorName } from '#lib/color/color-names';
	import { overlayToneFor } from '#lib/state/overlay';
	import { cn } from '#lib/ui/cn';
	import {
		MOTION_DURATION,
		PICKER_FRAME_OFFSET_PX,
		pickerFrameExitMs,
		prefersReducedMotion
	} from '#lib/ui/motion';
	import { SPLIT_OUTER_NOTCH_DEPTH, SPLIT_OUTER_NOTCH_WIDTH } from '#lib/ui/notch';
	import { controlsState, dropTarget, moveTarget } from '#lib/ui/swatch-controls';
	import AddColorBubble from '#lib/components/palette/AddColorBubble.svelte';
	import SwatchSurface from '#lib/components/palette/SwatchSurface.svelte';
	import BasicContrastPill from '#lib/components/palette/BasicContrastPill.svelte';
	import ContrastView from '#lib/components/palette/ContrastView.svelte';
	import ShadesView from '#lib/components/palette/ShadesView.svelte';
	import SplitView from '#lib/components/palette/SplitView.svelte';
	import ColorPicker from '#lib/components/kit/ColorPicker.svelte';
	import ColorCode from '#lib/components/kit/ColorCode.svelte';
	import ColorName from '#lib/components/kit/ColorName.svelte';
	import GlassTooltip from '#lib/components/kit/GlassTooltip.svelte';
	import GlassTooltipGroup from '#lib/components/kit/GlassTooltipGroup.svelte';
	import IconButton from '#lib/components/kit/IconButton.svelte';
	import SwatchOverlay from '#lib/components/kit/SwatchOverlay.svelte';
	import type { GlassTooltipPayload } from '#lib/ui/tooltip';
	import type { ContrastSwatchView } from '#lib/palette/contrast';
	import type { ColorblindSplitView } from '#lib/palette/colorblind';
	import type { TweakPreviewView } from '#lib/palette/tweak';
	import {
		CONTRAST_DRAG_MIME,
		hasContrastDragType,
		type ContrastTarget
	} from '#lib/palette/contrast-selection';

	type Props = {
		hex: string;
		index: number;
		total: number;
		locked: boolean;
		disabled?: boolean;
		contrast?: ContrastSwatchView | null;
		contrastDrag?: 'out' | 'in' | null;
		contrastHint?: string | null;
		split?: ColorblindSplitView | null;
		tweak?: TweakPreviewView | null;
		contrastTargetDisabled?: boolean;
		onRemove: () => void;
		onToggleLock: () => void;
		onCopyHex: (hex: string) => void;
		onAdd: () => void;
		onMove: (from: number, to: number) => void;
		onHexChange: (hex: string) => void;
		onContrastSelect?: () => void;
		onContrastDragStart?: () => void;
		onContrastDragEnd?: () => void;
		onContrastTarget?: (target: ContrastTarget) => void;
		onContrastDragOver?: () => void;
		onContrastDragLeave?: () => void;
		onContrastDrop?: () => void;
		onContrastCancel?: () => void;
		colorFormat?: PickerColorFormat;
		onFormatChange?: (format: PickerColorFormat) => void;
		onCopyText?: (text: string) => void;
		shadeAnchor?: string | null;
		onShadeSelect?: (hex: string) => void;
	};

	let {
		hex,
		index,
		total,
		locked,
		disabled = false,
		contrast = null,
		contrastDrag = null,
		contrastHint = null,
		split = null,
		tweak = null,
		contrastTargetDisabled = false,
		onRemove,
		onToggleLock,
		onCopyHex,
		onAdd,
		onMove,
		onHexChange,
		onContrastSelect,
		onContrastDragStart,
		onContrastDragEnd,
		onContrastTarget,
		onContrastDragOver,
		onContrastDragLeave,
		onContrastDrop,
		onContrastCancel,
		colorFormat = 'hex',
		onFormatChange,
		onCopyText,
		shadeAnchor = null,
		onShadeSelect
	}: Props = $props();

	type PickerPhase = 'closed' | 'entering' | 'open' | 'leaving';

	let pickerOpen = $state(false);
	let pickerPhase = $state<PickerPhase>('closed');
	let pickerExitTimer: ReturnType<typeof setTimeout> | null = null;
	let pickerEnterFrame: number | null = null;
	let rootEl = $state<HTMLDivElement | null>(null);
	let editButton = $state<HTMLButtonElement | null>(null);
	let shadesButton = $state<HTMLButtonElement | null>(null);
	let pickerFrame = $state<HTMLDivElement | null>(null);
	let pickerCloseWrap = $state<HTMLElement | null>(null);
	let pickerWasOpen = false;
	let controlsExiting = $state(false);
	let controlsTransition = $state<'idle' | 'out' | 'in-arming' | 'in'>('idle');
	let xMorphActive = $state(false);
	let closeMorphPhase = $state<'idle' | 'measuring' | 'placed' | 'opening' | 'closing'>('idle');
	let closeOffset = $state({ x: 0, y: 0, scale: 1 });
	let controlsExitTimer: ReturnType<typeof setTimeout> | null = null;
	let controlsEnterFrame: number | null = null;
	let pendingSourceCenter: { x: number; y: number; width: number } | null = null;
	let controlsTooltipSuppressed = $state(false);
	// After a keyboard close, ignore hover events from a stationary pointer over the
	// returning Controls until it moves, so they cannot steal the restored Edit tooltip.
	let keyboardTooltipGuard = $state(false);
	let pointerSuppressOrigin = { x: 0, y: 0 };
	let lastPointerPosition = { x: 0, y: 0 };
	let keyboardCloseRefocus = false;
	let shadesOpen = $state(false);
	let isDragging = $state(false);
	let dropSide = $state<'before' | 'after' | null>(null);
	let hovered = $state(false);
	let focused = $state(false);
	let returningFocus = $state(false);
	let keyboardModality = true;

	const pickerContentId = $props.id();
	const shadesContentId = `${pickerContentId}-shades`;

	let hexLabel = $derived(formatHex(hex));
	let colourName = $derived(nearestColorName(hexLabel) ?? hexLabel.slice(1).toUpperCase());
	let isContrast = $derived(!disabled && contrast !== null);
	let isColorblindSplit = $derived(!disabled && !isContrast && split !== null);
	let isTweakSplit = $derived(!disabled && !isContrast && tweak !== null);
	let isSplit = $derived(isColorblindSplit || isTweakSplit);
	let splitPreviewHex = $derived(split?.simulatedHex ?? tweak?.previewHex ?? null);
	let isContrastDragOut = $derived(!disabled && !isContrast && !isSplit && contrastDrag === 'out');
	let isContrastDragIn = $derived(!disabled && !isContrast && !isSplit && contrastDrag === 'in');
	let isContrastDrag = $derived(isContrastDragOut || isContrastDragIn);
	let interactive = $derived(!disabled && !isContrast && !isContrastDrag);
	let isShades = $derived(interactive && shadesOpen);
	let contrastHintVisible = $derived(
		contrastHint !== null &&
			!disabled &&
			!isContrast &&
			!isSplit &&
			!isContrastDragOut &&
			!isShades &&
			!pickerOpen
	);
	let view = $derived(
		disabled
			? 'disabled'
			: isContrast
				? 'contrast'
				: isContrastDragOut
					? 'contrast-drag-out'
					: isContrastDragIn
						? 'contrast-drag-in'
						: isShades
							? 'shades'
							: isSplit
								? 'split'
								: 'default'
	);
	let active = $derived(
		interactive && (hovered || focused || returningFocus || isDragging || pickerOpen || shadesOpen)
	);
	let notchActive = $derived(
		isContrastDrag || (interactive && !shadesOpen && (hovered || focused || isDragging))
	);
	let notchWidth = $derived(isContrastDrag ? 49 : isSplit ? SPLIT_OUTER_NOTCH_WIDTH : 87);
	let controls = $derived(controlsState({ active, locked }));
	let controlsCollapsed = $derived(controls === 'locked-rest');
	let splitControlsOpen = $derived(isSplit && !pickerOpen && controls === 'open');
	let overlayTone = $derived(overlayToneFor(hex));
	let pickerFrameState = $derived(
		pickerPhase === 'entering' ? 'entering' : pickerPhase === 'leaving' ? 'leaving' : 'open'
	);
	let controlsTooltipBlocked = $derived(controlsTooltipSuppressed || pickerPhase === 'leaving');

	const controlsTether = Tooltip.createTether<GlassTooltipPayload>();
	const actionsTether = Tooltip.createTether<GlassTooltipPayload>();

	const controlButtonClass =
		'material-swatch-button relative grid shrink-0 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-scheme-ink';
	const actionButtonClass =
		'material-swatch-button relative grid shrink-0 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent';

	$effect(() => {
		if (isDragging && interactive) resetPickerImmediately();
	});

	$effect(() => {
		if (!interactive) {
			resetPickerImmediately();
			shadesOpen = false;
			isDragging = false;
			dropSide = null;
		}
	});

	let wasSplit = false;
	$effect(() => {
		const splitNow = isSplit;
		if (splitNow && !wasSplit) shadesOpen = false;
		wasSplit = splitNow;
	});

	let previousView: string | undefined = undefined;
	$effect(() => {
		const current = view;
		if (previousView !== undefined && previousView !== current) {
			resetPickerImmediately();
		}
		previousView = current;
	});

	$effect(() => {
		if (pickerOpen && !pickerWasOpen) {
			pickerWasOpen = true;
			void tick().then(() => {
				if (pickerOpen) pickerFrame?.focus();
			});
		} else if (!pickerOpen) {
			pickerWasOpen = false;
		}
	});

	$effect(() => {
		return () => {
			clearPickerEnterFrame();
			clearPickerExitTimer();
			clearControlsTimers();
		};
	});

	const POINTER_TOOLTIP_RELEASE_PX = 6;

	function pointerMovedFromOrigin(event: PointerEvent): boolean {
		return (
			Math.hypot(event.clientX - pointerSuppressOrigin.x, event.clientY - pointerSuppressOrigin.y) >
			POINTER_TOOLTIP_RELEASE_PX
		);
	}

	$effect(() => {
		if (!rootEl) return;
		const enter = (event: PointerEvent) => {
			hovered = true;
			lastPointerPosition = { x: event.clientX, y: event.clientY };
		};
		const move = (event: PointerEvent) => {
			lastPointerPosition = { x: event.clientX, y: event.clientY };
		};
		const leave = (event: PointerEvent) => {
			const next = event.relatedTarget as Node | null;
			if (!next || !rootEl?.contains(next)) hovered = false;
		};
		const guardRestoredHover = (event: PointerEvent) => {
			// Chromium emits hover events where the leaving frame unmounts under a
			// stationary pointer; keep them away from returning tooltip triggers.
			if (!keyboardTooltipGuard) return;
			const target = event.target;
			if (!(target instanceof Element) || !target.closest('.material-swatch-controls')) return;
			if (pointerMovedFromOrigin(event)) {
				keyboardTooltipGuard = false;
				return;
			}
			event.stopPropagation();
		};
		rootEl.addEventListener('pointerenter', enter);
		rootEl.addEventListener('pointermove', move, { passive: true });
		rootEl.addEventListener('pointerleave', leave);
		rootEl.addEventListener('pointerenter', guardRestoredHover, true);
		rootEl.addEventListener('pointerover', guardRestoredHover, true);
		rootEl.addEventListener('pointermove', guardRestoredHover, true);
		return () => {
			rootEl?.removeEventListener('pointerenter', enter);
			rootEl?.removeEventListener('pointermove', move);
			rootEl?.removeEventListener('pointerleave', leave);
			rootEl?.removeEventListener('pointerenter', guardRestoredHover, true);
			rootEl?.removeEventListener('pointerover', guardRestoredHover, true);
			rootEl?.removeEventListener('pointermove', guardRestoredHover, true);
		};
	});

	$effect(() => {
		if (!controlsTooltipSuppressed && !keyboardTooltipGuard) return;
		const clearOnPointerMove = (event: PointerEvent) => {
			if (!pointerMovedFromOrigin(event)) return;
			controlsTooltipSuppressed = false;
			keyboardTooltipGuard = false;
		};
		window.addEventListener('pointermove', clearOnPointerMove);
		return () => window.removeEventListener('pointermove', clearOnPointerMove);
	});

	function clearPickerEnterFrame() {
		if (pickerEnterFrame !== null) {
			cancelAnimationFrame(pickerEnterFrame);
			pickerEnterFrame = null;
		}
	}

	function clearPickerExitTimer() {
		if (pickerExitTimer !== null) {
			clearTimeout(pickerExitTimer);
			pickerExitTimer = null;
		}
	}

	function clearControlsExitTimer() {
		if (controlsExitTimer !== null) {
			clearTimeout(controlsExitTimer);
			controlsExitTimer = null;
		}
	}

	function clearControlsEnterFrame() {
		if (controlsEnterFrame !== null) {
			cancelAnimationFrame(controlsEnterFrame);
			controlsEnterFrame = null;
		}
	}

	function clearControlsTimers() {
		clearControlsExitTimer();
		clearControlsEnterFrame();
	}

	function translateOf(element: HTMLElement) {
		const value = getComputedStyle(element).translate;
		if (!value || value === 'none') return { x: 0, y: 0 };
		const parts = value.trim().split(/\s+/);
		return {
			x: Number.parseFloat(parts[0] ?? '0') || 0,
			y: Number.parseFloat(parts[1] ?? '0') || 0
		};
	}

	function closingCloseOffset(source: { x: number; y: number; width: number }, wrap: HTMLElement) {
		const rect = wrap.getBoundingClientRect();
		const own = translateOf(wrap);
		const baseCenterX = rect.left + rect.width / 2 - own.x;
		const baseCenterY = rect.top + rect.height / 2 - own.y;
		const frame = wrap.closest<HTMLElement>('[data-picker-frame]');
		const parentCurrentY = frame ? translateOf(frame).y : 0;
		const parentFinalY = frame ? -PICKER_FRAME_OFFSET_PX : 0;
		return {
			x: source.x - baseCenterX,
			y: source.y - baseCenterY + parentCurrentY - parentFinalY,
			scale: source.width / wrap.offsetWidth
		};
	}

	function restoreKeyboardTooltip() {
		void tick().then(() => {
			if (pickerOpen || controlsTooltipSuppressed || pickerPhase !== 'closed') return;
			if (!editButton || document.activeElement !== editButton) return;
			if (!editButton.matches(':focus-visible') || !editButton.id) return;
			controlsTether.open(editButton.id);
		});
	}

	function resetPickerMotionState() {
		controlsExiting = false;
		controlsTransition = 'idle';
		xMorphActive = false;
		closeMorphPhase = 'idle';
		closeOffset = { x: 0, y: 0, scale: 1 };
		pendingSourceCenter = null;
	}

	function resetPickerImmediately() {
		clearPickerEnterFrame();
		clearPickerExitTimer();
		clearControlsTimers();
		pickerOpen = false;
		pickerPhase = 'closed';
		controlsTooltipSuppressed = false;
		keyboardTooltipGuard = false;
		keyboardCloseRefocus = false;
		resetPickerMotionState();
	}

	function schedulePickerExit() {
		clearPickerExitTimer();
		pickerExitTimer = setTimeout(() => {
			pickerExitTimer = null;
			if (pickerPhase === 'leaving' && !pickerOpen) {
				pickerPhase = 'closed';
				resetPickerMotionState();
				const restoreTooltip = keyboardCloseRefocus;
				keyboardCloseRefocus = false;
				if (restoreTooltip) restoreKeyboardTooltip();
			}
		}, pickerFrameExitMs(false));
	}

	function startControlsExit() {
		clearControlsTimers();
		controlsExiting = true;
		controlsTransition = 'out';
		controlsExitTimer = setTimeout(() => {
			controlsExitTimer = null;
			if (pickerOpen) {
				controlsExiting = false;
				controlsTransition = 'idle';
			}
		}, MOTION_DURATION.pickerControls);
	}

	function startControlsReturn() {
		clearControlsTimers();
		controlsExiting = false;
		controlsTransition = 'in-arming';
		void tick().then(() => {
			if (pickerOpen || controlsTransition !== 'in-arming') return;
			void rootEl?.offsetHeight;
			controlsEnterFrame = requestAnimationFrame(() => {
				controlsEnterFrame = null;
				if (!pickerOpen && controlsTransition === 'in-arming') controlsTransition = 'in';
			});
		});
	}

	function openPicker() {
		if (pickerOpen) {
			shadesOpen = false;
			return;
		}
		clearPickerEnterFrame();
		clearPickerExitTimer();
		shadesOpen = false;
		controlsTether.close();
		controlsTooltipSuppressed = false;
		keyboardTooltipGuard = false;
		keyboardCloseRefocus = false;
		if (prefersReducedMotion()) {
			clearControlsTimers();
			pickerOpen = true;
			pickerPhase = 'open';
			resetPickerMotionState();
			return;
		}
		if (pickerPhase === 'leaving') {
			clearPickerExitTimer();
			pickerOpen = true;
			pickerPhase = 'open';
			startControlsExit();
			if (pickerCloseWrap && xMorphActive) {
				closeMorphPhase = 'opening';
				closeOffset = { x: 0, y: 0, scale: 1 };
			}
			return;
		}
		const removeEl = rootEl?.querySelector<HTMLElement>('[data-controls-role="remove"]');
		const sourceRect = removeEl?.getBoundingClientRect();
		pendingSourceCenter = sourceRect
			? {
					x: sourceRect.left + sourceRect.width / 2,
					y: sourceRect.top + sourceRect.height / 2,
					width: sourceRect.width
				}
			: null;
		xMorphActive = Boolean(pendingSourceCenter);
		closeOffset = { x: 0, y: 0, scale: 1 };
		closeMorphPhase = pendingSourceCenter ? 'measuring' : 'idle';
		startControlsExit();
		pickerOpen = true;
		pickerPhase = 'entering';
		void tick().then(async () => {
			if (pickerPhase !== 'entering' || !pickerOpen) return;
			const wrap = pickerCloseWrap;
			if (wrap && pendingSourceCenter) {
				const rect = wrap.getBoundingClientRect();
				closeOffset = {
					x: pendingSourceCenter.x - (rect.left + rect.width / 2),
					y: pendingSourceCenter.y - (rect.top + rect.height / 2),
					scale: pendingSourceCenter.width / wrap.offsetWidth
				};
				closeMorphPhase = 'placed';
				await tick();
				if (pickerPhase !== 'entering' || !pickerOpen) return;
				void wrap.offsetWidth;
			}
			pickerEnterFrame = requestAnimationFrame(() => {
				pickerEnterFrame = null;
				if (pickerPhase !== 'entering' || !pickerOpen) return;
				pickerPhase = 'open';
				if (wrap && pendingSourceCenter) {
					closeMorphPhase = 'opening';
					closeOffset = { x: 0, y: 0, scale: 1 };
				}
			});
		});
	}

	function closePicker(refocus = false, pointerPoint?: { x: number; y: number }) {
		clearPickerEnterFrame();
		pickerOpen = false;
		controlsTether.close();
		if (pointerPoint) {
			controlsTooltipSuppressed = true;
			pointerSuppressOrigin = pointerPoint;
		} else {
			controlsTooltipSuppressed = false;
		}
		keyboardCloseRefocus = refocus && !pointerPoint;
		keyboardTooltipGuard = keyboardCloseRefocus;
		if (keyboardCloseRefocus) pointerSuppressOrigin = { ...lastPointerPosition };
		if (pickerPhase === 'closed') {
			// Already settled; focus restoration still applies when requested.
			keyboardCloseRefocus = false;
			keyboardTooltipGuard = false;
		} else if (prefersReducedMotion()) {
			clearPickerExitTimer();
			clearControlsTimers();
			pickerPhase = 'closed';
			resetPickerMotionState();
			keyboardCloseRefocus = false;
		} else if (pickerPhase === 'entering' || pickerPhase === 'open') {
			pickerPhase = 'leaving';
			schedulePickerExit();
			startControlsReturn();
			if (xMorphActive) {
				void tick().then(() => {
					if (pickerOpen || pickerPhase !== 'leaving' || !xMorphActive) return;
					const wrap = pickerCloseWrap;
					const source = pendingSourceCenter;
					if (!wrap || !source) return;
					closeMorphPhase = 'closing';
					closeOffset = closingCloseOffset(source, wrap);
				});
			}
		}
		if (refocus) void tick().then(() => editButton?.focus());
	}

	function closePickerFromClick(event: MouseEvent) {
		closePicker(true, event.detail > 0 ? { x: event.clientX, y: event.clientY } : undefined);
	}

	function openShades() {
		resetPickerImmediately();
		shadesOpen = true;
		void tick().then(() => {
			if (!shadesOpen) return;
			const selectedRow = rootEl?.querySelector<HTMLButtonElement>(
				'[data-shade-row][data-selected="true"]'
			);
			selectedRow?.focus();
		});
	}

	function closeShades({ refocus = false }: { refocus?: boolean } = {}) {
		shadesOpen = false;
		if (!refocus || !keyboardModality) return;
		returningFocus = true;
		void tick().then(() => {
			shadesButton?.focus();
			if (keyboardModality && document.activeElement === shadesButton) focused = true;
			returningFocus = false;
		});
	}

	function togglePicker() {
		if (pickerOpen) closePicker();
		else openPicker();
	}

	const ESCAPE_OWNERS = 'input, textarea, select, [contenteditable="true"], [role="menu"]';

	function targetOwnsEscape(target: EventTarget | null): boolean {
		return target instanceof Element && target.closest(ESCAPE_OWNERS) !== null;
	}

	function cardKeydownCapture(event: KeyboardEvent) {
		keyboardModality = true;
		controlsTooltipSuppressed = false;
		keyboardTooltipGuard = false;
		if (event.key !== 'Escape') return;
		if (pickerOpen) {
			if (targetOwnsEscape(event.target)) return;
			event.preventDefault();
			event.stopPropagation();
			closePicker(true);
			return;
		}
		if (!shadesOpen) return;
		const active = document.activeElement;
		if (!rootEl || !active || !rootEl.contains(active)) return;
		if (targetOwnsEscape(event.target) || targetOwnsEscape(active)) return;
		if (active instanceof Element && active.closest('[role="dialog"], [role="menu"]')) return;
		event.preventDefault();
		event.stopPropagation();
		closeShades({ refocus: true });
	}

	function pickerKeydown(event: KeyboardEvent) {
		keyboardModality = true;
		controlsTooltipSuppressed = false;
		keyboardTooltipGuard = false;
		const target = document.activeElement;
		if (target instanceof Element && rootEl?.contains(target) && target.matches(':focus-visible')) {
			focused = true;
		}
		if (!pickerOpen || event.key !== 'Escape') return;
		if (targetOwnsEscape(event.target)) return;
		closePicker(true);
	}

	function outsidePointerdown(event: PointerEvent) {
		keyboardModality = false;
		focused = false;
		if (!pickerOpen) return;
		const target = event.target as Node | null;
		if (
			!target ||
			rootEl?.contains(target) ||
			pickerFrame?.contains(target) ||
			(target instanceof Element && target.closest('[role="menu"]'))
		)
			return;
		closePicker(false, { x: event.clientX, y: event.clientY });
	}

	function dragTriggerProps(props: Record<string, unknown>): Record<string, unknown> {
		// Tooltip triggers default to button attributes; the grip is a plain draggable handle.
		const rest = { ...props };
		delete rest.disabled;
		delete rest.type;
		delete rest.tabindex;
		return rest;
	}

	function startDrag(event: DragEvent) {
		event.dataTransfer?.setData('text/plain', String(index));
		if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
		isDragging = true;
		resetPickerImmediately();
	}

	function endDrag() {
		isDragging = false;
		dropSide = null;
	}

	function dragOver(event: DragEvent) {
		event.preventDefault();
		if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
		const box =
			event.currentTarget instanceof HTMLElement
				? event.currentTarget.getBoundingClientRect()
				: null;
		if (!box) return;
		dropSide = event.clientX > box.left + box.width / 2 ? 'after' : 'before';
	}

	function drop(event: DragEvent) {
		event.preventDefault();
		const from = Number(event.dataTransfer?.getData('text/plain'));
		const side = dropSide;
		dropSide = null;
		if (!Number.isInteger(from) || side === null) return;
		const target = dropTarget(index, side, from);
		if (target === null) return;
		onMove(from, target);
	}

	function gripKeys(event: KeyboardEvent) {
		if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
		event.preventDefault();
		const delta = event.key === 'ArrowLeft' ? -1 : 1;
		const target = moveTarget(index, delta, total);
		if (target !== index) onMove(index, target);
	}

	function isContrastDragEvent(event: DragEvent): boolean {
		const types = event.dataTransfer?.types;
		return types ? hasContrastDragType(Array.from(types)) : false;
	}

	function startContrastDrag(event: DragEvent) {
		event.dataTransfer?.setData('text/plain', String(index));
		event.dataTransfer?.setData(CONTRAST_DRAG_MIME, String(index));
		if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
		resetPickerImmediately();
		hovered = false;
		onContrastDragStart?.();
	}

	function endContrastDrag() {
		onContrastDragEnd?.();
	}

	function contrastButtonKeydown(event: KeyboardEvent) {
		if (event.key !== 'Enter' && event.key !== ' ') return;
		event.preventDefault();
		event.stopPropagation();
		if (event.repeat) return;
		onContrastSelect?.();
	}

	function handleDragOver(event: DragEvent) {
		if (isContrastDragEvent(event)) {
			if (isSplit) return;
			if (!isContrastDragOut) {
				event.preventDefault();
				if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
			}
			onContrastDragOver?.();
			return;
		}
		if (!interactive) return;
		dragOver(event);
	}

	function handleDragLeave(event: DragEvent) {
		if (isContrastDragEvent(event)) {
			if (isSplit) return;
			onContrastDragLeave?.();
			return;
		}
		if (!interactive) return;
		dropSide = null;
	}

	function handleDrop(event: DragEvent) {
		if (isContrastDragEvent(event)) {
			if (isSplit) return;
			if (isContrastDragOut) return;
			event.preventDefault();
			event.stopPropagation();
			onContrastDrop?.();
			return;
		}
		if (!interactive) return;
		drop(event);
	}
</script>

<svelte:window
	onkeydowncapture={cardKeydownCapture}
	onkeydown={pickerKeydown}
	onpointerdown={outsidePointerdown}
/>

{#snippet contrastHintBadge()}
	{#if contrastHintVisible}
		<span
			data-contrast-hint
			class="material-contrast-hint pointer-events-none absolute bottom-[calc(100%_+_12px)] left-1/2 z-40 grid aspect-square w-11 max-w-full -translate-x-1/2 place-items-center rounded-full font-mono text-[18px] leading-6 font-bold tabular-nums"
			aria-hidden="true"
		>
			{contrastHint}
		</span>
	{/if}
{/snippet}

<!-- svelte-ignore a11y_role_supports_aria_props -->
<div
	class={cn(
		'group/swatch relative min-w-0 flex-1 cursor-default',
		'rounded-[24px]',
		isDragging ? 'outline-2 outline-offset-[-6px] outline-white/90 outline-dashed' : ''
	)}
	style="background-color: {hexLabel}"
	role="listitem"
	data-view={view}
	data-contrast-drag={isContrastDragOut ? 'out' : isContrastDragIn ? 'in' : undefined}
	data-split-controls-open={splitControlsOpen ? 'true' : undefined}
	data-locked={locked ? 'true' : 'false'}
	data-shades-open={interactive && shadesOpen ? 'true' : undefined}
	data-picker-open={interactive && pickerOpen ? 'true' : undefined}
	data-picker-closing={interactive && pickerPhase === 'leaving' ? 'true' : undefined}
	aria-disabled={disabled ? 'true' : undefined}
	bind:this={rootEl}
	onfocusin={(event) => {
		focused =
			keyboardModality && event.target instanceof Element && event.target.matches(':focus-visible');
	}}
	onfocusout={() => {
		focused = false;
	}}
	ondragover={handleDragOver}
	ondragleave={handleDragLeave}
	ondrop={handleDrop}
>
	<div class="pointer-events-none absolute inset-0 bg-app-bg" aria-hidden="true"></div>
	<SwatchOverlay {hex} class="relative size-full">
		{#if isShades}
			<ShadesView
				id={shadesContentId}
				{hex}
				anchorHex={shadeAnchor}
				onSelect={(shadeHex: string) => {
					onShadeSelect?.(shadeHex);
					closeShades({ refocus: true });
				}}
				onExit={() => closeShades({ refocus: true })}
				class="size-full"
			/>
		{:else}
			<SwatchSurface
				{hex}
				splitHex={isSplit ? splitPreviewHex : null}
				splitPickerOpen={isSplit && pickerOpen}
				notchOpen={notchActive}
				{notchWidth}
				notchDepth={isSplit ? SPLIT_OUTER_NOTCH_DEPTH : 43}
				topRadius={24}
				bottomRadius={24}
				surfaceClass="motion-swatch-surface group-data-[view=disabled]/swatch:opacity-40"
				class="size-full"
			>
				{#if (interactive && (!pickerOpen || controlsExiting)) || isContrastDragOut}
					<div
						class="material-swatch-controls"
						data-controls-state={isContrastDragOut ? 'hidden' : controls}
						data-controls-picker-state={controlsTransition === 'idle'
							? undefined
							: controlsTransition}
						data-picker-x-hidden={xMorphActive ? 'true' : undefined}
						data-controls-inactive={isContrastDragOut ? 'true' : undefined}
						inert={isContrastDragOut || controlsTransition === 'out'}
						aria-hidden={isContrastDragOut ? 'true' : undefined}
					>
						<div
							class="material-swatch-controls-group"
							data-controls-group="before"
							inert={controlsCollapsed}
						>
							<GlassTooltip label={m.tool_remove()} tether={controlsTether}>
								{#snippet trigger(triggerProps)}
									<button
										{...triggerProps}
										type="button"
										class={controlButtonClass}
										data-controls-role="remove"
										inert={xMorphActive}
										aria-label={m.tool_remove()}
										onclick={onRemove}
									>
										<XIcon size={24} strokeWidth={2} aria-hidden="true" />
									</button>
								{/snippet}
							</GlassTooltip>
							<GlassTooltip label={m.tool_shades()} tether={controlsTether}>
								{#snippet trigger(triggerProps)}
									<button
										{...triggerProps}
										bind:this={shadesButton}
										type="button"
										class={controlButtonClass}
										data-controls-role="shades"
										aria-label={m.tool_shades()}
										aria-pressed={shadesOpen}
										aria-controls={shadesContentId}
										onclick={openShades}
									>
										<Rows3Icon size={24} strokeWidth={2} aria-hidden="true" />
									</button>
								{/snippet}
							</GlassTooltip>
						</div>

						<GlassTooltip label={locked ? m.tool_unlock() : m.tool_lock()} tether={controlsTether}>
							{#snippet trigger(triggerProps)}
								<button
									{...triggerProps}
									type="button"
									class={controlButtonClass}
									data-controls-role="lock"
									aria-label={locked ? m.tool_unlock() : m.tool_lock()}
									aria-pressed={locked}
									onclick={onToggleLock}
								>
									<span class="material-swatch-lock-icon" data-locked={locked ? 'true' : 'false'}>
										<LockOpenIcon size={24} strokeWidth={2} aria-hidden="true" data-glyph="open" />
										<LockIcon size={24} strokeWidth={2} aria-hidden="true" data-glyph="closed" />
									</span>
								</button>
							{/snippet}
						</GlassTooltip>

						<div
							class="material-swatch-controls-group"
							data-controls-group="after"
							inert={controlsCollapsed}
						>
							<GlassTooltip label={m.tool_edit()} tether={controlsTether}>
								{#snippet trigger(triggerProps)}
									<button
										{...triggerProps}
										bind:this={editButton}
										type="button"
										class={controlButtonClass}
										data-controls-role="edit"
										aria-label={m.tool_edit()}
										aria-expanded={pickerOpen}
										aria-controls={pickerContentId}
										onclick={togglePicker}
									>
										<SquarePenIcon size={24} strokeWidth={2} aria-hidden="true" />
									</button>
								{/snippet}
							</GlassTooltip>
						</div>
					</div>
				{/if}

				{#if isContrast && contrast}
					<ContrastView model={contrast} hex={hexLabel} {onCopyHex} {colourName} />
				{:else if isContrastDrag}
					<div
						class="relative flex size-full min-h-0 flex-col items-center justify-between py-[76px]"
					>
						{#if isContrastDragOut}
							<BasicContrastPill
								hex={hexLabel}
								disabled={contrastTargetDisabled}
								onTarget={(target: ContrastTarget) => onContrastTarget?.(target)}
							/>
						{:else}
							<span aria-hidden="true"></span>
						{/if}
						<div
							class="pointer-events-none relative flex w-full shrink-0 flex-col items-center gap-2"
						>
							{@render contrastHintBadge()}
							<ColorCode {hex} />
							<ColorName name={colourName} />
						</div>
					</div>
				{:else if isSplit}
					<div class="relative flex size-full min-h-0 flex-col items-center">
						{#if interactive && dropSide === 'before'}
							<span
								class="pointer-events-none absolute inset-y-0 left-0 z-[20] w-[3px] bg-app-accent"
							></span>
						{:else if interactive && dropSide === 'after'}
							<span
								class="pointer-events-none absolute inset-y-0 right-0 z-[20] w-[3px] bg-app-accent"
							></span>
						{/if}
						{#if isColorblindSplit && split}
							<SplitView kind="colorblind" model={split} {onCopyHex} />
						{:else if isTweakSplit && tweak}
							<SplitView kind="tweak" model={tweak} {onCopyHex} />
						{/if}
						{#if interactive && pickerPhase !== 'closed'}
							<div
								bind:this={pickerFrame}
								id={pickerContentId}
								class="material-picker-frame flex max-h-full min-h-0 w-full shrink flex-col items-center justify-center gap-2.5 px-6 outline-none"
								role="dialog"
								aria-label={m.picker_title()}
								tabindex="-1"
								data-picker-frame
								data-picker-state={pickerFrameState}
								inert={pickerPhase === 'leaving'}
								aria-hidden={pickerPhase === 'leaving' ? 'true' : undefined}
							>
								<ColorPicker
									value={hex}
									onchange={onHexChange}
									format={colorFormat}
									onformatchange={onFormatChange}
									tone={overlayTone}
									oncopy={onCopyText ?? onCopyHex}
								/>
							</div>
						{/if}
					</div>
				{:else}
					<div class="relative flex size-full min-h-0 flex-col items-center">
						{#if interactive && dropSide === 'before'}
							<span
								class="pointer-events-none absolute inset-y-0 left-0 z-[20] w-[3px] bg-app-accent"
							></span>
						{:else if interactive && dropSide === 'after'}
							<span
								class="pointer-events-none absolute inset-y-0 right-0 z-[20] w-[3px] bg-app-accent"
							></span>
						{/if}

						<div
							class="pointer-events-none flex size-full min-h-0 flex-col items-center justify-end gap-16 py-[76px]"
						>
							{#if interactive && pickerPhase !== 'closed'}
								<div
									bind:this={pickerFrame}
									id={pickerContentId}
									class="material-picker-frame flex max-h-full min-h-0 w-full shrink flex-col items-center justify-center gap-2.5 px-6 outline-none"
									role="dialog"
									aria-label={m.picker_title()}
									tabindex="-1"
									data-picker-frame
									data-picker-state={pickerFrameState}
									inert={pickerPhase === 'leaving'}
									aria-hidden={pickerPhase === 'leaving' ? 'true' : undefined}
								>
									<ColorPicker
										value={hex}
										onchange={onHexChange}
										format={colorFormat}
										onformatchange={onFormatChange}
										tone={overlayTone}
										oncopy={onCopyText ?? onCopyHex}
									/>
									<div
										bind:this={pickerCloseWrap}
										class="material-picker-close-wrap"
										data-picker-x-morph={closeMorphPhase}
										style="translate: {closeOffset.x}px {closeOffset.y}px; scale: {closeOffset.scale};"
										inert={!pickerOpen}
										aria-hidden={!pickerOpen ? 'true' : undefined}
									>
										<IconButton
											icon={XIcon}
											size="md"
											variant="glass"
											label={m.picker_close()}
											tooltipTether={controlsTether}
											class="material-picker-close pointer-events-auto text-scheme-ink"
											onclick={closePickerFromClick}
										/>
									</div>
								</div>
							{/if}

							<div
								class="pointer-events-none relative flex w-full shrink-0 flex-col items-center gap-2"
							>
								{@render contrastHintBadge()}
								{#if interactive}
									<GlassTooltip label={m.tool_copy_hex()}>
										{#snippet trigger(triggerProps)}
											<button
												{...triggerProps}
												type="button"
												class="pointer-events-auto rounded-color-code outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-scheme-ink"
												aria-label={m.copy_hex({ hex: hexLabel })}
												onclick={() => onCopyHex(hexLabel)}
											>
												<ColorCode {hex} />
											</button>
										{/snippet}
									</GlassTooltip>
								{:else}
									<ColorCode {hex} />
								{/if}
								{#if !isSplit}
									<ColorName name={colourName} />
								{/if}
							</div>
						</div>
					</div>
				{/if}
			</SwatchSurface>
		{/if}
	</SwatchOverlay>

	{#if isSplit && !pickerOpen && !isShades}
		<svg
			class="pointer-events-none absolute top-1/2 left-1/2 z-10 h-9 w-4 -translate-x-1/2 -translate-y-1/2 text-scheme-ink-muted"
			viewBox="0 0 16 36"
			width="16"
			height="36"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			aria-hidden="true"
			focusable="false"
		>
			<path d="M8 1V35M1 28L8 35L15 28" />
		</svg>
	{:else if isSplit && (pickerOpen || pickerPhase === 'leaving') && !isShades}
		<div class="absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2">
			<div
				bind:this={pickerCloseWrap}
				class="material-picker-close-wrap"
				data-picker-x-morph={closeMorphPhase}
				style="translate: {closeOffset.x}px {closeOffset.y}px; scale: {closeOffset.scale};"
				inert={!pickerOpen}
				aria-hidden={!pickerOpen ? 'true' : undefined}
			>
				<IconButton
					icon={XIcon}
					size="md"
					variant="glass"
					label={m.picker_close()}
					tooltipTether={controlsTether}
					class="material-picker-close text-scheme-ink"
					onclick={closePickerFromClick}
				/>
			</div>
		</div>
	{/if}

	{#if isContrastDrag}
		<div
			class="absolute top-0 left-1/2 z-30 flex h-9 w-9 -translate-x-1/2 motion-contrast-arrow-in items-center justify-center text-scheme-ink"
		>
			{#if isContrastDragOut}
				<GlassTooltip label={m.action_cancel()} tether={actionsTether}>
					{#snippet trigger(triggerProps)}
						<button
							{...triggerProps}
							type="button"
							class={actionButtonClass}
							data-size="sm"
							aria-label={m.action_cancel()}
							onclick={() => onContrastCancel?.()}
						>
							<ArrowUpIcon size={20} strokeWidth={2} aria-hidden="true" />
						</button>
					{/snippet}
				</GlassTooltip>
			{:else}
				<span class="grid size-9 place-items-center" aria-hidden="true">
					<ArrowDownIcon size={20} strokeWidth={2} aria-hidden="true" />
				</span>
			{/if}
		</div>
	{/if}

	{#if interactive || isContrastDragOut}
		<div
			class="material-swatch-actions absolute top-0 left-1/2 z-40 flex h-9 w-[87px] -translate-x-1/2 items-center gap-0 pl-2 text-scheme-ink group-data-[view=split]/swatch:w-9 group-data-[view=split]/swatch:pl-0"
			data-actions-state={isContrastDragOut ? 'out' : notchActive ? 'open' : 'closed'}
			inert={shadesOpen || isContrastDragOut}
			aria-hidden={isContrastDragOut ? 'true' : undefined}
		>
			<GlassTooltip label={m.tool_drag()} tether={actionsTether}>
				{#snippet trigger(triggerProps)}
					<div
						{...dragTriggerProps(triggerProps as Record<string, unknown>)}
						role="button"
						tabindex="0"
						class="material-swatch-actions-grip grid size-9 shrink-0 cursor-grab place-items-center rounded-full outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent data-[dragging=true]:cursor-grabbing"
						data-dragging={isDragging ? 'true' : undefined}
						aria-label={m.tool_drag()}
						aria-keyshortcuts="ArrowLeft ArrowRight"
						draggable="true"
						ondragstart={startDrag}
						ondragend={endDrag}
						onkeydown={gripKeys}
					>
						<GripIcon size={18} strokeWidth={2} aria-hidden="true" />
					</div>
				{/snippet}
			</GlassTooltip>
			{#if !isSplit}
				<GlassTooltip label={m.tool_contrast()} tether={actionsTether}>
					{#snippet trigger(triggerProps)}
						<button
							{...triggerProps}
							type="button"
							class={cn(actionButtonClass, 'material-swatch-actions-contrast')}
							data-size="sm"
							aria-label={m.tool_contrast()}
							aria-keyshortcuts="Shift+C"
							draggable="true"
							onclick={(event) => {
								if (event.detail === 0) onContrastSelect?.();
							}}
							onkeydown={contrastButtonKeydown}
							ondragstart={startContrastDrag}
							ondragend={endContrastDrag}
						>
							<ContrastIcon size={18} strokeWidth={2} aria-hidden="true" />
						</button>
					{/snippet}
				</GlassTooltip>
			{/if}
		</div>

		{#if !controlsTooltipBlocked}
			<GlassTooltipGroup tether={controlsTether} />
		{/if}
		<GlassTooltipGroup tether={actionsTether} />
	{/if}

	{#if interactive && !pickerOpen && pickerPhase === 'closed' && !isShades && index < total - 1}
		<AddColorBubble revealed={hovered} {onAdd} />
	{/if}
</div>
