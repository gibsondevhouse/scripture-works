// Server-side storage for wrapped user keys and ciphertext envelope validation (Subphase 1.6; PS-11, PS-24..PS-27).
// The server stores and returns wrapped keys and envelopes unchanged; it never sees passphrases or plaintext.

import { isEnvelope } from '#lib/crypto/envelope.js';
import type { VaultRecord } from '#lib/crypto/keys.js';
import { transaction, writer } from './db-write.js';

const B64U_RE = /^[A-Za-z0-9_-]{16,128}$/;
// Upper bounds keep a record inside PostgreSQL's integer range and stop a stored iteration count
// from freezing the browser that has to derive the key from it.
const MAX_KDF_ITERATIONS = 5_000_000;
const MAX_KEY_VERSION = 1_000_000;

export function validateVaultRecord(input: unknown): VaultRecord | null {
	if (!input || typeof input !== 'object') return null;
	const r = input as Record<string, unknown>;
	if (r.kdfAlgorithm !== 'PBKDF2-HMAC-SHA-256') return null;
	if (
		typeof r.kdfIterations !== 'number' ||
		!Number.isInteger(r.kdfIterations) ||
		r.kdfIterations < 600_000 ||
		r.kdfIterations > MAX_KDF_ITERATIONS
	) {
		return null;
	}
	if (typeof r.kdfSalt !== 'string' || !B64U_RE.test(r.kdfSalt)) return null;
	if (!isEnvelope(r.wrappedKeyPassphrase) || r.wrappedKeyPassphrase.length > 512) return null;
	if (typeof r.recoverySalt !== 'string' || !B64U_RE.test(r.recoverySalt)) return null;
	if (!isEnvelope(r.wrappedKeyRecovery) || r.wrappedKeyRecovery.length > 512) return null;
	if (
		typeof r.keyVersion !== 'number' ||
		!Number.isInteger(r.keyVersion) ||
		r.keyVersion < 1 ||
		r.keyVersion > MAX_KEY_VERSION
	) {
		return null;
	}

	return {
		kdfAlgorithm: r.kdfAlgorithm,
		kdfIterations: r.kdfIterations,
		kdfSalt: r.kdfSalt,
		wrappedKeyPassphrase: r.wrappedKeyPassphrase,
		recoverySalt: r.recoverySalt,
		wrappedKeyRecovery: r.wrappedKeyRecovery,
		keyVersion: r.keyVersion
	};
}

export function validateEncryptedEnvelope(value: unknown, maxBytes = 65_536): string | null {
	if (!isEnvelope(value) || value.length > maxBytes) return null;
	return value;
}

export async function getVaultRecord(userId: string): Promise<VaultRecord | null> {
	const { rows } = await writer().query<{
		kdf_algorithm: string;
		kdf_iterations: number;
		kdf_salt: string;
		wrapped_key_passphrase: string;
		recovery_salt: string;
		wrapped_key_recovery: string;
		key_version: number;
	}>(
		`SELECT kdf_algorithm, kdf_iterations, kdf_salt, wrapped_key_passphrase,
		        recovery_salt, wrapped_key_recovery, key_version
		   FROM user_keys
		  WHERE user_id = $1`,
		[userId]
	);
	const row = rows[0];
	if (!row) return null;
	return {
		kdfAlgorithm: row.kdf_algorithm,
		kdfIterations: row.kdf_iterations,
		kdfSalt: row.kdf_salt,
		wrappedKeyPassphrase: row.wrapped_key_passphrase,
		recoverySalt: row.recovery_salt,
		wrappedKeyRecovery: row.wrapped_key_recovery,
		keyVersion: row.key_version
	};
}

export async function upsertVaultRecord(userId: string, record: VaultRecord): Promise<void> {
	await writer().query(
		`INSERT INTO user_keys (
		   user_id, kdf_algorithm, kdf_iterations, kdf_salt,
		   wrapped_key_passphrase, recovery_salt, wrapped_key_recovery, key_version
		 )
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		 ON CONFLICT (user_id) DO UPDATE SET
		   kdf_algorithm = EXCLUDED.kdf_algorithm,
		   kdf_iterations = EXCLUDED.kdf_iterations,
		   kdf_salt = EXCLUDED.kdf_salt,
		   wrapped_key_passphrase = EXCLUDED.wrapped_key_passphrase,
		   recovery_salt = EXCLUDED.recovery_salt,
		   wrapped_key_recovery = EXCLUDED.wrapped_key_recovery,
		   key_version = EXCLUDED.key_version,
		   updated_at = NOW()`,
		[
			userId,
			record.kdfAlgorithm,
			record.kdfIterations,
			record.kdfSalt,
			record.wrappedKeyPassphrase,
			record.recoverySalt,
			record.wrappedKeyRecovery,
			record.keyVersion
		]
	);
}

/**
 * Erases all encrypted writing (study_notes, tags_enc, title_enc) and the wrapped key record
 * so a visitor who lost both passphrase and recovery code can start over (Subphase 1.6).
 */
export async function eraseEncryptedData(userId: string): Promise<void> {
	await transaction(async (client) => {
		await client.query(`DELETE FROM study_notes WHERE user_id = $1`, [userId]);
		await client.query(`UPDATE passage_tracking SET tags_enc = NULL WHERE user_id = $1`, [userId]);
		await client.query(`UPDATE reading_plans SET title_enc = NULL WHERE user_id = $1`, [userId]);
		await client.query(`DELETE FROM user_keys WHERE user_id = $1`, [userId]);
	});
}
