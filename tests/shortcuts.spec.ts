import { describe, expect, it, vi } from 'vitest';
import { handleShortcutEvent, shortcutFor, type ShortcutInput } from '#lib/browser/shortcuts';

const SUPPRESSED_SELECTORS = [
	'input',
	'textarea',
	'select',
	'[contenteditable="true"]',
	'[role="menu"]',
	'[role="dialog"]'
] as const;

const targetFor = (selector: string) => ({
	closest: (query: string) => (query.includes(selector) ? ({} as Element) : null)
});

const menuTrigger = targetFor('[aria-haspopup="menu"]');

type SuppressionCase = Pick<
	ShortcutInput,
	'key' | 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'contrast' | 'tweakActive'
>;

function expectSuppressed(cases: readonly SuppressionCase[], base: Partial<ShortcutInput> = {}) {
	for (const selector of SUPPRESSED_SELECTORS) {
		for (const input of cases) {
			expect(
				shortcutFor({ slotCount: 5, ...base, ...input, target: targetFor(selector) }),
				`${input.key} in ${selector}`
			).toBeNull();
		}
	}
}

function keyEvent(
	key: string,
	code: string,
	overrides: Record<string, unknown> = {}
): KeyboardEvent {
	return {
		key,
		code,
		metaKey: false,
		ctrlKey: false,
		altKey: false,
		shiftKey: false,
		target: null,
		preventDefault: () => {},
		...overrides
	} as unknown as KeyboardEvent;
}

describe('tweak mode keyboard shortcuts', () => {
	it('maps Escape to tweak cancel while keeping palette shortcuts live on committed state', () => {
		expect(shortcutFor({ key: 'Escape', code: 'Escape', slotCount: 5, tweakActive: true })).toEqual(
			{ type: 'tweak-cancel' }
		);
		expect(shortcutFor({ key: ' ', code: 'Space', slotCount: 5, tweakActive: true })).toEqual({
			type: 'regenerate'
		});
		expect(shortcutFor({ key: '3', code: 'Digit3', slotCount: 5, tweakActive: true })).toEqual({
			type: 'toggle-lock',
			index: 2
		});
		expect(shortcutFor({ key: '9', code: 'Digit9', slotCount: 5, tweakActive: true })).toBeNull();
		expect(shortcutFor({ key: 'l', code: 'KeyL', slotCount: 5, tweakActive: true })).toEqual({
			type: 'lock-all'
		});
		expect(shortcutFor({ key: 'U', code: 'KeyU', slotCount: 5, tweakActive: true })).toEqual({
			type: 'unlock-all'
		});
	});

	it('suppresses Shift+C and never emits contrast actions while tweak is active', () => {
		expect(
			shortcutFor({
				key: 'C',
				code: 'KeyC',
				shiftKey: true,
				slotCount: 5,
				tweakActive: true
			})
		).toBeNull();
		const source = { phase: 'awaiting-target', sourceIndex: 1 } as const;
		expect(
			shortcutFor({ key: '2', code: 'Digit2', slotCount: 5, contrast: source, tweakActive: true })
		).toEqual({ type: 'toggle-lock', index: 1 });
		expect(
			shortcutFor({ key: 'b', code: 'KeyB', slotCount: 5, contrast: source, tweakActive: true })
		).toBeNull();
		expect(
			shortcutFor({
				key: 'Escape',
				code: 'Escape',
				slotCount: 5,
				contrast: source,
				tweakActive: true
			})
		).toEqual({ type: 'tweak-cancel' });
	});

	it('routes the optional tweak flag through handleShortcutEvent and prevents default', () => {
		const preventDefault = vi.fn();
		const action = vi.fn();
		const event = keyEvent('Escape', 'Escape', { preventDefault });
		expect(handleShortcutEvent(event, 5, action, null, true)).toBe(true);
		expect(action).toHaveBeenCalledWith({ type: 'tweak-cancel' });
		expect(preventDefault).toHaveBeenCalledOnce();
		// Existing callers omit the fifth argument and keep their non-tweak behavior.
		expect(handleShortcutEvent(event, 5, action)).toBe(false);

		const spacePreventDefault = vi.fn();
		const space = keyEvent(' ', 'Space', { preventDefault: spacePreventDefault });
		expect(handleShortcutEvent(space, 5, action, null, true)).toBe(true);
		expect(action).toHaveBeenLastCalledWith({ type: 'regenerate' });
		expect(spacePreventDefault).toHaveBeenCalledOnce();
	});

	it('keeps modifier, menu-space and input/menu/dialog suppression first', () => {
		expect(
			shortcutFor({
				key: 'Escape',
				code: 'Escape',
				slotCount: 5,
				tweakActive: true,
				ctrlKey: true
			})
		).toBeNull();
		expect(
			shortcutFor({
				key: ' ',
				code: 'Space',
				slotCount: 5,
				tweakActive: true,
				target: menuTrigger
			})
		).toBeNull();
		expectSuppressed(
			[
				{ key: 'Escape', code: 'Escape' },
				{ key: ' ', code: 'Space' },
				{ key: '2', code: 'Digit2' },
				{ key: 'C', code: 'KeyC', shiftKey: true }
			],
			{ tweakActive: true }
		);
	});
});

describe('palette keyboard shortcuts', () => {
	it('maps space, digits, L and U', () => {
		expect(shortcutFor({ key: ' ', code: 'Space', slotCount: 5 })).toEqual({ type: 'regenerate' });
		expect(shortcutFor({ key: '3', code: 'Digit3', slotCount: 5 })).toEqual({
			type: 'toggle-lock',
			index: 2
		});
		expect(shortcutFor({ key: '9', code: 'Digit9', slotCount: 5 })).toBeNull();
		expect(shortcutFor({ key: 'L', code: 'KeyL', slotCount: 5 })).toEqual({ type: 'lock-all' });
		expect(shortcutFor({ key: 'u', code: 'KeyU', slotCount: 5 })).toEqual({ type: 'unlock-all' });
		expect(shortcutFor({ key: 'x', code: 'KeyX', slotCount: 5 })).toBeNull();
	});

	it('ignores modified keystrokes', () => {
		expect(shortcutFor({ key: ' ', code: 'Space', slotCount: 5, metaKey: true })).toBeNull();
		expect(shortcutFor({ key: 'l', code: 'KeyL', slotCount: 5, ctrlKey: true })).toBeNull();
		expect(shortcutFor({ key: 'u', code: 'KeyU', slotCount: 5, altKey: true })).toBeNull();
	});

	it('lets Space activate a menu trigger without generating', () => {
		expect(shortcutFor({ key: ' ', code: 'Space', slotCount: 5, target: menuTrigger })).toBeNull();
	});

	it('suppresses shortcuts inside inputs, menus and dialogs', () => {
		expectSuppressed([{ key: ' ', code: 'Space' }]);
	});

	it('starts contrast selection with Shift+C only', () => {
		expect(shortcutFor({ key: 'C', code: 'KeyC', shiftKey: true, slotCount: 5 })).toEqual({
			type: 'contrast-start'
		});
		expect(shortcutFor({ key: 'c', code: 'KeyC', slotCount: 5 })).toBeNull();
		expect(
			shortcutFor({ key: 'C', code: 'KeyC', shiftKey: true, slotCount: 5, ctrlKey: true })
		).toBeNull();
		expect(
			shortcutFor({
				key: 'C',
				code: 'KeyC',
				shiftKey: true,
				slotCount: 5,
				target: targetFor('input')
			})
		).toBeNull();
	});

	it('picks contrast swatches with digits while selection is active', () => {
		const pending = { phase: 'awaiting-source' } as const;
		expect(shortcutFor({ key: '1', code: 'Digit1', slotCount: 5, contrast: pending })).toEqual({
			type: 'contrast-pick',
			index: 0
		});
		expect(shortcutFor({ key: '9', code: 'Digit9', slotCount: 10, contrast: pending })).toEqual({
			type: 'contrast-pick',
			index: 8
		});
		expect(shortcutFor({ key: '0', code: 'Digit0', slotCount: 10, contrast: pending })).toEqual({
			type: 'contrast-pick',
			index: 9
		});
		expect(shortcutFor({ key: '0', code: 'Digit0', slotCount: 5, contrast: pending })).toBeNull();
		expect(shortcutFor({ key: '6', code: 'Digit6', slotCount: 5, contrast: pending })).toBeNull();

		const source = { phase: 'awaiting-target', sourceIndex: 1 } as const;
		expect(shortcutFor({ key: '3', code: 'Digit3', slotCount: 5, contrast: source })).toEqual({
			type: 'contrast-pick',
			index: 2
		});
		expect(shortcutFor({ key: ' ', code: 'Space', slotCount: 5, contrast: source })).toBeNull();
		expect(shortcutFor({ key: 'l', code: 'KeyL', slotCount: 5, contrast: source })).toBeNull();
		expect(shortcutFor({ key: 'u', code: 'KeyU', slotCount: 5, contrast: source })).toBeNull();
		expect(
			shortcutFor({ key: 'C', code: 'KeyC', shiftKey: true, slotCount: 5, contrast: source })
		).toBeNull();
		expect(shortcutFor({ key: 'Escape', code: 'Escape', slotCount: 5, contrast: source })).toEqual({
			type: 'contrast-cancel'
		});
	});

	it('picks black and white targets with B and W once a source is picked', () => {
		const pending = { phase: 'awaiting-source' } as const;
		const source = { phase: 'awaiting-target', sourceIndex: 1 } as const;
		expect(shortcutFor({ key: 'b', code: 'KeyB', slotCount: 5, contrast: pending })).toBeNull();
		expect(shortcutFor({ key: 'w', code: 'KeyW', slotCount: 5, contrast: pending })).toBeNull();
		expect(shortcutFor({ key: 'b', code: 'KeyB', slotCount: 5, contrast: source })).toEqual({
			type: 'contrast-target',
			target: 'black'
		});
		expect(shortcutFor({ key: 'W', code: 'KeyW', slotCount: 5, contrast: source })).toEqual({
			type: 'contrast-target',
			target: 'white'
		});
	});

	it('keeps all contrast shortcuts suppressed inside inputs, menus and dialogs', () => {
		const source = { phase: 'awaiting-target', sourceIndex: 1 } as const;
		expectSuppressed([
			{ key: 'Escape', code: 'Escape', contrast: source },
			{ key: '2', code: 'Digit2', contrast: source },
			{ key: 'b', code: 'KeyB', contrast: source },
			{ key: 'C', code: 'KeyC', shiftKey: true }
		]);
	});
});

describe('undo and redo keyboard shortcuts', () => {
	it('maps Ctrl/Cmd+Z to undo and Ctrl/Cmd+Shift+Z or Ctrl+Y to redo', () => {
		expect(shortcutFor({ key: 'z', code: 'KeyZ', slotCount: 5, ctrlKey: true })).toEqual({
			type: 'undo'
		});
		expect(shortcutFor({ key: 'z', code: 'KeyZ', slotCount: 5, metaKey: true })).toEqual({
			type: 'undo'
		});
		expect(shortcutFor({ key: 'Z', code: 'KeyZ', slotCount: 5, ctrlKey: true })).toEqual({
			type: 'undo'
		});
		expect(
			shortcutFor({ key: 'z', code: 'KeyZ', slotCount: 5, ctrlKey: true, tweakActive: true })
		).toEqual({ type: 'undo' });
		expect(
			shortcutFor({
				key: 'z',
				code: 'KeyZ',
				slotCount: 5,
				ctrlKey: true,
				shiftKey: true
			})
		).toEqual({ type: 'redo' });
		expect(
			shortcutFor({
				key: 'z',
				code: 'KeyZ',
				slotCount: 5,
				metaKey: true,
				shiftKey: true
			})
		).toEqual({ type: 'redo' });
		expect(
			shortcutFor({
				key: 'Z',
				code: 'KeyZ',
				slotCount: 5,
				metaKey: true,
				shiftKey: true,
				tweakActive: true
			})
		).toEqual({ type: 'redo' });
		expect(shortcutFor({ key: 'y', code: 'KeyY', slotCount: 5, ctrlKey: true })).toEqual({
			type: 'redo'
		});
		expect(
			shortcutFor({ key: 'Y', code: 'KeyY', slotCount: 5, ctrlKey: true, tweakActive: true })
		).toEqual({ type: 'redo' });
		for (const chord of [
			{ key: 'z', code: 'KeyZ', ctrlKey: true, altKey: true },
			{ key: 'z', code: 'KeyZ', metaKey: true, altKey: true },
			{ key: 'z', code: 'KeyZ', ctrlKey: true, altKey: true, shiftKey: true },
			{ key: 'y', code: 'KeyY', ctrlKey: true, shiftKey: true },
			{ key: 'y', code: 'KeyY', ctrlKey: true, altKey: true },
			{ key: 'y', code: 'KeyY', metaKey: true },
			{ key: 'z', code: 'KeyZ' },
			{ key: 'Z', code: 'KeyZ', shiftKey: true },
			{ key: 'y', code: 'KeyY' }
		]) {
			expect(shortcutFor({ slotCount: 5, ...chord })).toBeNull();
		}
	});

	it('preserves native undo/redo inside inputs, menus, dialogs and while contrast selection is active', () => {
		expectSuppressed([
			{ key: 'z', code: 'KeyZ', ctrlKey: true },
			{ key: 'z', code: 'KeyZ', metaKey: true },
			{ key: 'z', code: 'KeyZ', ctrlKey: true, shiftKey: true },
			{ key: 'z', code: 'KeyZ', metaKey: true, shiftKey: true },
			{ key: 'y', code: 'KeyY', ctrlKey: true }
		]);
		const source = { phase: 'awaiting-target', sourceIndex: 1 } as const;
		expect(
			shortcutFor({ key: 'z', code: 'KeyZ', slotCount: 5, ctrlKey: true, contrast: source })
		).toBeNull();
		expect(
			shortcutFor({
				key: 'z',
				code: 'KeyZ',
				slotCount: 5,
				metaKey: true,
				shiftKey: true,
				contrast: source
			})
		).toBeNull();
		expect(
			shortcutFor({ key: 'y', code: 'KeyY', slotCount: 5, ctrlKey: true, contrast: source })
		).toBeNull();
	});

	it('routes undo and redo through handleShortcutEvent and prevents default', () => {
		const action = vi.fn();
		const undoPrevent = vi.fn();
		const undoEvent = keyEvent('z', 'KeyZ', { ctrlKey: true, preventDefault: undoPrevent });
		expect(handleShortcutEvent(undoEvent, 5, action)).toBe(true);
		expect(action).toHaveBeenLastCalledWith({ type: 'undo' });
		expect(undoPrevent).toHaveBeenCalledOnce();

		const shiftPrevent = vi.fn();
		const shiftEvent = keyEvent('z', 'KeyZ', {
			metaKey: true,
			shiftKey: true,
			preventDefault: shiftPrevent
		});
		expect(handleShortcutEvent(shiftEvent, 5, action)).toBe(true);
		expect(action).toHaveBeenLastCalledWith({ type: 'redo' });
		expect(shiftPrevent).toHaveBeenCalledOnce();

		const yPrevent = vi.fn();
		const yEvent = keyEvent('y', 'KeyY', { ctrlKey: true, preventDefault: yPrevent });
		expect(handleShortcutEvent(yEvent, 5, action)).toBe(true);
		expect(action).toHaveBeenLastCalledWith({ type: 'redo' });
		expect(yPrevent).toHaveBeenCalledOnce();
	});
});
