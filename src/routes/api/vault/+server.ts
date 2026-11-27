import { error, json } from '@sveltejs/kit';
import { allow } from '#lib/server/rate-limit.js';
import { requireUser } from '#lib/server/require-user.js';
import {
	eraseEncryptedData,
	getVaultRecord,
	upsertVaultRecord,
	validateVaultRecord
} from '#lib/server/vault.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
	const user = requireUser(locals);
	const record = await getVaultRecord(user.id);
	return json({ record });
};

export const PUT: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	if (!allow(`vault-write:${user.id}`, 10, 60_000)) {
		throw error(429, 'Too many key updates. Wait a moment and try again.');
	}

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		throw error(400, 'Invalid JSON.');
	}

	const record = validateVaultRecord(body);
	if (!record) {
		throw error(400, 'Invalid vault key record.');
	}

	await upsertVaultRecord(user.id, record);
	return json({ saved: true });
};

export const DELETE: RequestHandler = async ({ locals }) => {
	const user = requireUser(locals);
	if (!allow(`vault-delete:${user.id}`, 5, 60_000)) {
		throw error(429, 'Too many requests. Wait a moment and try again.');
	}
	await eraseEncryptedData(user.id);
	return json({ erased: true });
};
