import { expect, test } from './helpers/fixtures';

test('serves application, assets and palette navigation under the configured base path', async ({
	page
}) => {
	test.skip(process.env.BASE_PATH !== '/autocolor', 'requires BASE_PATH=/autocolor');
	const localFailures: string[] = [];
	page.on('pageerror', (error) => localFailures.push(error.message));
	page.on('requestfailed', (request) => {
		if (request.url().startsWith('http://127.0.0.1')) {
			localFailures.push(`${request.url()}: ${request.failure()?.errorText ?? 'failed'}`);
		}
	});
	page.on('response', (response) => {
		if (response.url().startsWith('http://127.0.0.1') && response.status() >= 400) {
			localFailures.push(`${response.url()}: HTTP ${response.status()}`);
		}
	});

	await page.goto('./');
	const swatches = page.locator('#palette [role="listitem"]');
	await expect(swatches).toHaveCount(5);
	await expect(page.getByRole('banner')).toBeVisible();
	expect(page.url()).toContain('/autocolor/');

	const assetUrls = await page.evaluate(() =>
		Array.from(
			document.querySelectorAll<HTMLLinkElement>(
				'link[rel="stylesheet"], link[rel="modulepreload"]'
			),
			(link) => link.href
		).filter((href) => href.startsWith(location.origin))
	);
	expect(
		assetUrls.some((url) => url.endsWith('.css')),
		'stylesheet loaded'
	).toBe(true);
	expect(
		assetUrls.some((url) => url.includes('/_app/immutable/') && url.endsWith('.js')),
		'module preload present'
	).toBe(true);
	for (const url of assetUrls) {
		expect(new URL(url).pathname.startsWith('/autocolor/'), url).toBe(true);
	}

	const before = await swatches.evaluateAll((elements) =>
		elements.map((element) => getComputedStyle(element).backgroundColor)
	);
	await page.keyboard.press('Space');
	await expect
		.poll(() =>
			swatches.evaluateAll((elements) =>
				elements.map((element) => getComputedStyle(element).backgroundColor)
			)
		)
		.not.toEqual(before);

	await page.reload();
	await expect(swatches).toHaveCount(5);
	await expect(page.getByRole('banner')).toBeVisible();
	expect(page.url()).toContain('/autocolor/');
	expect(localFailures).toEqual([]);
});
