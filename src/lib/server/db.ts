// The web app's database connection.
//
// Every connection opens read-only (default_transaction_read_only), so no reading route can change
// data even by mistake. PS-20 still asks for a separate least-privilege role at deploy time; set
// APP_DATABASE_URL to that role's address. In development it falls back to DATABASE_URL.

import pg from 'pg';
import { loadLocalEnv } from './env.js';

let pool: pg.Pool | undefined;

function connectionString(): string | undefined {
	loadLocalEnv();
	if (process.env.APP_DATABASE_URL) return process.env.APP_DATABASE_URL;
	// Never fall back to the migration role's address in production.
	if (process.env.NODE_ENV === 'production') return undefined;
	return process.env.DATABASE_URL;
}

export class DatabaseUnavailable extends Error {}

export function db(): pg.Pool {
	if (pool) return pool;
	const url = connectionString();
	if (!url) throw new DatabaseUnavailable('No database address is configured.');
	pool = new pg.Pool({
		connectionString: url,
		max: 8,
		idleTimeoutMillis: 30_000,
		connectionTimeoutMillis: 4_000,
		statement_timeout: 4_000,
		options: '-c default_transaction_read_only=on'
	});
	// An idle client that drops is replaced on the next query; never crash the server over it (PS-5: no details logged).
	pool.on('error', () => console.error('database: idle client error'));
	return pool;
}

/** Runs a parameterised query (PS-10). */
export async function query<T extends pg.QueryResultRow>(text: string, values: unknown[]): Promise<T[]> {
	const result = await db().query<T>(text, values);
	return result.rows;
}
