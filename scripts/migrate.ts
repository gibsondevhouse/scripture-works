// Migration runner (Subphase 1.2): applies db/migrations/*.sql in filename order.
//
//   npm run db:migrate
//
// Each file runs in its own transaction and is recorded in schema_migrations with a checksum.
// An applied file is skipped. If an applied file has since been edited, the runner stops rather
// than guess: write a new migration instead of changing an old one.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createPool, describeTarget } from './lib/db.ts';

const DIR = 'db/migrations';
const LOCK_KEY = 7_340_012; // arbitrary advisory-lock id so two runners never overlap

const pool = createPool();
const client = await pool.connect();

try {
	await client.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
	await client.query(`
		CREATE TABLE IF NOT EXISTS schema_migrations (
			filename TEXT PRIMARY KEY,
			checksum TEXT NOT NULL,
			applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
		)`);

	const applied = new Map<string, string>(
		(
			await client.query<{ filename: string; checksum: string }>(
				'SELECT filename, checksum FROM schema_migrations'
			)
		).rows.map((r) => [r.filename, r.checksum])
	);

	const files = readdirSync(DIR)
		.filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f))
		.sort();

	console.log(`Migrating ${describeTarget()} (${files.length} file${files.length === 1 ? '' : 's'})`);

	for (const file of files) {
		const sql = readFileSync(join(DIR, file), 'utf8');
		const checksum = createHash('sha256').update(sql).digest('hex');
		const previous = applied.get(file);

		if (previous === checksum) {
			console.log(`  skip     ${file} (already applied)`);
			continue;
		}
		if (previous) {
			throw new Error(
				`${file} was applied with different contents. Add a new migration instead of editing an applied one.`
			);
		}

		await client.query('BEGIN');
		try {
			await client.query(sql);
			await client.query('INSERT INTO schema_migrations (filename, checksum) VALUES ($1, $2)', [
				file,
				checksum
			]);
			await client.query('COMMIT');
			console.log(`  applied  ${file}`);
		} catch (err) {
			// Best effort: a failed ROLLBACK (for example a dropped connection) must not hide the real error.
			await client.query('ROLLBACK').catch(() => {});
			throw new Error(`${file} failed and was rolled back: ${(err as Error).message}`, { cause: err });
		}
	}
	console.log('Migrations complete.');
} catch (err) {
	console.error((err as Error).message);
	process.exitCode = 1;
} finally {
	await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]).catch(() => {});
	client.release();
	await pool.end();
}
