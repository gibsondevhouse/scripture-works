import { defineConfig, devices } from '@playwright/test';

// End-to-end tests (Subphase 6.1). They start their own dev server on its own port and need the
// local database and mail catcher (`npm run db:up`), seeded (`npm run db:seed`).
const PORT = 5183;

export default defineConfig({
	testDir: 'tests/e2e',
	// One at a time: the tests share one server, one database and its request limits.
	workers: 1,
	fullyParallel: false,
	forbidOnly: true,
	retries: 0,
	// Generous: the first visit to each page waits for the dev server to build it.
	timeout: 90_000,
	expect: { timeout: 8_000 },
	reporter: [['list']],
	use: {
		baseURL: `http://localhost:${PORT}`,
		trace: 'retain-on-failure',
		viewport: { width: 1440, height: 900 }
	},
	projects: [
		{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }
	],
	webServer: {
		command: `npm run dev -- --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}/app/john/3`,
		reuseExistingServer: false,
		// More calls a minute than the site allows one visitor; honoured by the dev server only.
		env: { SW_DEV_API_LIMIT: '5000' },
		timeout: 90_000,
		stdout: 'ignore',
		stderr: 'pipe'
	}
});
