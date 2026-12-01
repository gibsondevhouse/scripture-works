// Talks to Google's Gemini API straight from the browser (Subphase 5.1, 5.3; PS-18).
//
// The key goes to Google in the `x-goog-api-key` header and nowhere else: never in an address,
// never to scripture.works, never into a log or an error message.

import type { GeminiRequest } from './prompt.js';

export const GEMINI_ORIGIN = 'https://generativelanguage.googleapis.com';
const BASE = `${GEMINI_ORIGIN}/v1beta`;

export type VerifyResult =
	{ ok: true; models: string[] } | { ok: false; reason: 'invalid' | 'offline' | 'refused'; message: string };

/** Google's keys are 39 characters starting "AIza"; this only refuses what could never be one. */
export const looksLikeKey = (value: string): boolean => /^[A-Za-z0-9_-]{20,200}$/.test(value);

/** Asks Google which models the key can use. A 200 means the key is good. */
export async function verifyKey(key: string, fetcher: typeof fetch = fetch): Promise<VerifyResult> {
	if (!looksLikeKey(key)) {
		return {
			ok: false,
			reason: 'invalid',
			message: 'Verification failed: that does not look like an API key.'
		};
	}
	let res: Response;
	try {
		res = await fetcher(`${BASE}/models?pageSize=200`, {
			headers: { 'x-goog-api-key': key },
			referrerPolicy: 'no-referrer',
			credentials: 'omit'
		});
	} catch {
		return {
			ok: false,
			reason: 'offline',
			message: 'Google could not be reached. Check your connection and try again.'
		};
	}
	if (res.status === 400 || res.status === 401 || res.status === 403) {
		return { ok: false, reason: 'invalid', message: 'Verification failed: Invalid API key.' };
	}
	if (!res.ok) {
		return { ok: false, reason: 'refused', message: `Google answered ${res.status}. Try again in a moment.` };
	}
	const body = (await res.json().catch(() => null)) as { models?: { name?: unknown }[] } | null;
	const models = (body?.models ?? [])
		.map((m) => (typeof m.name === 'string' ? m.name.replace(/^models\//, '') : ''))
		.filter(Boolean);
	return { ok: true, models };
}

export interface StreamChunk {
	text: string;
	usage?: { input: number; output: number };
}

/** Reads one `data:` payload of the stream. Thought parts are skipped; anything unexpected is ignored. */
export function readChunk(payload: string): StreamChunk | null {
	let data: unknown;
	try {
		data = JSON.parse(payload);
	} catch {
		return null;
	}
	if (!data || typeof data !== 'object') return null;
	const d = data as {
		candidates?: { content?: { parts?: { text?: unknown; thought?: unknown }[] } }[];
		usageMetadata?: {
			promptTokenCount?: unknown;
			candidatesTokenCount?: unknown;
			thoughtsTokenCount?: unknown;
		};
	};
	const parts = d.candidates?.[0]?.content?.parts ?? [];
	const text = parts
		.filter((p) => p && !p.thought && typeof p.text === 'string')
		.map((p) => p.text as string)
		.join('');
	const count = (value: unknown) =>
		typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
	const u = d.usageMetadata;
	const usage = u
		? {
				input: count(u.promptTokenCount),
				output: count(u.candidatesTokenCount) + count(u.thoughtsTokenCount)
			}
		: undefined;
	return { text, usage };
}

/** Splits a server-sent-event stream into its `data:` payloads, across any chunk boundaries. */
export async function* sseData(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = '';
	const drain = function* (final: boolean): Generator<string> {
		for (;;) {
			const match = /\r?\n\r?\n/.exec(buffer);
			let event: string;
			if (match) {
				event = buffer.slice(0, match.index);
				buffer = buffer.slice(match.index + match[0].length);
			} else if (final && buffer.trim()) {
				event = buffer;
				buffer = '';
			} else return;
			const data = event
				.split(/\r?\n/)
				.filter((line) => line.startsWith('data:'))
				.map((line) => line.slice(5).replace(/^ /, ''))
				.join('\n');
			if (data) yield data;
		}
	};
	try {
		for (;;) {
			const { value, done } = await reader.read();
			if (done) break;
			buffer += decoder.decode(value, { stream: true });
			yield* drain(false);
		}
		buffer += decoder.decode();
		yield* drain(true);
	} finally {
		reader.releaseLock();
	}
}

export class GeminiError extends Error {
	constructor(
		message: string,
		readonly kind: 'key' | 'model' | 'limit' | 'blocked' | 'offline' | 'other'
	) {
		super(message);
	}
}

function failure(status: number): GeminiError {
	if (status === 401 || status === 403)
		return new GeminiError('Google refused the API key. Check it in Settings.', 'key');
	if (status === 404)
		return new GeminiError('This model is not available to your key. Choose another model.', 'model');
	if (status === 429)
		return new GeminiError(
			'Google says this key has reached its limit for now. Wait a moment, or check your quota.',
			'limit'
		);
	if (status >= 500)
		return new GeminiError('Google had a problem answering. Try again in a moment.', 'other');
	return new GeminiError(`Google refused the request (${status}).`, 'other');
}

/**
 * Streams an answer. Yields text as it arrives and the token counts when Google reports them.
 * A model that does not take the thinking setting is asked again without it.
 */
export async function* streamAnswer(
	input: { key: string; model: string; request: GeminiRequest; signal?: AbortSignal },
	fetcher: typeof fetch = fetch
): AsyncGenerator<StreamChunk> {
	const send = (request: GeminiRequest) =>
		fetcher(`${BASE}/models/${encodeURIComponent(input.model)}:streamGenerateContent?alt=sse`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', 'x-goog-api-key': input.key },
			body: JSON.stringify(request),
			signal: input.signal,
			referrerPolicy: 'no-referrer',
			credentials: 'omit'
		});

	let res: Response;
	try {
		res = await send(input.request);
		if (res.status === 400 && input.request.generationConfig.thinkingConfig) {
			res = await send({ ...input.request, generationConfig: {} });
		}
	} catch (e) {
		if ((e as { name?: string })?.name === 'AbortError') throw e;
		throw new GeminiError('Google could not be reached. Check your connection and try again.', 'offline');
	}
	if (!res.ok || !res.body) throw failure(res.status);

	let any = false;
	for await (const payload of sseData(res.body)) {
		const chunk = readChunk(payload);
		if (!chunk) continue;
		if (chunk.text) any = true;
		if (chunk.text || chunk.usage) yield chunk;
	}
	if (!any)
		throw new GeminiError(
			'Google returned no answer. It may have declined the question; try rewording it.',
			'blocked'
		);
}
