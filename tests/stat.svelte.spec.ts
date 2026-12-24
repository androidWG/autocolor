import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ContrastIcon from '@lucide/svelte/icons/contrast';
import Stat from '#lib/components/kit/Stat.svelte';
import '../src/routes/layout.css';

describe('Stat', () => {
	it('renders standardized label and value parts with muted prefix, colon, and suffix', async () => {
		const screen = await render(Stat, {
			label: 'LC',
			value: '8.69:1',
			prefix: '-',
			suffix: '°'
		});
		const root = screen.container.firstElementChild as HTMLElement;
		const rootStyle = getComputedStyle(root);
		expect(rootStyle.height).toBe('20px');
		expect(rootStyle.display).toBe('inline-flex');
		expect(rootStyle.gap).toBe('8px');

		const label = screen.getByText('LC').element();
		const labelStyle = getComputedStyle(label);
		expect(labelStyle.fontFamily.toLowerCase()).toContain('space grotesk');
		expect(labelStyle.fontSize).toBe('14px');
		expect(labelStyle.fontWeight).toBe('700');
		expect(labelStyle.textTransform).toBe('uppercase');
		expect(parseFloat(labelStyle.letterSpacing)).toBeCloseTo(0.98, 1);
		expect(labelStyle.color).toBe('rgba(25, 25, 25, 0.5)');

		for (const valueText of ['8.69', '1']) {
			const value = screen.getByText(valueText, { exact: true }).element();
			const style = getComputedStyle(value);
			expect(style.fontFamily.toLowerCase()).toContain('space mono');
			expect(style.fontSize).toBe('18px');
			expect(style.lineHeight).toBe('24px');
			expect(style.fontWeight).toBe('400');
			expect(style.textTransform).toBe('none');
			expect(style.color).toBe('rgb(25, 25, 25)');
		}

		for (const mutedText of ['-', ':', '°']) {
			const muted = screen.getByText(mutedText, { exact: true }).element();
			const style = getComputedStyle(muted);
			expect(style.fontSize).toBe('18px');
			expect(style.lineHeight).toBe('24px');
			expect(style.color).toBe('rgba(25, 25, 25, 0.5)');
		}

		expect(root.textContent?.replace(/\s+/g, '')).toBe('LC-8.69:1°');
		expect(root.querySelectorAll('[title]')).toHaveLength(0);
	});

	it('renders the icon variant with a 14px muted icon, sr-only label, and Data/md value', async () => {
		const screen = await render(Stat, {
			variant: 'icon',
			icon: ContrastIcon,
			label: 'Contrast ratio',
			value: '8.69:1'
		});
		const root = screen.container.firstElementChild as HTMLElement;
		const icon = root.querySelector('svg')!;
		expect(icon.getAttribute('aria-hidden')).toBe('true');
		const box = icon.getBoundingClientRect();
		expect(Math.round(box.width)).toBe(14);
		expect(Math.round(box.height)).toBe(14);
		expect(getComputedStyle(icon).color).toBe('rgba(25, 25, 25, 0.5)');

		const sr = root.querySelector<HTMLElement>('.sr-only')!;
		expect(sr.textContent).toBe('Contrast ratio');
		expect(root.querySelector('.font-display')).toBeNull();
		expect(root.querySelectorAll('[title]')).toHaveLength(0);

		const value = screen.getByText('8.69', { exact: true }).element();
		expect(getComputedStyle(value).fontFamily.toLowerCase()).toContain('space mono');
		expect(getComputedStyle(value).fontSize).toBe('18px');
		expect(getComputedStyle(value).lineHeight).toBe('24px');
		expect(getComputedStyle(value).color).toBe('rgb(25, 25, 25)');
	});
});
