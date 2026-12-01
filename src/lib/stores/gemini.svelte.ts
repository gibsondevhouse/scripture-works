// The reader's own Gemini key and settings (Subphase 5.1). Browser only (PS-18): nothing here is
// ever sent to scripture.works, put in a cookie or an address, or written to a log.

import { verifyKey } from '#lib/gemini/client.js';
import { STORAGE_KEY, emptyConfig, parseConfig, type GeminiConfig } from '#lib/gemini/config.js';
import { NO_USAGE, addUsage, isModelId, modelOf, type Depth, type Usage } from '#lib/gemini/models.js';

export type GeminiStatus = 'missing' | 'unverified' | 'verifying' | 'verified' | 'invalid';

class GeminiStore {
	#config = $state<GeminiConfig>(emptyConfig());
	#checking = $state(false);
	#refused = $state(false);
	/** Whether this browser's record has been read (it cannot be known on the server). */
	ready = $state(false);
	/** Tokens and estimated cost since this page was opened. */
	usage = $state<Usage>(NO_USAGE);
	/** Whether the Settings dialog is open; any part of the workspace may open it. */
	settingsOpen = $state(false);

	init(): void {
		if (this.ready) return;
		try {
			this.#config = parseConfig(localStorage.getItem(STORAGE_KEY));
		} catch {
			// Storage is blocked: Gemini stays off, and everything else works.
		}
		this.ready = true;
	}

	get status(): GeminiStatus {
		if (this.#checking) return 'verifying';
		if (!this.#config.key) return this.#refused ? 'invalid' : 'missing';
		if (this.#refused) return 'invalid';
		return this.#config.verified ? 'verified' : 'unverified';
	}
	get active(): boolean {
		return this.status === 'verified';
	}
	get key(): string {
		return this.#config.key;
	}
	get model(): string {
		return this.#config.model;
	}
	get depth(): Depth {
		return this.#config.depth;
	}
	/** Model ids the key could use when verified; empty when Google did not say. */
	get available(): readonly string[] {
		return this.#config.available;
	}

	#save(): void {
		try {
			if (this.#config.key) localStorage.setItem(STORAGE_KEY, JSON.stringify(this.#config));
			else localStorage.removeItem(STORAGE_KEY);
		} catch {
			// Not kept past this page; it still works until the page is closed.
		}
	}

	/** Checks a key with Google and keeps it only if Google accepts it. Resolves a message on failure. */
	async verify(candidate: string): Promise<string | null> {
		const key = candidate.trim();
		this.#checking = true;
		try {
			const result = await verifyKey(key);
			if (!result.ok) {
				// A key already kept stays as it was unless Google has just refused that same key.
				if (result.reason === 'invalid' && key === this.#config.key) {
					this.#config = { ...this.#config, verified: false };
					this.#refused = true;
					this.#save();
				}
				return result.message;
			}
			this.#refused = false;
			const model = modelOf(this.#config.model)?.answers !== false ? this.#config.model : emptyConfig().model;
			this.#config = { ...this.#config, key, verified: true, available: result.models, model };
			this.#save();
			return null;
		} finally {
			this.#checking = false;
		}
	}

	/** Forgets the key in this browser. */
	remove(): void {
		this.#refused = false;
		this.#config = { ...this.#config, key: '', verified: false, available: [] };
		this.#save();
	}

	/** Google refused the key while answering: it is no longer shown as active. */
	refused(): void {
		this.#refused = true;
		this.#config = { ...this.#config, verified: false };
		this.#save();
	}

	setModel(id: string): void {
		if (!isModelId(id) || modelOf(id)?.answers === false) return;
		this.#config = { ...this.#config, model: id };
		this.#save();
	}
	setDepth(depth: Depth): void {
		this.#config = { ...this.#config, depth };
		this.#save();
	}
	count(modelId: string, input: number, output: number): void {
		this.usage = addUsage(this.usage, modelId, input, output);
	}
}

export const gemini = new GeminiStore();
