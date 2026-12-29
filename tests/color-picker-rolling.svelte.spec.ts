import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ColorPickerHarness from './helpers/ColorPickerHarness.svelte';
import '../src/routes/layout.css';

async function waitForReady(): Promise<void> {
	await document.fonts.ready;
	await tick();
	await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
	await tick();
	await tick();
}

function partsOf(container: HTMLElement) {
	const card = container.querySelector<HTMLElement>('.material-picker-card')!;
	const input = card.querySelector<HTMLInputElement>('input[aria-label="Hex value"]')!;
	const root = card.querySelector<HTMLElement>('.rolling-number')!;
	const overlay = root.closest<HTMLElement>('span[aria-hidden="true"]')!;
	return { card, input, root, overlay };
}

async function settle(root: HTMLElement): Promise<void> {
	await expect.poll(() => root.dataset.rollingState, { timeout: 2000 }).toBe('resting');
}

function recordTransitions(root: HTMLElement): { states: string[]; stop: () => void } {
	const states: string[] = [];
	const observer = new MutationObserver(() => {
		states.push(root.dataset.rollingState ?? '');
	});
	observer.observe(root, { attributes: true, attributeFilter: ['data-rolling-state'] });
	return { states, stop: () => observer.disconnect() };
}

describe('ColorPicker rolling hex readout', () => {
	it('rests on the editable input at mount with the overlay hidden', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const { card, input, root, overlay } = partsOf(screen.container);
		await waitForReady();
		expect(root.dataset.rollingState).toBe('resting');
		expect(root.dataset.rollingMode).toBe('scramble');
		expect(input.value).toBe('2274A5');
		expect(getComputedStyle(input).color).toBe('rgb(245, 245, 245)');
		expect(getComputedStyle(overlay).visibility).toBe('hidden');
		expect(getComputedStyle(overlay).pointerEvents).toBe('none');
		expect(overlay.getAttribute('aria-hidden')).toBe('true');
		expect(card.querySelectorAll('canvas').length).toBe(1);
		expect(card.querySelector('canvas')!.getAttribute('aria-hidden')).toBe('true');
		expect(screen.getByLabelText('Hex value').element()).toBe(input);
		expect(card.querySelectorAll('input[aria-label="Hex value"]')).toHaveLength(1);
	});

	it('rolls unfocused external changes in the overlay while the input stays editable and fixed', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const { input, root, overlay } = partsOf(screen.container);
		await waitForReady();
		const inputBox = input.getBoundingClientRect();
		const overlayText = root.querySelector<HTMLElement>('.rolling-number-text')!;
		expect(overlayText.textContent).toBe('2274A5');

		await screen.rerender({ value: '00ff00' });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(input.value).toBe('00FF00');
		expect(overlayText.textContent).toBe('00FF00');
		expect(getComputedStyle(overlay).visibility).toBe('visible');
		expect(getComputedStyle(input).color).toBe('rgba(0, 0, 0, 0)');
		expect(input.classList.contains('text-transparent')).toBe(true);
		expect(input.classList.contains('caret-transparent')).toBe(true);
		expect(input.disabled).toBe(false);
		expect(input.readOnly).toBe(false);
		expect(getComputedStyle(input).pointerEvents).not.toBe('none');
		expect(input.getAttribute('aria-hidden')).toBeNull();
		expect(input.getBoundingClientRect()).toMatchObject({
			left: inputBox.left,
			top: inputBox.top,
			width: inputBox.width,
			height: inputBox.height
		});
		expect(screen.getByLabelText('Hex value').element()).toBe(input);

		await settle(root);
		expect(root.dataset.rollingState).toBe('resting');
		expect(getComputedStyle(overlay).visibility).toBe('hidden');
		expect(getComputedStyle(input).color).not.toBe('rgba(0, 0, 0, 0)');
		expect(input.classList.contains('text-transparent')).toBe(false);
		expect(input.classList.contains('caret-transparent')).toBe(false);
		expect(input.value).toBe('00FF00');
		expect(overlayText.textContent).toBe('00FF00');
		expect(input.getBoundingClientRect()).toMatchObject({
			left: inputBox.left,
			top: inputBox.top,
			width: inputBox.width,
			height: inputBox.height
		});
	});

	it('never rolls during focused typing, commits or blur, and only rolls after blur', async () => {
		const onchange = vi.fn();
		const screen = await render(ColorPickerHarness, { value: '2274a5', onchange });
		const { input, root, overlay } = partsOf(screen.container);
		await waitForReady();
		const recorder = recordTransitions(root);
		try {
			const field = screen.getByLabelText('Hex value');
			await field.click();
			expect(document.activeElement).toBe(input);
			await field.fill('12');
			expect(input.value).toBe('12');
			expect(input.getAttribute('aria-invalid')).toBe('true');
			expect(root.dataset.rollingState).toBe('resting');
			expect(getComputedStyle(overlay).visibility).toBe('hidden');
			expect(getComputedStyle(input).color).not.toBe('rgba(0, 0, 0, 0)');

			input.blur();
			await tick();
			expect(input.value).toBe('2274A5');
			expect(input.getAttribute('aria-invalid')).toBe('false');
			expect(root.dataset.rollingState).toBe('resting');

			await field.click();
			await field.fill('aabbcc');
			expect(onchange).toHaveBeenLastCalledWith('aabbcc');
			expect(input.value).toBe('aabbcc');
			expect(root.dataset.rollingState).toBe('resting');
			expect(getComputedStyle(overlay).visibility).toBe('hidden');
			expect(recorder.states).toEqual([]);

			input.blur();
			await tick();
			expect(input.value).toBe('AABBCC');
			expect(root.dataset.rollingState).toBe('resting');
			expect(getComputedStyle(overlay).visibility).toBe('hidden');
			expect(getComputedStyle(input).color).not.toBe('rgba(0, 0, 0, 0)');
			expect(recorder.states).toEqual([]);

			await screen.rerender({ value: '123456', onchange });
			await tick();
			expect(root.dataset.rollingState).toBe('moving');
			expect(input.value).toBe('123456');
			await settle(root);
			expect(recorder.states).toEqual(['moving', 'resting']);
			expect(getComputedStyle(overlay).visibility).toBe('hidden');
			expect(onchange).toHaveBeenLastCalledWith('aabbcc');
		} finally {
			recorder.stop();
		}
	});

	it('snaps a roll when the unfocused field is clicked mid-roll and keeps focus on the input', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const { input, root, overlay } = partsOf(screen.container);
		await waitForReady();
		const recorder = recordTransitions(root);
		try {
			await screen.rerender({ value: '00ff00' });
			await tick();
			expect(root.dataset.rollingState).toBe('moving');
			const field = screen.getByLabelText('Hex value');
			await field.click();
			await tick();
			expect(document.activeElement).toBe(input);
			expect(root.dataset.rollingState).toBe('resting');
			expect(getComputedStyle(overlay).visibility).toBe('hidden');
			expect(getComputedStyle(input).color).not.toBe('rgba(0, 0, 0, 0)');
			expect(input.value).toBe('00FF00');
			expect(recorder.states).toEqual(['moving', 'resting']);
			expect(input.getAttribute('aria-invalid')).toBe('false');
		} finally {
			recorder.stop();
		}
	});

	it('snaps external unfocused changes under reduced motion and stops a live roll mid-flight', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const { input, root, overlay } = partsOf(screen.container);
		await waitForReady();
		const recorder = recordTransitions(root);
		document.documentElement.dataset.reduceMotion = 'true';
		await tick();
		try {
			await screen.rerender({ value: '00ff00' });
			await tick();
			expect(root.dataset.rollingState).toBe('resting');
			expect(getComputedStyle(overlay).visibility).toBe('hidden');
			expect(getComputedStyle(input).color).not.toBe('rgba(0, 0, 0, 0)');
			expect(input.value).toBe('00FF00');
			expect(recorder.states).toEqual([]);
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}

		await tick();
		await screen.rerender({ value: '123456' });
		await tick();
		expect(root.dataset.rollingState).toBe('moving');
		expect(getComputedStyle(overlay).visibility).toBe('visible');
		expect(getComputedStyle(input).color).toBe('rgba(0, 0, 0, 0)');

		document.documentElement.dataset.reduceMotion = 'true';
		await tick();
		try {
			await settle(root);
			expect(root.dataset.rollingState).toBe('resting');
			expect(getComputedStyle(overlay).visibility).toBe('hidden');
			expect(getComputedStyle(input).color).not.toBe('rgba(0, 0, 0, 0)');
			expect(input.value).toBe('123456');
		} finally {
			delete document.documentElement.dataset.reduceMotion;
			recorder.stop();
		}
	});

	it('retargets live repeated external updates without pausing and settles on the last value', async () => {
		const screen = await render(ColorPickerHarness, { value: '2274a5' });
		const { input, root, overlay } = partsOf(screen.container);
		await waitForReady();
		const inputBox = input.getBoundingClientRect();
		const recorder = recordTransitions(root);
		try {
			await screen.rerender({ value: '111111' });
			await tick();
			expect(root.dataset.rollingState).toBe('moving');
			expect(input.value).toBe('111111');

			await screen.rerender({ value: '222222' });
			await tick();
			expect(root.dataset.rollingState).toBe('moving');
			expect(input.value).toBe('222222');
			expect(getComputedStyle(overlay).visibility).toBe('visible');
			expect(getComputedStyle(input).color).toBe('rgba(0, 0, 0, 0)');

			await screen.rerender({ value: '333333' });
			await tick();
			expect(root.dataset.rollingState).toBe('moving');
			expect(input.value).toBe('333333');

			await settle(root);
			expect(recorder.states).toEqual(['moving', 'resting']);
			expect(input.value).toBe('333333');
			expect(root.querySelector('.rolling-number-text')?.textContent).toBe('333333');
			expect(getComputedStyle(overlay).visibility).toBe('hidden');
			expect(getComputedStyle(input).color).not.toBe('rgba(0, 0, 0, 0)');
			expect(input.getBoundingClientRect()).toMatchObject({
				left: inputBox.left,
				top: inputBox.top,
				width: inputBox.width,
				height: inputBox.height
			});
		} finally {
			recorder.stop();
		}
	});
});
