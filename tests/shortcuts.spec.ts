import { describe, expect, it } from 'vitest';
import { shortcutFor } from '#lib/browser/shortcuts';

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
});
