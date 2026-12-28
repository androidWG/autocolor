import type { ContrastSelection, ContrastTarget } from '../palette/contrast-selection';

export type ShortcutAction =
	| { type: 'regenerate' }
	| { type: 'toggle-lock'; index: number }
	| { type: 'lock-all' }
	| { type: 'unlock-all' }
	| { type: 'contrast-start' }
	| { type: 'contrast-pick'; index: number }
	| { type: 'contrast-target'; target: ContrastTarget }
	| { type: 'contrast-cancel' }
	| { type: 'tweak-cancel' }
	| { type: 'undo' }
	| { type: 'redo' };

const SUPPRESS_SELECTOR =
	'input, textarea, select, [contenteditable="true"], [role="menu"], [role="dialog"]';

export interface ShortcutInput {
	key: string;
	code: string;
	metaKey?: boolean;
	ctrlKey?: boolean;
	altKey?: boolean;
	shiftKey?: boolean;
	target?: { closest?: (selector: string) => Element | null } | null;
	slotCount: number;
	contrast?: ContrastSelection | null;
	tweakActive?: boolean;
}

function contrastDigitIndex(key: string): number | null {
	if (!/^\d$/.test(key)) return null;
	return key === '0' ? 9 : Number(key) - 1;
}

function isContrastAction(action: ShortcutAction): boolean {
	return action.type.startsWith('contrast-');
}

function paletteShortcutFor(input: ShortcutInput): ShortcutAction | null {
	if (input.code === 'Space' || input.key === ' ') return { type: 'regenerate' };
	if (/^\d$/.test(input.key)) {
		const index = Number(input.key) - 1;
		if (index >= 0 && index < input.slotCount) return { type: 'toggle-lock', index };
		return null;
	}
	const key = input.key.toLowerCase();
	if (key === 'l') return { type: 'lock-all' };
	if (key === 'u') return { type: 'unlock-all' };
	return null;
}

/**
 * Resolve a keyboard event into a palette or contrast-selection action.
 * Palette shortcuts never fire while typing in inputs, menus, or dialogs.
 * Ctrl/Cmd+Z undoes; Ctrl/Cmd+Shift+Z and Ctrl+Y redo. Digits and B/W belong
 * to contrast selection while it is active; all other palette shortcuts stay
 * suppressed until it ends or cancels. In Tweak mode palette shortcuts stay
 * live on committed state, contrast is suppressed, and Escape requests the
 * Tweak cancel/discard flow.
 */
export function shortcutFor(input: ShortcutInput): ShortcutAction | null {
	if (input.target?.closest?.(SUPPRESS_SELECTOR)) return null;
	const key = input.key.toLowerCase();
	const commandKey = Boolean(input.ctrlKey || input.metaKey);
	const undoChord = commandKey && !input.altKey && !input.shiftKey && key === 'z';
	const redoChord =
		!input.altKey &&
		((commandKey && Boolean(input.shiftKey) && key === 'z') ||
			(Boolean(input.ctrlKey) && !input.metaKey && !input.shiftKey && key === 'y'));
	if (undoChord || redoChord) {
		if (input.contrast && !input.tweakActive) return null;
		return { type: undoChord ? 'undo' : 'redo' };
	}
	if (input.metaKey || input.ctrlKey || input.altKey) return null;
	if (
		(input.code === 'Space' || input.key === ' ') &&
		input.target?.closest?.('[aria-haspopup="menu"]')
	)
		return null;

	if (input.tweakActive) {
		if (input.key === 'Escape') return { type: 'tweak-cancel' };
		if (input.shiftKey && input.key.toLowerCase() === 'c') return null;
		return paletteShortcutFor(input);
	}

	const selection = input.contrast ?? null;
	if (selection) {
		if (input.key === 'Escape') return { type: 'contrast-cancel' };
		const digitIndex = contrastDigitIndex(input.key);
		if (digitIndex !== null) {
			if (digitIndex < input.slotCount) return { type: 'contrast-pick', index: digitIndex };
			return null;
		}
		if (selection.phase === 'awaiting-target') {
			const key = input.key.toLowerCase();
			if (key === 'b') return { type: 'contrast-target', target: 'black' };
			if (key === 'w') return { type: 'contrast-target', target: 'white' };
		}
		return null;
	}

	if (input.shiftKey && input.key.toLowerCase() === 'c') return { type: 'contrast-start' };
	return paletteShortcutFor(input);
}

/** Handle a DOM keyboard event with `action` and report whether it was consumed. */
export function handleShortcutEvent(
	event: KeyboardEvent,
	slotCount: number,
	action: (resolved: ShortcutAction) => void,
	contrast: ContrastSelection | null = null,
	tweakActive = false
): boolean {
	const resolved = shortcutFor({
		key: event.key,
		code: event.code,
		metaKey: event.metaKey,
		ctrlKey: event.ctrlKey,
		altKey: event.altKey,
		shiftKey: event.shiftKey,
		target: event.target as Element | null,
		slotCount,
		contrast,
		tweakActive
	});
	if (!resolved) return false;
	if (
		resolved.type === 'regenerate' ||
		resolved.type === 'tweak-cancel' ||
		resolved.type === 'undo' ||
		resolved.type === 'redo' ||
		isContrastAction(resolved)
	)
		event.preventDefault();
	action(resolved);
	return true;
}
