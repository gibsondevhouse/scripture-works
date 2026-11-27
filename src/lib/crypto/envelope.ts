// AES-256-GCM field envelope (`sw1.<base64url iv>.<base64url ciphertext+tag>`) (PS-26).

import { fromBase64Url, toBase64Url } from './base64url.js';

export interface EnvelopeContext {
	userId: string;
	table: string;
	rowId: string;
	field: string;
}

const ENVELOPE_RE = /^sw1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{22,}$/;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

export function isEnvelope(value: unknown): value is string {
	return typeof value === 'string' && ENVELOPE_RE.test(value);
}

export function buildAad(ctx: EnvelopeContext): Uint8Array<ArrayBuffer> {
	const encoded = encoder.encode(`${ctx.userId}|${ctx.table}|${ctx.rowId}|${ctx.field}`);
	const buf = new ArrayBuffer(encoded.byteLength);
	new Uint8Array(buf).set(encoded);
	return new Uint8Array(buf);
}

export async function encryptField(
	key: CryptoKey,
	plaintext: string,
	ctx: EnvelopeContext
): Promise<string> {
	const ivBuf = new ArrayBuffer(12);
	const iv = new Uint8Array(ivBuf);
	crypto.getRandomValues(iv);

	const data = encoder.encode(plaintext);
	const ciphertext = await crypto.subtle.encrypt(
		{
			name: 'AES-GCM',
			iv,
			additionalData: buildAad(ctx)
		},
		key,
		data
	);

	return `sw1.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(ciphertext))}`;
}

export async function decryptField(
	key: CryptoKey,
	envelope: string,
	ctx: EnvelopeContext
): Promise<string> {
	if (!isEnvelope(envelope)) {
		throw new Error('Invalid encrypted envelope format.');
	}
	const [, ivB64, ctB64] = envelope.split('.');
	const iv = fromBase64Url(ivB64);
	const ciphertext = fromBase64Url(ctB64);

	const plainBuffer = await crypto.subtle.decrypt(
		{
			name: 'AES-GCM',
			iv,
			additionalData: buildAad(ctx)
		},
		key,
		ciphertext
	);

	return decoder.decode(plainBuffer);
}
