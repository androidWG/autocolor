import { defineConfig, devices } from '@playwright/test';

// E2E runs against the real static build. BASE_PATH builds and previews under
// a project subpath (e.g. GitHub Pages); default runs serve from the root.
const basePath = process.env.BASE_PATH ?? '';
const port = process.env.E2E_PORT ?? '4173';
const baseURL = `http://127.0.0.1:${port}${basePath}`;

export default defineConfig({
	testDir: './e2e',
	fullyParallel: false,
	workers: 4,
	reporter: 'list',
	expect: {
		toHaveScreenshot: {
			maxDiffPixelRatio: 0.01,
			animations: 'disabled'
		}
	},
	use: {
		baseURL,
		...devices['Desktop Chrome'],
		viewport: { width: 1448, height: 1024 },
		colorScheme: 'light',
		locale: 'en',
		trace: 'retain-on-failure'
	},
	projects: [
		{
			name: 'chromium',
			use: { ...devices['Desktop Chrome'], viewport: { width: 1448, height: 1024 } }
		}
	],
	webServer: {
		command: `pnpm build && pnpm exec vite preview --host 127.0.0.1 --port ${port} --strictPort`,
		url: baseURL,
		reuseExistingServer: false,
		timeout: 180_000,
		env: { BASE_PATH: basePath }
	}
});
