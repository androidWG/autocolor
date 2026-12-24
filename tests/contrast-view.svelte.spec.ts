import { describe, expect, it, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';
import { contrastViewFor } from '#lib/palette/contrast';
import ContrastViewHarness from './helpers/ContrastViewHarness.svelte';
import '../src/routes/layout.css';

const PASS_COLOURS = ['e7eb90', '632b30'];
const MIXED_COLOURS = ['777777', 'ffffff'];

function passModel(index: 0 | 1) {
	return contrastViewFor(index, PASS_COLOURS, [0, 1])!;
}

describe('ContrastView', () => {
	it('renders the visible preview groups, paired foreground styles, and accessible results', async () => {
		const model = passModel(0);
		const screen = await render(ContrastViewHarness, {
			model,
			colourName: 'Sassy Lime'
		});
		const root = screen.container.querySelector<HTMLElement>(
			'[role="group"][aria-label="Contrast check results"]'
		)!;
		expect(root).not.toBeNull();
		expect(getComputedStyle(root).paddingTop).toBe('76px');
		expect(getComputedStyle(root).paddingBottom).toBe('76px');
		expect(getComputedStyle(root).rowGap).toBe('8px');

		await expect
			.element(
				screen.getByRole('group', {
					name: 'Large text preview: AA Pass, AAA Pass. Contrast ratio 8.69:1.'
				})
			)
			.toBeVisible();
		await expect
			.element(
				screen.getByRole('group', {
					name: 'Small text preview: AA Pass, AAA Pass. Contrast ratio 8.69:1.'
				})
			)
			.toBeVisible();
		await expect
			.element(
				screen.getByRole('group', {
					name: 'UI elements preview: AA Pass. Contrast ratio 8.69:1.'
				})
			)
			.toBeVisible();

		expect(root.textContent).toContain('Title');
		expect(root.textContent).toContain('The quick brown fox jumps over the lazy dog.');
		expect(root.textContent).toContain('A very big box sailed up then whizzed quickly from Japan.');
		expect(root.textContent).toContain('Search');

		const title = Array.from(root.querySelectorAll('p')).find(
			(element) => element.textContent?.trim() === 'Title'
		)!;
		expect(title.getAttribute('aria-hidden')).toBe('true');
		const titleStyle = getComputedStyle(title);
		expect(titleStyle.fontFamily.toLowerCase()).toContain('space grotesk');
		expect(titleStyle.fontSize).toBe('44px');
		expect(titleStyle.lineHeight).toBe('48px');
		expect(titleStyle.fontWeight).toBe('700');
		expect(titleStyle.textAlign).toBe('center');
		expect(titleStyle.color).toBe('rgb(99, 43, 48)');

		const bodyLg = screen.getByText('The quick brown fox jumps over the lazy dog.').element();
		const bodyLgStyle = getComputedStyle(bodyLg);
		expect(bodyLgStyle.fontFamily.toLowerCase()).toContain('dm sans');
		expect(bodyLgStyle.fontSize).toBe('20px');
		expect(bodyLgStyle.lineHeight).toBe('24px');
		expect(bodyLgStyle.fontWeight).toBe('500');
		expect(bodyLgStyle.color).toBe('rgb(99, 43, 48)');

		const bodyMd = screen
			.getByText('A very big box sailed up then whizzed quickly from Japan.')
			.element();
		const bodyMdStyle = getComputedStyle(bodyMd);
		expect(bodyMdStyle.fontFamily.toLowerCase()).toContain('dm sans');
		expect(bodyMdStyle.fontSize).toBe('16px');
		expect(bodyMdStyle.lineHeight).toBe('21px');
		expect(bodyMdStyle.fontWeight).toBe('400');
		expect(bodyMdStyle.color).toBe('rgb(99, 43, 48)');

		const tags = root.querySelectorAll<HTMLElement>('.material-tag');
		expect(tags).toHaveLength(5);
		expect(Array.from(tags).map((tag) => tag.textContent?.trim())).toEqual([
			'AA',
			'AAA',
			'AA',
			'AAA',
			'AA'
		]);
		expect(Array.from(tags).map((tag) => tag.dataset.tone)).toEqual([
			'pass',
			'pass',
			'pass',
			'pass',
			'pass'
		]);
		for (const tag of tags) {
			expect(tag.closest('[aria-hidden="true"]')).not.toBeNull();
		}
		expect(root.querySelectorAll('[title]')).toHaveLength(0);
	});

	it('uses unrounded thresholds for mixed pass/fail tags and accessible labels', async () => {
		const model = contrastViewFor(0, MIXED_COLOURS, [0, 1])!;
		const screen = await render(ContrastViewHarness, { model });

		await expect
			.element(
				screen.getByRole('group', {
					name: 'Large text preview: AA Pass, AAA Fail. Contrast ratio 4.47:1.'
				})
			)
			.toBeVisible();
		await expect
			.element(
				screen.getByRole('group', {
					name: 'Small text preview: AA Fail, AAA Fail. Contrast ratio 4.47:1.'
				})
			)
			.toBeVisible();
		await expect
			.element(
				screen.getByRole('group', {
					name: 'UI elements preview: AA Pass. Contrast ratio 4.47:1.'
				})
			)
			.toBeVisible();

		const tags = Array.from(screen.container.querySelectorAll<HTMLElement>('.material-tag'));
		expect(tags).toHaveLength(5);
		expect(tags.map((tag) => tag.dataset.tone)).toEqual(['pass', 'fail', 'fail', 'fail', 'pass']);
		expect(tags.map((tag) => tag.textContent?.trim())).toEqual(['AA', 'AAA', 'AA', 'AAA', 'AA']);
	});

	it('renders the decorative UI search preview with paired foreground and readable icons', async () => {
		const lightModel = passModel(0);
		const screen = await render(ContrastViewHarness, { model: lightModel });
		const searchLabel = screen.getByText('Search').element();
		const frame = searchLabel.parentElement!.parentElement!;
		expect(frame.getAttribute('aria-hidden')).toBe('true');
		const frameBox = frame.getBoundingClientRect();
		expect(Math.round(frameBox.width)).toBe(150);
		expect(Math.round(frameBox.height)).toBe(28);
		const frameStyle = getComputedStyle(frame);
		expect(frameStyle.borderTopWidth).toBe('1px');
		expect(frameStyle.borderTopColor).toBe('rgb(99, 43, 48)');
		expect(frameStyle.borderTopLeftRadius).toBe('6px');
		expect(frameStyle.paddingLeft).toBe('14px');
		expect(frameStyle.display).toBe('flex');
		expect(frameStyle.justifyContent).toBe('space-between');
		expect(frameStyle.alignItems).toBe('center');

		const searchStyle = getComputedStyle(searchLabel);
		expect(searchStyle.fontFamily.toLowerCase()).toContain('space mono');
		expect(searchStyle.fontSize).toBe('11px');
		expect(searchStyle.color).toBe('rgb(99, 43, 48)');

		const [searchIcon, closeIcon] = Array.from(frame.querySelectorAll('svg'));
		expect(Math.round(searchIcon.getBoundingClientRect().width)).toBe(12);
		expect(Math.round(searchIcon.getBoundingClientRect().height)).toBe(12);
		expect(getComputedStyle(searchIcon).color).toBe('rgb(25, 25, 25)');

		const bar = frame.querySelector<HTMLElement>('[data-overlay-tone]')!;
		expect(bar.dataset.overlayTone).toBe('light');
		expect(Math.round(bar.getBoundingClientRect().width)).toBe(26);
		expect(getComputedStyle(bar).backgroundColor).toBe('rgb(99, 43, 48)');
		expect(Math.round(closeIcon.getBoundingClientRect().width)).toBe(16);
		expect(Math.round(closeIcon.getBoundingClientRect().height)).toBe(16);
		expect(getComputedStyle(closeIcon).color).toBe('rgb(245, 245, 245)');

		const darkModel = passModel(1);
		await screen.rerender({ model: darkModel, hex: '632b30', colourName: 'Colour name' });
		const darkSearchLabel = screen.getByText('Search').element();
		const darkFrame = darkSearchLabel.parentElement!.parentElement!;
		expect(getComputedStyle(darkFrame).borderTopColor).toBe('rgb(231, 235, 144)');
		const [darkSearchIcon, darkCloseIcon] = Array.from(darkFrame.querySelectorAll('svg'));
		expect(getComputedStyle(darkSearchIcon).color).toBe('rgb(245, 245, 245)');
		const darkBar = darkFrame.querySelector<HTMLElement>('[data-overlay-tone]')!;
		expect(darkBar.dataset.overlayTone).toBe('dark');
		expect(getComputedStyle(darkCloseIcon).color).toBe('rgb(25, 25, 25)');
	});

	it('applies Contrast Check entrance motion: preview slide/fade, tag pop/rotate, stats focus swipe and Color Code fade', async () => {
		const screen = await render(ContrastViewHarness, { model: passModel(0) });
		const root = screen.container.querySelector<HTMLElement>(
			'[role="group"][aria-label="Contrast check results"]'
		)!;
		expect(root.classList.contains('motion-contrast-view')).toBe(true);
		expect(getComputedStyle(root).animationName).toContain('motion-fade-in');
		expect(getComputedStyle(root).animationDuration).toBe('0.4s');

		for (const [preview, delay] of [
			['title', '0s, 0s'],
			['body', '0.06s, 0.06s'],
			['ui', '0.1s, 0.1s']
		] as const) {
			const group = root.querySelector<HTMLElement>(`[data-preview='${preview}']`)!;
			expect(group.classList.contains('motion-contrast-preview')).toBe(true);
			const style = getComputedStyle(group);
			expect(style.animationName).toBe('motion-slide-in-top, motion-fade-in');
			expect(style.animationDuration).toBe('0.48s, 0.32s');
			expect(style.animationDelay).toBe(delay);
		}

		const tags = Array.from(root.querySelectorAll<HTMLElement>('.motion-contrast-tag'));
		expect(tags).toHaveLength(5);
		for (const tag of tags) {
			const style = getComputedStyle(tag);
			expect(style.animationName).toBe(
				'motion-fade-in, motion-tag-rise, motion-tag-scale, motion-tag-rotate'
			);
			expect(style.animationDuration).toBe('0.32s, 0.8s, 0.64s, 0.72s');
			expect(style.animationDelay).toBe('0.1s, 0.1s, 0.1s, 0.1s');
		}

		const stats = root.querySelector<HTMLElement>('.motion-contrast-stats')!;
		expect(getComputedStyle(stats).animationName).toBe('motion-fade-in');
		expect(getComputedStyle(stats).animationDuration).toBe('0.4s');
		expect(getComputedStyle(stats).animationDelay).toBe('0.03s');
		const statRows = Array.from(root.querySelectorAll<HTMLElement>('.motion-contrast-stat'));
		expect(statRows).toHaveLength(4);
		expect(statRows.map((stat) => getComputedStyle(stat).animationName)).toEqual([
			'motion-focus-swipe',
			'motion-focus-swipe',
			'motion-focus-swipe',
			'motion-focus-swipe'
		]);
		expect(statRows.map((stat) => getComputedStyle(stat).animationDelay)).toEqual([
			'0.05s',
			'0.06s',
			'0.08s',
			'0.1s'
		]);

		const code = root.querySelector<HTMLElement>('.motion-contrast-color-code')!;
		expect(getComputedStyle(code).animationName).toBe('motion-contrast-code-fade');
		expect(getComputedStyle(code).animationDuration).toBe('0.4s');
	});

	it('renders ratio and directional stats in the standardized Stats column', async () => {
		const onCopyHex = vi.fn();
		const model = passModel(0);
		const screen = await render(ContrastViewHarness, {
			model,
			hex: 'e7eb90',
			colourName: 'Sassy Lime',
			onCopyHex,
			theme: 'dark'
		});

		const ratioSr = screen.container.querySelector<HTMLElement>('.sr-only')!;
		expect(ratioSr.textContent).toBe('Contrast ratio');
		const ratioStat = ratioSr.parentElement!;
		expect(getComputedStyle(ratioStat).height).toBe('20px');
		expect(getComputedStyle(ratioStat).gap).toBe('8px');
		const ratioIcon = ratioStat.querySelector('svg')!;
		const ratioIconBox = ratioIcon.getBoundingClientRect();
		expect(Math.round(ratioIconBox.width)).toBe(14);
		expect(Math.round(ratioIconBox.height)).toBe(14);
		expect(getComputedStyle(ratioIcon).color).toBe('rgba(25, 25, 25, 0.5)');

		const stats = ratioStat.parentElement!;
		expect(Math.round(stats.getBoundingClientRect().width)).toBe(150);
		expect(getComputedStyle(stats).rowGap).toBe('6px');
		expect(getComputedStyle(stats).paddingBottom).toBe('26px');
		expect(stats.children).toHaveLength(4);
		for (const child of Array.from(stats.children)) {
			expect(getComputedStyle(child).height).toBe('20px');
		}
		const information = stats.parentElement!;
		expect(getComputedStyle(information).rowGap).toBe('8px');

		expect(screen.getByText('ΔH').element()).toBeVisible();
		expect(screen.getByText('89.2', { exact: true }).element()).toBeVisible();
		expect(screen.getByText('°', { exact: true }).element()).toBeVisible();
		expect(screen.getByText('ΔL').element()).toBeVisible();
		expect(screen.getByText('0.654', { exact: true }).element()).toBeVisible();
		expect(screen.getByText('LC').element()).toBeVisible();
		expect(screen.getByText('+', { exact: true }).element()).toBeVisible();
		expect(screen.getByText('79.7', { exact: true }).element()).toBeVisible();

		const copyButton = screen.getByRole('button', { name: 'Copy #e7eb90' });
		await expect.element(copyButton).toBeVisible();
		const code = copyButton.element().querySelector<HTMLElement>('.material-color-code')!;
		expect(code.dataset.variant).toBe('transparent');
		expect(code.textContent?.trim()).toBe('E7EB90');
		expect(code.classList.contains('motion-contrast-color-code')).toBe(true);
		await expect.poll(() => getComputedStyle(code).backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(getComputedStyle(code).borderTopWidth).toBe('0px');
		expect(getComputedStyle(code, '::before').backgroundColor).toBe('rgba(0, 0, 0, 0)');
		expect(getComputedStyle(code, '::before').backgroundImage).toBe('none');
		await expect.poll(() => getComputedStyle(code).boxShadow).toBe('none');
		expect(getComputedStyle(code).color).toBe('rgb(25, 25, 25)');
		expect(
			Math.round(
				copyButton.element().getBoundingClientRect().top - stats.getBoundingClientRect().bottom
			)
		).toBe(8);
		await page.elementLocator(copyButton.element()).hover();
		const tooltip = page.getByRole('tooltip');
		await expect.element(tooltip).toBeVisible();
		await expect.element(tooltip).toHaveTextContent('Copy color Hex Code');
		await copyButton.click();
		expect(onCopyHex).toHaveBeenCalledWith('#e7eb90');
		const name = screen.getByText('Sassy Lime').element();
		expect(getComputedStyle(name).fontSize).toBe('14px');
		expect(getComputedStyle(name).lineHeight).toBe('16px');
		expect(getComputedStyle(name).opacity).toBe('0.6');
		expect(
			Math.round(
				name.getBoundingClientRect().top - copyButton.element().getBoundingClientRect().bottom
			)
		).toBe(8);
		expect(screen.container.querySelectorAll('[title]')).toHaveLength(0);

		await screen.rerender({
			model: passModel(1),
			hex: '632b30',
			colourName: 'Sassy Lime',
			onCopyHex,
			theme: 'dark'
		});
		expect(screen.getByText('-', { exact: true }).element()).toBeVisible();
		expect(screen.getByText('82.1', { exact: true }).element()).toBeVisible();
		const darkCode = screen.container.querySelector<HTMLElement>('.material-color-code')!;
		await expect.poll(() => getComputedStyle(darkCode).color).toBe('rgb(245, 245, 245)');
		expect(darkCode.textContent?.trim()).toBe('632B30');
	});
});
