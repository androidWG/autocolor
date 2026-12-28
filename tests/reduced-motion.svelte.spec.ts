import { describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { createRawSnippet } from 'svelte';
import Button from '#lib/components/kit/Button.svelte';
import '../src/routes/layout.css';

describe('reduced motion', () => {
	it('disables animations and transitions under prefers-reduced-motion', async () => {
		await render(Button, {
			children: createRawSnippet(() => ({ render: () => '<span>Button</span>' }))
		});
		const session = cdp();
		await session.send('Emulation.setEmulatedMedia', {
			features: [{ name: 'prefers-reduced-motion', value: 'reduce' }]
		});
		try {
			expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);
			const button = document.querySelector('.material-button') as HTMLElement;
			const style = getComputedStyle(button);
			expect(style.transitionDuration.split(',').every((part) => part.trim() === '0s')).toBe(true);
			const row = document.createElement('div');
			row.className = 'motion-option-row';
			document.body.appendChild(row);
			expect(getComputedStyle(row).animationName).toBe('none');
			expect(getComputedStyle(row).opacity).toBe('1');
			row.remove();
			const tag = document.createElement('span');
			tag.className = 'motion-contrast-tag';
			tag.textContent = 'AA';
			document.body.appendChild(tag);
			expect(getComputedStyle(tag).animationName).toBe('none');
			expect(getComputedStyle(tag).opacity).toBe('1');
			expect(getComputedStyle(tag).visibility).toBe('visible');
			tag.remove();
		} finally {
			await session.send('Emulation.setEmulatedMedia', { features: [] });
		}
	});

	it('disables animations and transitions when the manual reduce-motion attribute is forced', async () => {
		await render(Button, {
			children: createRawSnippet(() => ({ render: () => '<span>Button</span>' }))
		});
		document.documentElement.dataset.reduceMotion = 'true';
		try {
			const button = document.querySelector('.material-button') as HTMLElement;
			const style = getComputedStyle(button);
			expect(style.transitionDuration.split(',').every((part) => part.trim() === '0s')).toBe(true);
			const tag = document.createElement('span');
			tag.className = 'motion-contrast-tag';
			tag.textContent = 'AA';
			document.body.appendChild(tag);
			expect(getComputedStyle(tag).animationName).toBe('none');
			expect(getComputedStyle(tag).opacity).toBe('1');
			expect(getComputedStyle(tag).visibility).toBe('visible');
			tag.remove();
		} finally {
			delete document.documentElement.dataset.reduceMotion;
		}
	});
});
