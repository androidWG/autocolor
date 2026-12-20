import { expect, test } from '@playwright/test';

test('serves under the configured base path', async ({ page }) => {
	test.skip(process.env.BASE_PATH !== '/autocolor', 'requires BASE_PATH=/autocolor');
	await page.goto('./');
	await expect(page.locator('#palette [role="listitem"]')).toHaveCount(5);
	await expect(page.getByRole('banner')).toBeVisible();
	expect(page.url()).toContain('/autocolor/');
});
