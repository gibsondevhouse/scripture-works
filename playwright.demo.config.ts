import { defineConfig, devices } from '@playwright/test';

// Records the first three shots of the 60-second demo (Subphase 6.2) as a video in demo-output/.
//   npm run demo:record
const PORT = 5184;

export default defineConfig({
	testDir: 'tests/demo',
	workers: 1,
	timeout: 120_000,
	reporter: [['list']],
	outputDir: 'demo-output',
	use: {
		baseURL: `http://localhost:${PORT}`,
		viewport: { width: 1440, height: 900 },
		video: { mode: 'on', size: { width: 1440, height: 900 } }
	},
	projects: [{ name: 'demo', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
	webServer: {
		command: `npm run dev -- --port ${PORT} --strictPort`,
		url: `http://localhost:${PORT}/app/genesis/1`,
		reuseExistingServer: false,
		timeout: 90_000,
		stdout: 'ignore',
		stderr: 'ignore'
	}
});
