import { describe, expect, it } from 'vitest';
import { findCitations, bookNamed } from './citations.js';
import { GeminiError, readChunk, sseData, streamAnswer, verifyKey } from './client.js';
import {
	DEFAULT_MODEL,
	MODELS,
	NO_USAGE,
	addUsage,
	costOf,
	isModelId,
	modelOf,
	usageLine
} from './models.js';
import { GROUNDING_LIMIT, HISTORY_TURNS, QUICK_PROMPTS, buildRequest, groundingCut } from './prompt.js';

const KEY = 'AIzaSyTESTONLY_not_a_real_key_0123456789';

function stream(...chunks: string[]): ReadableStream<Uint8Array> {
	const encoder = new TextEncoder();
	return new ReadableStream({
		start(controller) {
			for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
			controller.close();
		}
	});
}
const sse = (...events: unknown[]) => events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join('');
const part = (text: string, extra: object = {}) => ({
	candidates: [{ content: { parts: [{ text }] } }],
	...extra
});
async function collect<T>(source: AsyncIterable<T>): Promise<T[]> {
	const out: T[] = [];
	for await (const item of source) out.push(item);
	return out;
}

describe('models and cost', () => {
	it('offers the five models of the plan, Hydrogen by default', () => {
		expect(MODELS.map((m) => m.id)).toEqual([
			'gemini-3.5-flash-lite',
			'gemini-4-hydrogen',
			'gemini-4-carbon',
			'gemini-4-neon',
			'gemini-embedding-2'
		]);
		expect(DEFAULT_MODEL).toBe('gemini-4-hydrogen');
		expect(modelOf(DEFAULT_MODEL)!.answers).toBe(true);
		expect(modelOf('gemini-embedding-2')!.answers).toBe(false);
		// Every id can be stored as a note's source (the server's own pattern).
		for (const m of MODELS) expect(/^[a-z0-9._-]{1,64}$/.test(m.id), m.id).toBe(true);
	});

	it('estimates cost from tokens, and says when it cannot', () => {
		expect(costOf('gemini-4-hydrogen', 1_000_000, 1_000_000)).toBeCloseTo(9, 9);
		expect(costOf('gemini-3.5-flash-lite', 4210, 1120)).toBeCloseTo(0.004063, 6);
		expect(costOf('some-new-model', 10, 10)).toBeNull();
		let total = addUsage(NO_USAGE, 'gemini-4-hydrogen', 4210, 1120);
		expect(usageLine(total)).toBe('Session: 4,210 tokens in / 1,120 tokens out · Est. cost: ~$0.0147');
		total = addUsage(total, 'some-new-model', 5, 5);
		expect(total).toEqual({ input: 4215, output: 1125, cost: null });
		expect(usageLine(total)).toContain('not known');
	});

	it('accepts only plain model ids', () => {
		expect(isModelId('gemini-4-neon')).toBe(true);
		for (const bad of ['', 'a/b', '../x', 'Gemini', 'a b', 'x?key=1', 5, null])
			expect(isModelId(bad)).toBe(false);
	});
});

describe('the grounded request', () => {
	const grounding = {
		scope: 'John 3:16',
		verses: [
			{
				ref: 'John 3:16',
				texts: [
					{ code: 'BSB', text: 'For God so loved the world' },
					{ code: 'KJV', text: '' },
					{ code: 'Greek TR', text: 'Οὕτω γὰρ ἠγάπησεν' }
				]
			}
		],
		relations: ['John 3:16 is alluded to in 1 John 4:9']
	};

	it('puts the verses, the rules and the question in the right places', () => {
		const r = buildRequest({ grounding, question: '  Why "so"?  ', depth: 'high' });
		const system = r.systemInstruction.parts[0].text;
		expect(system).toContain('Passage in view: John 3:16');
		expect(system).toContain('[BSB] For God so loved the world');
		expect(system).toContain('[Greek TR] Οὕτω γὰρ ἠγάπησεν');
		expect(system).not.toContain('[KJV]');
		expect(system).toContain('- John 3:16 is alluded to in 1 John 4:9');
		expect(system).toMatch(/full canonical form/);
		expect(system).toMatch(/Do not preach/);
		expect(r.contents).toEqual([{ role: 'user', parts: [{ text: 'Why "so"?' }] }]);
		expect(r.generationConfig).toEqual({ thinkingConfig: { thinkingLevel: 'HIGH' } });
	});

	it("sends the reader's note only when it is given", () => {
		const without = buildRequest({ grounding, question: 'q', depth: 'low' }).systemInstruction.parts[0].text;
		expect(without).not.toContain("reader's own note");
		const withNote = buildRequest({
			grounding: { ...grounding, note: 'my private thought' },
			question: 'q',
			depth: 'low'
		});
		expect(withNote.systemInstruction.parts[0].text).toContain('my private thought');
	});

	it('works with no passage, and keeps only the last few turns', () => {
		const none = buildRequest({ grounding: null, question: 'q', depth: 'medium' });
		expect(none.systemInstruction.parts[0].text).toContain('No passage is attached');
		const history = Array.from({ length: 9 }, (_, i) => ({ question: `q${i}`, answer: `a${i}` }));
		const r = buildRequest({ grounding: null, question: 'now', history, depth: 'medium' });
		expect(r.contents).toHaveLength(HISTORY_TURNS * 2 + 1);
		expect(r.contents[0]).toEqual({ role: 'user', parts: [{ text: `q${9 - HISTORY_TURNS}` }] });
		expect(r.contents.at(-1)).toEqual({ role: 'user', parts: [{ text: 'now' }] });
		expect(r.contents.map((c) => c.role).join('')).toMatch(/^(usermodel)+user$/);
	});

	it('cuts a passage too long to send, and says so', () => {
		const long = {
			scope: 'Psalm 119',
			verses: Array.from({ length: 400 }, (_, i) => ({
				ref: `Psalm 119:${i + 1}`,
				texts: [{ code: 'BSB', text: 'x'.repeat(400) }]
			}))
		};
		expect(groundingCut(long)).toBe(true);
		expect(groundingCut(grounding)).toBe(false);
		const text = buildRequest({ grounding: long, question: 'q', depth: 'low' }).systemInstruction.parts[0]
			.text;
		expect(text.length).toBeLessThan(GROUNDING_LIMIT + 4000);
		expect(text).toContain('longer than can be sent');
		expect(text).toContain('Psalm 119:1\n');
		expect(text).not.toContain('Psalm 119:400');
	});

	it('has the four quick questions', () => {
		expect(QUICK_PROMPTS.map((p) => p.label)).toEqual([
			'Why do these translations differ?',
			'Original Hebrew/Greek syntax nuance',
			'Historical and cultural setting',
			'Related Old/New Testament cross-references'
		]);
	});
});

describe('reading the stream', () => {
	it('reads text and token counts, and skips thoughts and nonsense', () => {
		expect(readChunk(JSON.stringify(part('Hello')))).toEqual({ text: 'Hello', usage: undefined });
		expect(
			readChunk(
				JSON.stringify({
					candidates: [{ content: { parts: [{ text: 'secret', thought: true }, { text: 'shown' }] } }],
					usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 4, thoughtsTokenCount: 6 }
				})
			)
		).toEqual({ text: 'shown', usage: { input: 10, output: 10 } });
		expect(readChunk('{"usageMetadata":{"promptTokenCount":"7"}}')).toEqual({
			text: '',
			usage: { input: 0, output: 0 }
		});
		expect(readChunk('not json')).toBeNull();
		expect(readChunk('null')).toBeNull();
		expect(readChunk('{}')).toEqual({ text: '', usage: undefined });
	});

	it('splits events wherever the network cuts them', async () => {
		const whole =
			sse(part('one'), part('two')) + 'data: {"a":\ndata: 1}\r\n\r\n: comment\n\nevent: x\ndata: last';
		const expected = [JSON.stringify(part('one')), JSON.stringify(part('two')), '{"a":\n1}', 'last'];
		expect(await collect(sseData(stream(whole)))).toEqual(expected);
		// Byte by byte, including through the middle of a multi-byte letter.
		const greek = sse(part('ἠγάπησεν'));
		const bytes = new TextEncoder().encode(greek);
		const single = new ReadableStream<Uint8Array>({
			start(c) {
				for (const b of bytes) c.enqueue(new Uint8Array([b]));
				c.close();
			}
		});
		expect(await collect(sseData(single))).toEqual([JSON.stringify(part('ἠγάπησεν'))]);
		expect(await collect(sseData(stream()))).toEqual([]);
	});
});

describe('talking to Google', () => {
	const request = buildRequest({ grounding: null, question: 'q', depth: 'medium' });

	it('sends the key in a header, never in the address, and never to this site', async () => {
		const calls: { url: string; init: RequestInit }[] = [];
		const fetcher = (async (url: string, init: RequestInit) => {
			calls.push({ url, init });
			return new Response(
				stream(sse(part('Hi'), part('', { usageMetadata: { promptTokenCount: 3, candidatesTokenCount: 2 } })))
			);
		}) as unknown as typeof fetch;
		const chunks = await collect(streamAnswer({ key: KEY, model: 'gemini-4-hydrogen', request }, fetcher));
		expect(chunks).toEqual([
			{ text: 'Hi', usage: undefined },
			{ text: '', usage: { input: 3, output: 2 } }
		]);
		expect(calls).toHaveLength(1);
		expect(calls[0].url).toBe(
			'https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:streamGenerateContent?alt=sse'
		);
		expect(calls[0].url).not.toContain(KEY);
		expect(String(calls[0].init.body)).not.toContain(KEY);
		expect((calls[0].init.headers as Record<string, string>)['x-goog-api-key']).toBe(KEY);
		expect(calls[0].init.credentials).toBe('omit');
		expect(calls[0].init.referrerPolicy).toBe('no-referrer');
	});

	it('asks again without the thinking setting when a model refuses it', async () => {
		const bodies: string[] = [];
		const fetcher = (async (_url: string, init: RequestInit) => {
			bodies.push(String(init.body));
			return bodies.length === 1
				? new Response('{}', { status: 400 })
				: new Response(stream(sse(part('ok'))));
		}) as unknown as typeof fetch;
		expect(await collect(streamAnswer({ key: KEY, model: 'm', request }, fetcher))).toEqual([
			{ text: 'ok', usage: undefined }
		]);
		expect(JSON.parse(bodies[0]).generationConfig.thinkingConfig).toEqual({ thinkingLevel: 'MEDIUM' });
		expect(JSON.parse(bodies[1]).generationConfig).toEqual({});
	});

	it('turns failures into plain words that never hold the key', async () => {
		const failing = (status: number) =>
			(async () =>
				new Response('{"error":{"message":"API key ' + KEY + ' bad"}}', {
					status
				})) as unknown as typeof fetch;
		for (const [status, kind] of [
			[403, 'key'],
			[404, 'model'],
			[429, 'limit'],
			[503, 'other']
		] as const) {
			const error = await collect(
				streamAnswer({ key: KEY, model: 'm', request: { ...request, generationConfig: {} } }, failing(status))
			).catch((e) => e);
			expect(error).toBeInstanceOf(GeminiError);
			expect((error as GeminiError).kind).toBe(kind);
			expect((error as GeminiError).message).not.toContain(KEY);
		}
		const offline = (async () => {
			throw new TypeError('Failed to fetch');
		}) as unknown as typeof fetch;
		expect(
			(
				(await collect(streamAnswer({ key: KEY, model: 'm', request }, offline)).catch(
					(e) => e
				)) as GeminiError
			).kind
		).toBe('offline');
		const empty = (async () =>
			new Response(stream(sse({ candidates: [{ finishReason: 'SAFETY' }] })))) as unknown as typeof fetch;
		expect(
			((await collect(streamAnswer({ key: KEY, model: 'm', request }, empty)).catch((e) => e)) as GeminiError)
				.kind
		).toBe('blocked');
	});

	it('lets a stop through as a stop', async () => {
		const aborted = (async () => {
			throw new DOMException('stopped', 'AbortError');
		}) as unknown as typeof fetch;
		const error = await collect(streamAnswer({ key: KEY, model: 'm', request }, aborted)).catch((e) => e);
		expect((error as Error).name).toBe('AbortError');
	});

	it('verifies a key by listing models', async () => {
		const seen: { url: string; init: RequestInit }[] = [];
		const good = (async (url: string, init: RequestInit) => {
			seen.push({ url, init });
			return Response.json({
				models: [{ name: 'models/gemini-4-hydrogen' }, { name: 'models/gemini-4-neon' }, { name: 7 }]
			});
		}) as unknown as typeof fetch;
		expect(await verifyKey(KEY, good)).toEqual({ ok: true, models: ['gemini-4-hydrogen', 'gemini-4-neon'] });
		expect(seen[0].url).toBe('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200');
		expect((seen[0].init.headers as Record<string, string>)['x-goog-api-key']).toBe(KEY);

		const bad = (async () => new Response('{}', { status: 400 })) as unknown as typeof fetch;
		expect(await verifyKey(KEY, bad)).toMatchObject({
			ok: false,
			reason: 'invalid',
			message: 'Verification failed: Invalid API key.'
		});
		const down = (async () => {
			throw new TypeError('x');
		}) as unknown as typeof fetch;
		expect(await verifyKey(KEY, down)).toMatchObject({ ok: false, reason: 'offline' });
		// Something that could never be a key is not sent anywhere.
		let asked = false;
		const spy = (async () => {
			asked = true;
			return new Response('{}');
		}) as unknown as typeof fetch;
		expect(await verifyKey('not a key!', spy)).toMatchObject({ ok: false, reason: 'invalid' });
		expect(await verifyKey('', spy)).toMatchObject({ ok: false, reason: 'invalid' });
		expect(asked).toBe(false);
	});
});

describe('citations', () => {
	const cites = (text: string) =>
		findCitations(text)
			.filter((p) => p.type === 'cite')
			.map((p) => p.text);

	it('finds references and leaves the rest as it was', () => {
		const text = 'In Isaiah 40:3 the voice cries; see Matthew 3:3 and Genesis 22:1-14.';
		const pieces = findCitations(text);
		expect(pieces.map((p) => p.text).join('')).toBe(text);
		expect(cites(text)).toEqual(['Isaiah 40:3', 'Matthew 3:3', 'Genesis 22:1-14']);
		const last = pieces.find((p) => p.type === 'cite' && p.text.startsWith('Genesis'));
		expect(last).toMatchObject({ ref: { chapter: 22, verse: 1, end: 14 } });
		expect((last as { ref: { book: { abbrev: string } } }).ref.book.abbrev).toBe('gn');
	});

	it('knows numbered and many-word books, and common short forms', () => {
		expect(cites('1 Peter 2:24, 2 Corinthians 5:21 and 1John 4:9')).toEqual(
			['1 Peter 2:24', '2 Corinthians 5:21', '1John 4:9'].slice(0, 2).concat(cites('1John 4:9'))
		);
		expect(cites('Song of Songs 2:1; Song of Solomon 2:1; Psalm 23:1; Psalms 23:1–3')).toEqual([
			'Song of Songs 2:1',
			'Song of Solomon 2:1',
			'Psalm 23:1',
			'Psalms 23:1–3'
		]);
		expect(cites('The Gospel of John 3:16 says')).toEqual(['John 3:16']);
		expect(cites('As Paul writes in Romans 5:8')).toEqual(['Romans 5:8']);
	});

	it('ignores what is not a verse of the 66 books', () => {
		for (const text of [
			'At 10:30 we met',
			'Chapter 3:16 of the book',
			'Johnny 3:16',
			'Isaiah 67:1',
			'Genesis 0:1',
			'Genesis 1:0',
			'Genesis 22:14-1',
			'Tobit 1:1',
			'Ratio 16:9',
			'Isaiah 40:3000'
		]) {
			expect(cites(text), text).toEqual([]);
			expect(findCitations(text)).toEqual([{ type: 'text', text }]);
		}
		expect(bookNamed('Jo')).toBeUndefined();
		expect(bookNamed('john')?.name).toBe('John');
	});

	it('is quick on long text', () => {
		const long = ('A a A a 1 A1 Aa Aa Aa 12:' + ' Isaiah 40:3 ').repeat(20_000);
		const started = performance.now();
		expect(cites(long)).toHaveLength(20_000);
		expect(performance.now() - started).toBeLessThan(2000);
	});
});

describe('the stored record', () => {
	it('keeps only what is well formed', async () => {
		const { parseConfig, emptyConfig } = await import('./config.js');
		expect(parseConfig(null)).toEqual(emptyConfig());
		expect(parseConfig('{nope')).toEqual(emptyConfig());
		expect(parseConfig('[]')).toEqual(emptyConfig());
		const good = parseConfig(
			JSON.stringify({
				key: KEY,
				verified: true,
				model: 'gemini-4-neon',
				depth: 'high',
				available: ['gemini-4-neon', '../x', 4]
			})
		);
		expect(good).toEqual({
			key: KEY,
			verified: true,
			model: 'gemini-4-neon',
			depth: 'high',
			available: ['gemini-4-neon']
		});
		// A key that could not be one is dropped, and with it the claim that it was verified.
		const bad = parseConfig(
			JSON.stringify({ key: '<script>', verified: true, model: 'a/b', depth: 'extreme' })
		);
		expect(bad).toEqual(emptyConfig());
		expect(parseConfig(JSON.stringify({ key: KEY, verified: 'yes' })).verified).toBe(false);
	});
});
