// What this browser remembers about Gemini (Subphase 5.1): the key, the model and the thinking
// depth. Kept in this browser's storage only (PS-18); this file reads and checks that record.

import { looksLikeKey } from './client.js';
import { DEFAULT_DEPTH, DEFAULT_MODEL, DEPTHS, isModelId, type Depth } from './models.js';

export const STORAGE_KEY = 'sw_gemini_byok_config';

export interface GeminiConfig {
	/** Empty when no key is kept. */
	key: string;
	/** Whether Google accepted the key when it was last checked. */
	verified: boolean;
	model: string;
	depth: Depth;
	/** Model ids the key could use when it was verified. */
	available: string[];
}

export const emptyConfig = (): GeminiConfig => ({
	key: '',
	verified: false,
	model: DEFAULT_MODEL,
	depth: DEFAULT_DEPTH,
	available: []
});

/** Reads a stored record, keeping only what is well formed; anything else falls back to the default. */
export function parseConfig(raw: string | null): GeminiConfig {
	const config = emptyConfig();
	if (!raw) return config;
	let data: unknown;
	try {
		data = JSON.parse(raw);
	} catch {
		return config;
	}
	if (!data || typeof data !== 'object') return config;
	const d = data as Record<string, unknown>;
	if (typeof d.key === 'string' && looksLikeKey(d.key)) {
		config.key = d.key;
		config.verified = d.verified === true;
	}
	if (isModelId(d.model)) config.model = d.model;
	if (DEPTHS.some((x) => x.id === d.depth)) config.depth = d.depth as Depth;
	if (Array.isArray(d.available)) config.available = d.available.filter(isModelId).slice(0, 300);
	return config;
}
