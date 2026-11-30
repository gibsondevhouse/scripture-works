import { describe, expect, it } from 'vitest';
import { decryptField, encryptField, isEnvelope } from './envelope.js';

async function testKey(): Promise<CryptoKey> {
	return crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

const baseCtx = {
	userId: 'user-1',
	table: 'study_notes',
	rowId: '11111111-1111-4111-8111-111111111111',
	field: 'body_enc'
};

describe('field envelope encryption (PS-26)', () => {
	it('round-trips plaintext through sw1. envelope', async () => {
		const key = await testKey();
		const text = 'In the beginning was the Word — בְּרֵאשִׁית';
		const env = await encryptField(key, text, baseCtx);
		expect(isEnvelope(env)).toBe(true);
		expect(env).not.toContain('beginning');
		expect(await decryptField(key, env, baseCtx)).toBe(text);
	});

	it('produces different envelopes for two encryptions of the same text', async () => {
		const key = await testKey();
		const a = await encryptField(key, 'same note', baseCtx);
		const b = await encryptField(key, 'same note', baseCtx);
		expect(a).not.toBe(b);
	});

	it('fails to decrypt when moved to a different rowId, field, or userId', async () => {
		const key = await testKey();
		const env = await encryptField(key, 'secret', baseCtx);

		await expect(
			decryptField(key, env, { ...baseCtx, rowId: '22222222-2222-4222-8222-222222222222' })
		).rejects.toThrow();
		await expect(decryptField(key, env, { ...baseCtx, field: 'tags_enc' })).rejects.toThrow();
		await expect(decryptField(key, env, { ...baseCtx, userId: 'user-2' })).rejects.toThrow();
	});
});
