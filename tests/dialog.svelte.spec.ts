import { describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import Dialog from '#lib/components/kit/Dialog.svelte';
import '../src/routes/layout.css';

describe('Dialog', () => {
	it('opens with data-state, moves focus inside, and closes on Escape', async () => {
		await render(Dialog, {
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

		await vi.waitFor(() => {
			expect(node.contains(document.activeElement)).toBe(true);
		});

		await userEvent.keyboard('{Escape}');
		await expect.element(dialog).not.toBeInTheDocument();
	});

	it('closes through cancel and confirm callbacks', async () => {
		let cancelled = 0;
		await render(Dialog, {
			open: true,
			title: 'Confirm action',
			cancelLabel: 'Cancel',
			confirmLabel: 'Confirm',
			onCancel: () => {
				cancelled += 1;
			}
		});
		await page.getByRole('button', { name: 'Cancel' }).click();
		await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
		expect(cancelled).toBe(1);
	});
});
