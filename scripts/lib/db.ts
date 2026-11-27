// Shared database connection for the command-line scripts (migrations and seeders).
// Never used by the running web app, which gets its own least-privilege role (PS-20).

import { existsSync } from 'node:fs';
import pg from 'pg';

/** Reads .env when present. Values already set in the environment win. */
export function loadEnv(): void {
	if (existsSync('.env')) process.loadEnvFile('.env');
}

export function connectionString(): string {
	loadEnv();
	const url = process.env.DATABASE_URL;
	if (!url) {
		console.error('DATABASE_URL is not set. Copy .env.example to .env, or set it in the environment.');
		process.exit(1);
	}
	return url;
}

export function createPool(): pg.Pool {
	return new pg.Pool({ connectionString: connectionString(), max: 4 });
}

/** Prints a message without echoing the connection string or its password (PS-5). */
export function describeTarget(): string {
	try {
		const u = new URL(connectionString());
		return `${u.hostname}:${u.port || '5432'}${u.pathname}`;
	} catch {
		return '(unparseable DATABASE_URL)';
	}
}
