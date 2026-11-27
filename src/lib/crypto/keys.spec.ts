import { describe, expect, it } from 'vitest';
import { decryptField, encryptField } from './envelope.js';
import {
	createVaultBundle,
	rewrapWithNewPassphrase,
	unlockWithPassphrase,
	unlockWithRecoveryCode
} from './keys.js';

// Use a smaller iteration count in unit tests to keep PBKDF2 fast; production uses 600,000.
const TEST_ITERATIONS = 10_000;

describe('vault key wrapping & recovery (PS-26)', () => {
	it('unwraps with passphrase, fails on wrong passphrase, and recovers with recovery code', async () => {
		const bundle = await createVaultBundle('correct horse battery staple', TEST_ITERATIONS);
		expect(bundle.dataKey.extractable).toBe(false);

		const ctx = {
			userId: 'user-a',
			table: 'study_notes',
			rowId: '11111111-1111-4111-8111-111111111111',
			field: 'body_enc'
		};
		const env = await encryptField(bundle.dataKey, 'private insight', ctx);

		// Wrong passphrase fails without revealing anything.
		await expect(unlockWithPassphrase(bundle.record, 'wrong passphrase here')).rejects.toThrow();

		// Correct passphrase unwraps and decrypts.
		const unlocked = await unlockWithPassphrase(bundle.record, 'correct horse battery staple');
		expect(unlocked.extractable).toBe(false);
		expect(await decryptField(unlocked, env, ctx)).toBe('private insight');

		// Recovery code unwraps the same data key.
		const recovered = await unlockWithRecoveryCode(bundle.record, bundle.recoveryCode);
		expect(await decryptField(recovered, env, ctx)).toBe('private insight');
	});

	it('changing the passphrase leaves existing envelopes readable', async () => {
		const bundle = await createVaultBundle('initial-passphrase-123', TEST_ITERATIONS);
		const ctx = {
			userId: 'user-a',
			table: 'reading_plans',
			rowId: '33333333-3333-4333-8333-333333333333',
			field: 'title_enc'
		};
		const env = await encryptField(bundle.dataKey, 'My Yearly Plan', ctx);

		const changed = await rewrapWithNewPassphrase(
			bundle.record,
			{ recoveryCode: bundle.recoveryCode },
			'brand-new-passphrase-456',
			TEST_ITERATIONS
		);

		await expect(unlockWithPassphrase(changed.record, 'initial-passphrase-123')).rejects.toThrow();
		const unlocked = await unlockWithPassphrase(changed.record, 'brand-new-passphrase-456');
		expect(await decryptField(unlocked, env, ctx)).toBe('My Yearly Plan');
	});
});
