import { existsSync } from 'node:fs';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';

// PS-20: proves the two app roles from db/migrations/002_roles.sql can do exactly what they should.
// Runs against the local database as the owner role, switching role inside a transaction that is
// always rolled back, so nothing is left behind. Skipped when the database is not running.

if (!process.env.DATABASE_URL && existsSync('.env')) process.loadEnvFile('.env');

const pool = process.env.DATABASE_URL
	? new pg.Pool({ connectionString: process.env.DATABASE_URL, max: 1, connectionTimeoutMillis: 2_000 })
	: undefined;

const reachable = await (async () => {
	if (!pool) return false;
	try {
		const { rows } = await pool.query(
			"SELECT 1 FROM pg_roles WHERE rolname IN ('sw_app_read', 'sw_app_write')"
		);
		return rows.length === 2;
	} catch {
		return false;
	}
})();

afterAll(async () => {
	await pool?.end();
});

/** Runs `sql` as `role` and reports whether PostgreSQL allowed it. Always rolls back. */
async function allowed(role: string, sql: string): Promise<boolean> {
	const client = await pool!.connect();
	try {
		await client.query('BEGIN');
		await client.query(`SET LOCAL ROLE ${role}`);
		await client.query(sql);
		return true;
	} catch (err) {
		if ((err as { code?: string }).code === '42501') return false; // insufficient_privilege
		throw err;
	} finally {
		await client.query('ROLLBACK');
		client.release();
	}
}

const newPlan = `WITH u AS (
		INSERT INTO "user" (id, name, email, "emailVerified")
		VALUES ('role-test', 'Role Test', 'role@example.test', TRUE)
		RETURNING id
	)
	INSERT INTO reading_plans (user_id, plan_type, start_date, target_end_date)
	SELECT id, 'canonical', CURRENT_DATE, CURRENT_DATE + 365 FROM u`;

// Skipping quietly is fine on a laptop without Docker, never in CI.
it.runIf(process.env.CI === 'true')('has the database and its roles in CI', () => {
	expect(reachable).toBe(true);
});

describe.skipIf(!reachable)('app database roles (needs `npm run db:up` and `npm run db:migrate`)', () => {
	it('reader role reads the Bible and nothing else', async () => {
		expect(await allowed('sw_app_read', 'SELECT 1 FROM verses LIMIT 1')).toBe(true);
		expect(await allowed('sw_app_read', 'SELECT 1 FROM verse_layout LIMIT 1')).toBe(true);
		expect(await allowed('sw_app_read', 'SELECT 1 FROM study_notes LIMIT 1')).toBe(false);
		expect(await allowed('sw_app_read', newPlan)).toBe(false);
		expect(
			await allowed('sw_app_read', "UPDATE books SET display_name = display_name WHERE abbrev = 'gen'")
		).toBe(false);
	});

	it('writer role saves visitor rows but cannot change the Bible', async () => {
		expect(await allowed('sw_app_write', newPlan)).toBe(true);
		expect(await allowed('sw_app_write', 'SELECT 1 FROM verses LIMIT 1')).toBe(true);
		expect(
			await allowed('sw_app_write', "UPDATE books SET display_name = display_name WHERE abbrev = 'gen'")
		).toBe(false);
		expect(await allowed('sw_app_write', 'DELETE FROM verses')).toBe(false);
		expect(await allowed('sw_app_write', 'SELECT 1 FROM verse_layout LIMIT 1')).toBe(true);
		expect(await allowed('sw_app_write', 'DELETE FROM verse_layout')).toBe(false);
	});

	it('neither role can change the schema or read the migration ledger', async () => {
		for (const role of ['sw_app_read', 'sw_app_write']) {
			expect(await allowed(role, 'CREATE TABLE role_test (id int)')).toBe(false);
			expect(await allowed(role, 'ALTER TABLE study_notes ADD COLUMN role_test int')).toBe(false);
			expect(await allowed(role, 'DROP TABLE study_notes')).toBe(false);
			expect(await allowed(role, 'SELECT 1 FROM schema_migrations')).toBe(false);
		}
	});
});
