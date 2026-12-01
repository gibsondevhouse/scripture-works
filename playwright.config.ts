import { readFileSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// End-to-end tests (Subphase 6.1). They start their own dev server on its own port and need the
// local database and mail catcher (`npm run db:up`), seeded (`npm run db:seed`).
const PORT = 5183;

// E2E_PROD=1 runs the specs that need no sign-in against the production build instead
// (`npm run test:e2e:prod`): headers, outside requests and speed. Sign-in cannot be tested that
// way on a laptop, because a production build refuses the local mail catcher by design.
const PROD = process.env.E2E_PROD === '1';
function localEnv(name: string): string {
	const line = readFileSync('.env', 'utf8')
		.split('\n')
		.find((l) => l.startsWith(`${name}=`));
	return line ? line.slice(name.length + 1).trim() : '';
}
const prodEnv = PROD
	? {
			NODE_ENV: 'production',
			PORT: String(PORT),
			ORIGIN: `http://localhost:${PORT}`,
			BETTER_AUTH_URL: `http://localhost:${PORT}`,
			BETTER_AUTH_SECRET: localEnv('BETTER_AUTH_SECRET'),
			DATABASE_URL: localEnv('DATABASE_URL'),
			APP_DATABASE_URL: localEnv('DATABASE_URL'),
			APP_WRITE_DATABASE_URL: localEnv('DATABASE_URL')
		}
	: null;

export default defineConfig({
	testDir: 'tests/e2e',
	testMatch: PROD ? /(security-headers|privacy-network|performance|landing-page)\.spec\.ts/ : /\.spec\.ts/,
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
		command: PROD ? 'npm run build && node build' : `npm run dev -- --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}/app/john/3`,
		reuseExistingServer: false,
		// More calls a minute than the site allows one visitor; honoured by the dev server only.
		env: prodEnv ?? { SW_DEV_API_LIMIT: '5000' },
		timeout: 180_000,
		stdout: 'ignore',
		stderr: 'pipe'
	}
});
