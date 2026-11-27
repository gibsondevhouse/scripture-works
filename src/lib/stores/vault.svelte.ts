// Client-side vault state ('no-key' | 'locked' | 'unlocked') using Svelte 5 Runes (Subphase 1.6).
// The passphrase, recovery code, and extractable key never leave memory or reach the server (PS-25).

import { clearDeviceKey, loadDeviceKey, saveDeviceKey } from '#lib/crypto/key-store.js';
import {
	createVaultBundle,
	rewrapWithNewPassphrase,
	unlockWithPassphrase,
	unlockWithRecoveryCode,
	type VaultRecord
} from '#lib/crypto/keys.js';

export type VaultStatus = 'loading' | 'no-key' | 'locked' | 'unlocked';

class VaultStore {
	status = $state<VaultStatus>('loading');
	record = $state<VaultRecord | null>(null);
	key = $state<CryptoKey | null>(null);
	userId = $state<string | null>(null);

	async sync(userId: string | null): Promise<void> {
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

		const res = await fetch('/api/vault').catch(() => null);
		if (!res || !res.ok) {
			this.status = 'locked';
			return;
		}
		const data = (await res.json()) as { record: VaultRecord | null };
		this.record = data.record;
		if (!data.record) {
			this.key = null;
			this.status = 'no-key';
			return;
		}

		const cached = await loadDeviceKey(userId);
		if (cached) {
			this.key = cached;
			this.status = 'unlocked';
		} else {
			this.key = null;
			this.status = 'locked';
		}
	}

	async setup(passphrase: string): Promise<string> {
		if (!this.userId) throw new Error('Sign in required.');
		const bundle = await createVaultBundle(passphrase);
		const res = await fetch('/api/vault', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(bundle.record)
		});
		if (!res.ok) {
			throw new Error('Could not save your encryption key.');
		}
		this.record = bundle.record;
		this.key = bundle.dataKey;
		this.status = 'unlocked';
		await saveDeviceKey(this.userId, bundle.dataKey);
		return bundle.recoveryCode;
	}

	async unlock(passphrase: string): Promise<void> {
		if (!this.userId || !this.record) throw new Error('No key record found.');
		const key = await unlockWithPassphrase(this.record, passphrase);
		this.key = key;
		this.status = 'unlocked';
		await saveDeviceKey(this.userId, key);
	}

	async recover(recoveryCode: string, newPassphrase: string): Promise<void> {
		if (!this.userId || !this.record) throw new Error('No key record found.');
		const changed = await rewrapWithNewPassphrase(this.record, { recoveryCode }, newPassphrase);
		const res = await fetch('/api/vault', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(changed.record)
		});
		if (!res.ok) throw new Error('Could not save your new passphrase.');
		this.record = changed.record;
		this.key = changed.dataKey;
		this.status = 'unlocked';
		await saveDeviceKey(this.userId, changed.dataKey);
	}

	async changePassphrase(currentPassphrase: string, newPassphrase: string): Promise<void> {
		if (!this.userId || !this.record) throw new Error('No key record found.');
		const changed = await rewrapWithNewPassphrase(
			this.record,
			{ passphrase: currentPassphrase },
			newPassphrase
		);
		const res = await fetch('/api/vault', {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(changed.record)
		});
		if (!res.ok) throw new Error('Could not update your passphrase.');
		this.record = changed.record;
		this.key = changed.dataKey;
		this.status = 'unlocked';
		await saveDeviceKey(this.userId, changed.dataKey);
	}

	async lock(): Promise<void> {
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
}

export const vault = new VaultStore();
