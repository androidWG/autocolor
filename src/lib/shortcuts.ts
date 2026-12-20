export type ShortcutAction =
	| { type: 'regenerate' }
	| { type: 'toggle-lock'; index: number }
	| { type: 'lock-all' }
	| { type: 'unlock-all' };

const SUPPRESS_SELECTOR =
	'input, textarea, select, [contenteditable="true"], [role="menu"], [role="dialog"]';

export interface ShortcutInput {
	key: string;
	code: string;
	metaKey?: boolean;
	ctrlKey?: boolean;
	altKey?: boolean;
	target?: { closest?: (selector: string) => Element | null } | null;
	slotCount: number;
}

/**
 * Resolve a keyboard event into a palette action. Shortcuts never fire with
 * modifiers or while typing in inputs, menus, or dialogs.
 */
export function shortcutFor(input: ShortcutInput): ShortcutAction | null {
	if (input.metaKey || input.ctrlKey || input.altKey) return null;
	if (input.target?.closest?.(SUPPRESS_SELECTOR)) return null;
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

/** Handle a DOM keyboard event with `action` and report whether it was consumed. */
export function handleShortcutEvent(
	event: KeyboardEvent,
	slotCount: number,
	action: (resolved: ShortcutAction) => void
): boolean {
	const resolved = shortcutFor({
		key: event.key,
		code: event.code,
		metaKey: event.metaKey,
		ctrlKey: event.ctrlKey,
		altKey: event.altKey,
		target: event.target as Element | null,
		slotCount
	});
	if (!resolved) return false;
	if (resolved.type === 'regenerate') event.preventDefault();
	action(resolved);
	return true;
}
