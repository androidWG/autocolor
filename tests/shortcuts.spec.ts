import { describe, expect, it, vi } from 'vitest';
import { handleShortcutEvent, shortcutFor } from '#lib/browser/shortcuts';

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
		const event = {
			key: 'Escape',
			code: 'Escape',
			metaKey: false,
			ctrlKey: false,
			altKey: false,
			shiftKey: false,
			target: null,
			preventDefault
		} as unknown as KeyboardEvent;
		const action = vi.fn();
		expect(handleShortcutEvent(event, 5, action, null, true)).toBe(true);
		expect(action).toHaveBeenCalledWith({ type: 'tweak-cancel' });
		expect(preventDefault).toHaveBeenCalledOnce();
		// Existing callers omit the fifth argument and keep their non-tweak behavior.
		expect(handleShortcutEvent(event, 5, action)).toBe(false);

		const spacePreventDefault = vi.fn();
		const space = {
			...event,
			key: ' ',
			code: 'Space',
			preventDefault: spacePreventDefault
		} as unknown as KeyboardEvent;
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
		const menuTrigger = {
			closest: (query: string) => (query === '[aria-haspopup="menu"]' ? ({} as Element) : null)
		};
		expect(
			shortcutFor({
				key: ' ',
				code: 'Space',
				slotCount: 5,
				tweakActive: true,
				target: menuTrigger
			})
		).toBeNull();
		const targetFor = (selector: string) => ({
			closest: (query: string) => (query.includes(selector) ? ({} as Element) : null)
		});
		for (const selector of [
			'input',
			'textarea',
			'select',
			'[contenteditable="true"]',
			'[role="menu"]',
			'[role="dialog"]'
		]) {
			for (const input of [
				{ key: 'Escape', code: 'Escape' },
				{ key: ' ', code: 'Space' },
				{ key: '2', code: 'Digit2' },
				{ key: 'C', code: 'KeyC', shiftKey: true }
			] as const) {
				expect(
					shortcutFor({ ...input, slotCount: 5, tweakActive: true, target: targetFor(selector) })
				).toBeNull();
			}
		}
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
		const target = {
			closest: (query: string) => (query === '[aria-haspopup="menu"]' ? ({} as Element) : null)
		};
		expect(shortcutFor({ key: ' ', code: 'Space', slotCount: 5, target })).toBeNull();
	});

	it('suppresses shortcuts inside inputs, menus and dialogs', () => {
		const targetFor = (selector: string) => ({
			closest: (query: string) => (query.includes(selector) ? ({} as Element) : null)
		});
		for (const selector of [
			'input',
			'textarea',
			'select',
			'[contenteditable="true"]',
			'[role="menu"]',
			'[role="dialog"]'
		]) {
			expect(
				shortcutFor({ key: ' ', code: 'Space', slotCount: 5, target: targetFor(selector) })
			).toBeNull();
		}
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
				target: {
					closest: (query: string) => (query.includes('input') ? ({} as Element) : null)
				}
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
		const targetFor = (selector: string) => ({
			closest: (query: string) => (query.includes(selector) ? ({} as Element) : null)
		});
		const source = { phase: 'awaiting-target', sourceIndex: 1 } as const;
		for (const selector of [
			'input',
			'textarea',
			'select',
			'[contenteditable="true"]',
			'[role="menu"]',
			'[role="dialog"]'
		]) {
			for (const input of [
				{ key: 'Escape', code: 'Escape', contrast: source },
				{ key: '2', code: 'Digit2', contrast: source },
				{ key: 'b', code: 'KeyB', contrast: source },
				{ key: 'C', code: 'KeyC', shiftKey: true }
			] as const) {
				expect(shortcutFor({ ...input, slotCount: 5, target: targetFor(selector) })).toBeNull();
			}
		}
	});
});

describe('undo keyboard shortcut', () => {
	it('maps Ctrl+Z and Cmd+Z only to undo', () => {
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
		).toBeNull();
		expect(
			shortcutFor({ key: 'z', code: 'KeyZ', slotCount: 5, ctrlKey: true, altKey: true })
		).toBeNull();
		expect(
			shortcutFor({ key: 'z', code: 'KeyZ', slotCount: 5, metaKey: true, shiftKey: true })
		).toBeNull();
		expect(shortcutFor({ key: 'z', code: 'KeyZ', slotCount: 5 })).toBeNull();
	});

	it('preserves native undo inside inputs, menus, dialogs and while contrast selection is active', () => {
		const targetFor = (selector: string) =>
			({
				closest: (query: string) => (query.includes(selector) ? ({} as Element) : null)
			}) as Element;
		for (const selector of [
			'input',
			'textarea',
			'select',
			'[contenteditable="true"]',
			'[role="menu"]',
			'[role="dialog"]'
		]) {
			expect(
				shortcutFor({
					key: 'z',
					code: 'KeyZ',
					slotCount: 5,
					ctrlKey: true,
					target: targetFor(selector)
				})
			).toBeNull();
			expect(
				shortcutFor({
					key: 'z',
					code: 'KeyZ',
					slotCount: 5,
					metaKey: true,
					target: targetFor(selector)
				})
			).toBeNull();
		}
		const source = { phase: 'awaiting-target', sourceIndex: 1 } as const;
		expect(
			shortcutFor({ key: 'z', code: 'KeyZ', slotCount: 5, ctrlKey: true, contrast: source })
		).toBeNull();
	});

	it('routes undo through handleShortcutEvent and prevents default', () => {
		const preventDefault = vi.fn();
		const action = vi.fn();
		const event = {
			key: 'z',
			code: 'KeyZ',
			metaKey: false,
			ctrlKey: true,
			altKey: false,
			shiftKey: false,
			target: null,
			preventDefault
		} as unknown as KeyboardEvent;
		expect(handleShortcutEvent(event, 5, action)).toBe(true);
		expect(action).toHaveBeenCalledWith({ type: 'undo' });
		expect(preventDefault).toHaveBeenCalledOnce();
	});
});
