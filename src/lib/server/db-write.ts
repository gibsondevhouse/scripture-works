// The one database connection that may change data (Subphase 1.5, Build Plan step 1).
//
// The reader's pool in db.ts opens every connection read-only and stays that way. This pool is for
// sign-in and for what signed-in visitors save, and nothing else. Only server modules under
// src/lib/server/ may import it, never a route directly; db-write.spec.ts enforces that, so every
// write passes through a module that checks who owns the row (PS-2).
//
// In production it connects as a role that can read and write rows but cannot create, alter or
// drop tables (PS-20; roles are set up in db/migrations/002_roles.sql). Set APP_WRITE_DATABASE_URL
// to that role's address. In development it falls back to DATABASE_URL.

import { existsSync } from 'node:fs';
import pg from 'pg';
import { DatabaseUnavailable } from './db.js';

let pool: pg.Pool | undefined;

function connectionString(): string | undefined {
	if (!process.env.APP_WRITE_DATABASE_URL && !process.env.DATABASE_URL && existsSync('.env')) {
		process.loadEnvFile('.env');
	}
	if (process.env.APP_WRITE_DATABASE_URL) return process.env.APP_WRITE_DATABASE_URL;
	// Never fall back to the migration role's address in production.
	if (process.env.NODE_ENV === 'production') return undefined;
	return process.env.DATABASE_URL;
}

export function writer(): pg.Pool {
	if (pool) return pool;
	const url = connectionString();
	if (!url) throw new DatabaseUnavailable('No database address for saving is configured.');
	pool = new pg.Pool({
		connectionString: url,
		max: 4,
		idleTimeoutMillis: 30_000,
		connectionTimeoutMillis: 4_000,
		statement_timeout: 4_000
	});
	pool.on('error', () => console.error('database: idle writer client error'));
	return pool;
}

/**
 * Runs `fn` inside one transaction: committed if it returns, rolled back if it throws.
 * Every value reaches the database as a query parameter (PS-10).
 */
export async function transaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
	const client = await writer().connect();
	try {
		await client.query('BEGIN');
		const result = await fn(client);
		await client.query('COMMIT');
		return result;
	} catch (err) {
		await client.query('ROLLBACK').catch(() => {});
		throw err;
	} finally {
		client.release();
	}
}
