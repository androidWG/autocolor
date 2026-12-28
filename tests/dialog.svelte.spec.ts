import { createRawSnippet } from 'svelte';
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

	it('renders neutral and danger confirms, optional description/confirm and extra content', async () => {
		const neutral = await render(Dialog, {
			open: true,
			title: 'Neutral dialog',
			cancelLabel: 'Cancel',
			confirmLabel: 'Confirm'
		});
		const neutralNode = document.querySelector('[role="dialog"]') as HTMLElement;
		expect(neutralNode.querySelector('.motion-dialog-body')).toBeNull();
		const neutralCancel = neutralNode.querySelector<HTMLElement>('button[data-action="cancel"]')!;
		const neutralConfirm = neutralNode.querySelector<HTMLElement>('button[data-action="confirm"]')!;
		expect(neutralCancel.dataset.tone).toBe('neutral');
		expect(neutralConfirm.dataset.tone).toBe('neutral');
		const neutralConfirmStyle = getComputedStyle(neutralConfirm);
		expect(neutralConfirmStyle.backgroundColor).toBe('rgba(255, 255, 255, 0.15)');
		expect(neutralConfirmStyle.color).toBe('rgb(25, 25, 25)');
		await neutral.unmount();

		const optional = await render(Dialog, {
			open: true,
			title: 'Optional dialog',
			cancelLabel: 'Close',
			children: createRawSnippet(() => ({
				render: () => '<p data-dialog-extra>Extra content</p>'
			}))
		});
		expect(document.querySelector('[data-dialog-extra]')?.textContent).toBe('Extra content');
		expect(document.querySelector('button[data-action="confirm"]')).toBeNull();
		expect(document.querySelectorAll('.motion-dialog-action')).toHaveLength(1);
		expect(document.querySelector('button[data-action="cancel"]')).not.toBeNull();
		await optional.unmount();
		await page.elementLocator(document.body).hover({ position: { x: 1, y: 1 } });

		await render(Dialog, {
			open: true,
			title: 'Danger dialog',
			description: 'Body copy',
			cancelLabel: 'Cancel',
			confirmLabel: 'Discard',
			confirmTone: 'danger'
		});
		const dangerConfirm = document.querySelector<HTMLElement>('button[data-action="confirm"]')!;
		expect(dangerConfirm.dataset.tone).toBe('danger');
		const confirmStyle = getComputedStyle(dangerConfirm);
		expect(confirmStyle.backgroundColor).toBe('rgb(198, 54, 47)');
		expect(confirmStyle.color).toBe('rgb(245, 245, 245)');
	});

	it('skips disabled actions in the focus trap and blocks their callbacks while Escape still closes', async () => {
		const onCancel = vi.fn();
		const onConfirm = vi.fn();
		const cancelScreen = await render(Dialog, {
			open: true,
			title: 'Disabled cancel',
			description: 'Body copy',
			cancelLabel: 'Cancel',
			confirmLabel: 'Confirm',
			cancelDisabled: true,
			onCancel,
			onConfirm
		});
		const cancelDialog = page.getByRole('dialog');
		const cancel = cancelScreen
			.getByRole('button', { name: 'Cancel' })
			.element() as HTMLButtonElement;
		const confirm = cancelScreen
			.getByRole('button', { name: 'Confirm' })
			.element() as HTMLButtonElement;
		expect(cancel.disabled).toBe(true);
		expect(confirm.disabled).toBe(false);
		await Promise.all(cancel.getAnimations().map((animation) => animation.finished));
		expect(getComputedStyle(cancel).opacity).toBe('0.4');
		expect(getComputedStyle(cancel).cursor).toBe('not-allowed');
		await vi.waitFor(() => expect(document.activeElement).toBe(confirm));
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(confirm);
		await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
		expect(document.activeElement).toBe(confirm);
		cancel.focus();
		expect(document.activeElement).toBe(confirm);
		cancel.click();
		cancel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		cancel.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
		expect(onCancel).not.toHaveBeenCalled();
		expect(onConfirm).not.toHaveBeenCalled();
		await expect.element(cancelDialog).toBeVisible();
		await expect.element(page.getByRole('button', { name: 'Confirm' })).toBeVisible();
		await page.getByRole('button', { name: 'Confirm' }).click();
		await expect.element(cancelDialog).not.toBeInTheDocument();
		expect(onConfirm).toHaveBeenCalledTimes(1);
		expect(onCancel).not.toHaveBeenCalled();
		await cancelScreen.unmount();

		const confirmCancel = vi.fn();
		const confirmConfirm = vi.fn();
		const confirmScreen = await render(Dialog, {
			open: true,
			title: 'Disabled confirm',
			cancelLabel: 'Cancel',
			confirmLabel: 'Confirm',
			confirmDisabled: true,
			onCancel: confirmCancel,
			onConfirm: confirmConfirm
		});
		const confirmDialog = page.getByRole('dialog');
		const enabledCancel = confirmScreen
			.getByRole('button', { name: 'Cancel' })
			.element() as HTMLButtonElement;
		const disabledConfirm = confirmScreen
			.getByRole('button', { name: 'Confirm' })
			.element() as HTMLButtonElement;
		expect(enabledCancel.disabled).toBe(false);
		expect(disabledConfirm.disabled).toBe(true);
		await vi.waitFor(() => expect(document.activeElement).toBe(enabledCancel));
		await userEvent.keyboard('{Tab}');
		expect(document.activeElement).toBe(enabledCancel);
		disabledConfirm.click();
		disabledConfirm.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
		expect(confirmConfirm).not.toHaveBeenCalled();
		expect(confirmCancel).not.toHaveBeenCalled();
		await expect.element(confirmDialog).toBeVisible();
		await userEvent.keyboard('{Escape}');
		await expect.element(confirmDialog).not.toBeInTheDocument();
		expect(confirmCancel).not.toHaveBeenCalled();
		expect(confirmConfirm).not.toHaveBeenCalled();
		await confirmScreen.unmount();
	});
});
