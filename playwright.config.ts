import { defineConfig, devices } from '@playwright/test';

// E2E runs against a static build made before Playwright starts: `pnpm test:e2e`
// builds the root path; `pnpm test:e2e:base` builds the /autocolor subpath;
// `pnpm verify --profile ui|hosting` builds once per profile environment. The
// preview server does not rebuild, so each run builds at most once.
// BASE_PATH serves under a project subpath (e.g. GitHub Pages).
const basePath = process.env.BASE_PATH ?? '';
const port = process.env.E2E_PORT ?? '4173';
const baseURL = `http://127.0.0.1:${port}${basePath}`;

export default defineConfig({
	testDir: './e2e',
	fullyParallel: true,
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
		command: `pnpm exec vite preview --host 127.0.0.1 --port ${port} --strictPort`,
		url: baseURL,
		reuseExistingServer: false,
		timeout: 180_000,
		env: { BASE_PATH: basePath }
	}
});
