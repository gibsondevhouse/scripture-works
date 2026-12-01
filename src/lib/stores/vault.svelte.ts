// Client-side vault state using Svelte 5 Runes (Subphase 1.6).
// The passphrase, recovery code, and extractable key never leave memory or reach the server (PS-25).

import { clearDeviceKey, loadDeviceKey, saveDeviceKey } from '#lib/crypto/key-store.js';
import { noteDrafts } from '#lib/study/drafts.svelte.js';
import {
	createVaultBundle,
	rewrapWithNewPassphrase,
	unlockWithPassphrase,
	type VaultRecord
} from '#lib/crypto/keys.js';

/**
 * - `loading`: asking the server whether this account has a key.
 * - `no-key`: no key yet; also held while a new key's recovery code is on screen (see `setup`).
 * - `locked` / `unlocked`: a key exists; this device does or does not hold it open.
 * - `error`: the server could not be asked; `retry()` asks again (CC-001-13).
 */
export type VaultStatus = 'loading' | 'no-key' | 'locked' | 'unlocked' | 'error';

class VaultStore {
	status = $state<VaultStatus>('loading');
	record = $state<VaultRecord | null>(null);
	key = $state<CryptoKey | null>(null);
	userId = $state<string | null>(null);

	// A new key waits here until its recovery code has been acknowledged (CC-001-08).
	#pendingKey: CryptoKey | null = null;
	// Bumped by every sync and sign-out, so a slow answer for an earlier account is dropped (CC-001-23).
	#generation = 0;

	async sync(userId: string | null): Promise<void> {
		const generation = ++this.#generation;
		this.#pendingKey = null;
		if (!userId || userId !== this.userId) noteDrafts.clear();
		if (!userId) {
			this.userId = null;
			this.record = null;
			this.key = null;
			this.status = 'no-key';
			await clearDeviceKey();
			return;
		}
		this.userId = userId;
		this.status = 'loading';

		let record: VaultRecord | null;
		try {
			const res = await fetch('/api/vault');
			if (!res.ok) throw new Error(String(res.status));
			record = ((await res.json()) as { record: VaultRecord | null }).record;
		} catch {
			if (generation === this.#generation) this.status = 'error';
			return;
		}
		if (generation !== this.#generation) return;

		this.record = record;
		if (!record) {
			this.key = null;
			this.status = 'no-key';
			return;
		}

		const cached = await loadDeviceKey(userId);
		if (generation !== this.#generation) return;
		this.key = cached;
		this.status = cached ? 'unlocked' : 'locked';
	}

	retry(): Promise<void> {
		return this.sync(this.userId);
	}

	/**
	 * Creates and saves a new key and returns its one-time recovery code. The vault stays `no-key`
	 * until `completeSetup()`, so the panel showing the code is not swapped out from under the reader
	 * before they have saved it.
	 */
	async setup(passphrase: string): Promise<string> {
		const userId = this.userId;
		if (!userId) throw new Error('Sign in required.');
		const bundle = await createVaultBundle(passphrase);
		await this.#putRecord(bundle.record, 'Could not save your encryption key.');
		if (userId !== this.userId) throw new Error('You signed out before the key was saved.');
		this.record = bundle.record;
		this.#pendingKey = bundle.dataKey;
		await saveDeviceKey(userId, bundle.dataKey);
		return bundle.recoveryCode;
	}

	/** Opens the vault with the key made by `setup`, once its recovery code has been saved. */
	completeSetup(): void {
		if (!this.#pendingKey) return;
		this.key = this.#pendingKey;
		this.#pendingKey = null;
		this.status = 'unlocked';
	}

	async unlock(passphrase: string): Promise<void> {
		const userId = this.userId;
		if (!userId || !this.record) throw new Error('No key record found.');
		const key = await unlockWithPassphrase(this.record, passphrase);
		if (userId !== this.userId) return;
		this.#open(userId, key);
	}

	recover(recoveryCode: string, newPassphrase: string): Promise<void> {
		return this.#rewrap({ recoveryCode }, newPassphrase, 'Could not save your new passphrase.');
	}

	changePassphrase(currentPassphrase: string, newPassphrase: string): Promise<void> {
		return this.#rewrap(
			{ passphrase: currentPassphrase },
			newPassphrase,
			'Could not update your passphrase.'
		);
	}

	async lock(): Promise<void> {
		// Unsaved notes are plaintext; locking means nothing readable stays behind.
		noteDrafts.clear();
		this.key = null;
		if (this.record) this.status = 'locked';
		await clearDeviceKey();
	}

	async eraseAll(): Promise<void> {
		const res = await fetch('/api/vault', { method: 'DELETE' });
		if (!res.ok) throw new Error('Could not erase encrypted data.');
		this.record = null;
		this.key = null;
		this.status = 'no-key';
		await clearDeviceKey();
	}

	async #rewrap(
		secret: { recoveryCode: string } | { passphrase: string },
		newPassphrase: string,
		failure: string
	): Promise<void> {
		const userId = this.userId;
		if (!userId || !this.record) throw new Error('No key record found.');
		const changed = await rewrapWithNewPassphrase(this.record, secret, newPassphrase);
		await this.#putRecord(changed.record, failure);
		if (userId !== this.userId) return;
		this.record = changed.record;
		this.#open(userId, changed.dataKey);
	}

	async #putRecord(record: VaultRecord, failure: string): Promise<void> {
		const res = await fetch('/api/vault', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(record)
		}).catch(() => null);
		if (!res?.ok) throw new Error(failure);
	}

	#open(userId: string, key: CryptoKey): void {
		this.key = key;
		this.status = 'unlocked';
		// Keeping the key on this device is a convenience; without storage it stays in memory.
		void saveDeviceKey(userId, key);
	}
}

export const vault = new VaultStore();
