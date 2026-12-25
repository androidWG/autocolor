import { expect as baseExpect, test as base } from '@playwright/test';

export const expect = baseExpect;

export const test = base.extend<{ noNativeTooltips: void }>({
	noNativeTooltips: [
		async ({ page }, use) => {
			await use();
			if (!page.isClosed()) {
				await baseExpect(page.locator('[title]')).toHaveCount(0);
			}
		},
		{ auto: true }
	]
});
