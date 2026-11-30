// Client-side key generation, PBKDF2 passphrase wrapping, and HKDF recovery-code wrapping (PS-26).

import { fromBase64Url, toBase64Url } from './base64url.js';
import { isEnvelope } from './envelope.js';

export const KDF_ALGORITHM = 'PBKDF2-HMAC-SHA-256';
export const KDF_ITERATIONS = 600_000;
export const MIN_PASSPHRASE_LENGTH = 12;

export interface VaultRecord {
	kdfAlgorithm: string;
	kdfIterations: number;
	kdfSalt: string;
	wrappedKeyPassphrase: string;
	recoverySalt: string;
	wrappedKeyRecovery: string;
	keyVersion: number;
}

const encoder = new TextEncoder();

function randomBytes(length: number): Uint8Array<ArrayBuffer> {
	const buf = new ArrayBuffer(length);
	const view = new Uint8Array(buf);
	crypto.getRandomValues(view);
	return view;
}

export function generateRecoveryCode(): string {
	const bytes = randomBytes(32); // 256 bits
	const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0').toUpperCase()).join('');
	return hex.match(/.{1,8}/g)!.join('-');
}

function normalizeRecoveryCode(code: string): Uint8Array<ArrayBuffer> {
	const clean = code.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
	if (clean.length !== 64 || !/^[0-9A-F]{64}$/.test(clean)) {
		throw new Error('Invalid recovery code format.');
	}
	const buf = new ArrayBuffer(32);
	const out = new Uint8Array(buf);
	for (let i = 0; i < 32; i++) {
		out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
	}
	return out;
}

export async function derivePassphraseKey(
	passphrase: string,
	salt: Uint8Array<ArrayBuffer>,
	iterations = KDF_ITERATIONS
): Promise<CryptoKey> {
	const baseKey = await crypto.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, [
		'deriveKey'
	]);
	return crypto.subtle.deriveKey(
		{
			name: 'PBKDF2',
			salt,
			iterations,
			hash: 'SHA-256'
		},
		baseKey,
		{ name: 'AES-GCM', length: 256 },
		false,
		['wrapKey', 'unwrapKey']
	);
}

export async function deriveRecoveryKey(
	recoveryCode: string,
	salt: Uint8Array<ArrayBuffer>
): Promise<CryptoKey> {
	const raw = normalizeRecoveryCode(recoveryCode);
	const baseKey = await crypto.subtle.importKey('raw', raw, 'HKDF', false, ['deriveKey']);
	return crypto.subtle.deriveKey(
		{
			name: 'HKDF',
			hash: 'SHA-256',
			salt,
			info: encoder.encode('scripture.works-recovery-v1')
		},
		baseKey,
		{ name: 'AES-GCM', length: 256 },
		false,
		['wrapKey', 'unwrapKey']
	);
}

// Wrapped keys carry no AES-GCM additionalData, unlike envelope.ts fields. Binding them to the
// user id and purpose (passphrase / recovery) changes the stored format, so it is deferred to
// keyVersion 2 (CC-001-22); keyVersion 1 records must keep unwrapping as they are.
async function wrapDataKey(dataKey: CryptoKey, wrappingKey: CryptoKey): Promise<string> {
	const iv = randomBytes(12);
	const wrapped = await crypto.subtle.wrapKey('raw', dataKey, wrappingKey, {
		name: 'AES-GCM',
		iv
	});
	return `sw1.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(wrapped))}`;
}

async function unwrapDataKey(
	wrappedEnvelope: string,
	wrappingKey: CryptoKey,
	extractable: boolean
): Promise<CryptoKey> {
	if (!isEnvelope(wrappedEnvelope)) {
		throw new Error('Invalid wrapped key envelope.');
	}
	const [, ivB64, ctB64] = wrappedEnvelope.split('.');
	const iv = fromBase64Url(ivB64);
	const wrapped = fromBase64Url(ctB64);
	return crypto.subtle.unwrapKey(
		'raw',
		wrapped,
		wrappingKey,
		{ name: 'AES-GCM', iv },
		{ name: 'AES-GCM', length: 256 },
		extractable,
		['encrypt', 'decrypt']
	);
}

async function toNonExtractable(extractableKey: CryptoKey): Promise<CryptoKey> {
	const raw = await crypto.subtle.exportKey('raw', extractableKey);
	return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

export async function createVaultBundle(
	passphrase: string,
	iterations = KDF_ITERATIONS
): Promise<{
	record: VaultRecord;
	recoveryCode: string;
	dataKey: CryptoKey;
}> {
	if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
		throw new Error(`Passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`);
	}

	const extractableDataKey = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, [
		'encrypt',
		'decrypt'
	]);

	const kdfSalt = randomBytes(16);
	const recoverySalt = randomBytes(16);
	const recoveryCode = generateRecoveryCode();

	const passKey = await derivePassphraseKey(passphrase, kdfSalt, iterations);
	const recKey = await deriveRecoveryKey(recoveryCode, recoverySalt);

	const wrappedKeyPassphrase = await wrapDataKey(extractableDataKey, passKey);
	const wrappedKeyRecovery = await wrapDataKey(extractableDataKey, recKey);

	const dataKey = await toNonExtractable(extractableDataKey);

	return {
		record: {
			kdfAlgorithm: KDF_ALGORITHM,
			kdfIterations: iterations,
			kdfSalt: toBase64Url(kdfSalt),
			wrappedKeyPassphrase,
			recoverySalt: toBase64Url(recoverySalt),
			wrappedKeyRecovery,
			keyVersion: 1
		},
		recoveryCode,
		dataKey
	};
}

export async function unlockWithPassphrase(
	record: VaultRecord,
	passphrase: string,
	extractable = false
): Promise<CryptoKey> {
	const salt = fromBase64Url(record.kdfSalt);
	const passKey = await derivePassphraseKey(passphrase, salt, record.kdfIterations);
	return unwrapDataKey(record.wrappedKeyPassphrase, passKey, extractable);
}

export async function unlockWithRecoveryCode(
	record: VaultRecord,
	recoveryCode: string,
	extractable = false
): Promise<CryptoKey> {
	const salt = fromBase64Url(record.recoverySalt);
	const recKey = await deriveRecoveryKey(recoveryCode, salt);
	return unwrapDataKey(record.wrappedKeyRecovery, recKey, extractable);
}

export async function rewrapWithNewPassphrase(
	record: VaultRecord,
	unlock: { passphrase: string } | { recoveryCode: string },
	newPassphrase: string,
	iterations = KDF_ITERATIONS
): Promise<{ record: VaultRecord; dataKey: CryptoKey }> {
	if (newPassphrase.length < MIN_PASSPHRASE_LENGTH) {
		throw new Error(`Passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`);
	}

	const extractableDataKey =
		'passphrase' in unlock
			? await unlockWithPassphrase(record, unlock.passphrase, true)
			: await unlockWithRecoveryCode(record, unlock.recoveryCode, true);

	const kdfSalt = randomBytes(16);
	const passKey = await derivePassphraseKey(newPassphrase, kdfSalt, iterations);
	const wrappedKeyPassphrase = await wrapDataKey(extractableDataKey, passKey);
	const dataKey = await toNonExtractable(extractableDataKey);

	return {
		record: {
			...record,
			kdfAlgorithm: KDF_ALGORITHM,
			kdfIterations: iterations,
			kdfSalt: toBase64Url(kdfSalt),
			wrappedKeyPassphrase
		},
		dataKey
	};
}
