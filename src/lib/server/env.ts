// Development reads .env; production takes its settings from the host's environment only (PS-21).
// Values already in the environment always win over the file.

import { existsSync } from 'node:fs';

let loaded = false;

export function loadLocalEnv(): void {
	if (loaded) return;
	loaded = true;
	if (process.env.NODE_ENV !== 'production' && existsSync('.env')) process.loadEnvFile('.env');
}
