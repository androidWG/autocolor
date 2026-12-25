import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Dialog from '#lib/components/kit/Dialog.svelte';
import '../src/routes/layout.css';

describe('Dialog', () => {
	it('opens with data-state, links title/description, traps focus inside, and closes on Escape', async () => {
		const screen = await render(Dialog, {
			open: true,
			title: 'Test dialog',
			description: 'Body copy',
			cancelLabel: 'Cancel',
			confirmLabel: 'Confirm'
		});

		const dialog = page.getByRole('dialog');
		await expect.element(dialog).toBeVisible();
		await expect.element(page.getByText('Test dialog')).toBeVisible();

		const node = document.querySelector('[role="dialog"]') as HTMLElement;
		expect(getComputedStyle(node).position).toBe('fixed');
		const box = node.getBoundingClientRect();
		expect(box.width).toBeGreaterThan(0);
		expect(box.height).toBeGreaterThan(0);
		const body = node.querySelector('.motion-dialog-body');
		expect(body?.getAttribute('data-state')).toBe('open');
		const actions = node.querySelectorAll('.motion-dialog-action');
		expect(actions).toHaveLength(2);
		expect(actions[0]?.getAttribute('data-action')).toBe('cancel');
		expect(actions[1]?.getAttribute('data-action')).toBe('confirm');
		for (const action of actions) expect(action.getAttribute('data-state')).toBe('open');

		const cancelStyle = getComputedStyle(actions[0]);
		const confirmStyle = getComputedStyle(actions[1]);
		expect(cancelStyle.getPropertyValue('--motion-action-in-delay')).toBe('100ms');
		expect(confirmStyle.getPropertyValue('--motion-action-in-delay')).toBe('0ms');

		const title = screen.getByText('Test dialog').element();
		const description = screen.getByText('Body copy').element();
		expect(title.id).not.toBe('');
		expect(node.getAttribute('aria-labelledby')).toBe(title.id);
		expect(description.id).not.toBe('');
		expect(node.getAttribute('aria-describedby')).toBe(description.id);

		const buttons = Array.from(node.querySelectorAll('button'));
		await vi.waitFor(() => {
			expect(document.activeElement).toBe(buttons[0]);
		});
		buttons[1].focus();
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(buttons[0]);
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(document.activeElement).toBe(buttons[1]);

		await userEvent.keyboard('{Escape}');
		await expect.element(dialog).not.toBeInTheDocument();
	});

	it('closes through confirm and cancel callbacks', async () => {
		const confirmCancel = vi.fn();
		const confirm = vi.fn();
		const confirmScreen = await render(Dialog, {
			open: true,
			title: 'Confirm action',
			cancelLabel: 'Cancel',
			confirmLabel: 'Confirm',
			onCancel: confirmCancel,
			onConfirm: confirm
		});
		await page.getByRole('button', { name: 'Confirm' }).click();
		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		expect(confirm).toHaveBeenCalledTimes(1);
		expect(confirmCancel).not.toHaveBeenCalled();
		await confirmScreen.unmount();

		const cancelConfirm = vi.fn();
		const cancel = vi.fn();
		const cancelScreen = await render(Dialog, {
			open: true,
			title: 'Confirm action',
			cancelLabel: 'Cancel',
			confirmLabel: 'Confirm',
			onCancel: cancel,
			onConfirm: cancelConfirm
		});
		await page.getByRole('button', { name: 'Cancel' }).click();
		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		expect(cancel).toHaveBeenCalledTimes(1);
		expect(cancelConfirm).not.toHaveBeenCalled();
		await cancelScreen.unmount();
	});
});
