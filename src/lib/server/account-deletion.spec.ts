import { afterAll, describe, expect, it } from 'vitest';
import { deleteUserAccount } from './auth.js';
import { writer } from './db-write.js';

// Needs the local database (`npm run db:up`), like ownership.spec.ts.
describe('deleteUserAccount (PS-14, CC-001-07)', () => {
	const id = `test-delete-${crypto.randomUUID()}`;
	const email = `${id}@example.test`;
	const other = `other-${crypto.randomUUID()}@example.test`;
	const rows = [
		`sign-in-otp-${email}`,
		`email-verification-otp-${email}`,
		`forget-password-otp-${email}`,
		`change-email-otp-${id}:new@example.test`,
		`sign-in-otp-${other}`,
		`sign-in-otp-x${email}`
	];

	afterAll(async () => {
		await writer().query('DELETE FROM "verification" WHERE identifier = ANY($1::text[])', [rows]);
		await writer().query('DELETE FROM "user" WHERE id = $1', [id]);
	});

	it('removes the user and their pending sign-in codes, and nobody else’s', async () => {
		const pool = writer();
		await pool.query(
			`INSERT INTO "user" (id, name, email, "emailVerified") VALUES ($1, 'To delete', $2, TRUE)`,
			[id, email]
		);
		for (const identifier of rows) {
			await pool.query(
				`INSERT INTO "verification" (id, identifier, value, "expiresAt")
				 VALUES ($1, $2, 'hashed', now() + interval '10 minutes')`,
				[crypto.randomUUID(), identifier]
			);
		}

		await deleteUserAccount(id);

		const user = await pool.query('SELECT 1 FROM "user" WHERE id = $1', [id]);
		expect(user.rowCount).toBe(0);
		const left = await pool.query<{ identifier: string }>(
			'SELECT identifier FROM "verification" WHERE identifier = ANY($1::text[]) ORDER BY identifier',
			[rows]
		);
		expect(left.rows.map((r) => r.identifier)).toEqual(
			[`sign-in-otp-${other}`, `sign-in-otp-x${email}`].sort()
		);
	});
});
