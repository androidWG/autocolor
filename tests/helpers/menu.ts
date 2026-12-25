import { expect } from 'vitest';
import { page } from 'vitest/browser';

type MenuTriggerLocator = ReturnType<typeof page.getByRole>;

export function menuRowLabels(menu: Element): string[] {
	return Array.from(menu.querySelectorAll('[role="menuitemradio"]'), (row) =>
		(row.textContent ?? '').trim()
	);
}

export async function openMenu(trigger: MenuTriggerLocator) {
	await trigger.click();
	const menu = page.getByRole('menu');
	await expect.element(menu).toBeVisible();
	return menu;
}

export async function expectSelectedOmitted(
	trigger: MenuTriggerLocator,
	labels: readonly string[],
	selectedLabel: string
) {
	const menu = await openMenu(trigger);
	const element = menu.element();
	expect(menuRowLabels(element)).toEqual(labels.filter((label) => label !== selectedLabel));
	expect(element.querySelector('[aria-checked="true"]')).toBeNull();
	expect(element.querySelector('svg')).toBeNull();
	await expect
		.element(page.getByRole('menuitemradio', { name: selectedLabel }))
		.not.toBeInTheDocument();
	return menu;
}

export async function expectSingleSelectedFallback(trigger: MenuTriggerLocator, label: string) {
	await openMenu(trigger);
	const row = page.getByRole('menuitemradio', { name: label });
	await expect.element(row).toBeVisible();
	expect(row.element().getAttribute('aria-checked')).toBe('true');
	expect(row.element().querySelector('svg')).not.toBeNull();
}

export async function expectOpensUpward(trigger: MenuTriggerLocator) {
	const menu = await openMenu(trigger);
	const triggerBox = trigger.element().getBoundingClientRect();
	const menuBox = menu.element().getBoundingClientRect();
	expect(menuBox.bottom).toBeLessThanOrEqual(triggerBox.top + 1);
	expect(menuBox.top).toBeLessThan(triggerBox.top);
	return menu;
}
