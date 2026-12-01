<script lang="ts">
	// Ask Gemini about the passage in view (Phase 5). Optional: without a key this is one quiet
	// card, and nothing else in the workspace changes. Requests go from this browser straight to
	// Google with the reader's own key; nothing passes through scripture.works (PS-18).
	import { tick, untrack } from 'svelte';
	import Markdown from '#lib/components/study/Markdown.svelte';
	import { GeminiError, streamAnswer } from '#lib/gemini/client.js';
	import { DEPTHS, MODELS, modelOf, usageLine } from '#lib/gemini/models.js';
	import {
		QUICK_PROMPTS,
		buildRequest,
		groundingCut,
		type Grounding,
		type Turn
	} from '#lib/gemini/prompt.js';
	import { gemini } from '#lib/stores/gemini.svelte.js';

	export interface Scope {
		id: string;
		/** What the context bar shows: "John 3:16", "John 3". */
		label: string;
		/** The verses sent with a question in this scope. */
		grounding: () => Grounding | null;
	}

	let {
		scopes,
		translations = '',
		getNote,
		onsave,
		saveTo = '',
		ask
	}: {
		/** The first is the one in use until the reader picks another. */
		scopes: Scope[];
		/** The texts attached, for the context bar: "BSB, KJV, Hebrew WLC". */
		translations?: string;
		/** The reader's own note on the passage, when there is somewhere to read it from. */
		getNote?: () => string;
		/** Saves an answer into the passage's note; absent where there is no note to save into. */
		onsave?: (markdown: string, model: string) => 'saved' | 'waiting';
		/** Where a saved answer goes: "John 3:16". */
		saveTo?: string;
		/** A question to ask at once, such as a lineage trace; a new `token` asks again. */
		ask?: { question: string; token: number } | null;
	} = $props();

	interface Answer extends Turn {
		id: number;
		model: string;
		scope: string;
		status: 'streaming' | 'done' | 'stopped' | 'error';
		error?: string;
		saved?: 'saved' | 'waiting';
	}

	$effect(() => gemini.init());

	let scopeId = $state<string>('');
	let includeNote = $state(false);
	let question = $state('');
	let answers = $state<Answer[]>([]);
	let said = $state('');
	let controller: AbortController | null = null;
	let inputEl = $state<HTMLTextAreaElement>();
	let nextId = 0;

	const NONE = 'none';
	const scope = $derived(
		scopeId === NONE ? null : (scopes.find((s) => s.id === scopeId) ?? scopes[0] ?? null)
	);
	const busy = $derived(answers.some((a) => a.status === 'streaming'));
	const choices = $derived(MODELS.filter((m) => m.answers));
	const known = (id: string) => gemini.available.length === 0 || gemini.available.includes(id);

	async function send(text: string) {
		const asked = text.trim();
		if (!asked || busy || !gemini.active) return;
		const grounding = scope ? scope.grounding() : null;
		const note = includeNote && getNote ? getNote().trim() : '';
		const model = gemini.model;
		const history = answers
			.filter((a) => a.status === 'done')
			.map(({ question: q, answer }) => ({ question: q, answer }));
		const request = buildRequest({
			grounding: grounding ? { ...grounding, note: note || undefined } : null,
			question: asked,
			history,
			depth: gemini.depth
		});
		const answer: Answer = {
			id: nextId++,
			question: asked,
			answer: '',
			model,
			scope: scope?.label ?? 'No passage',
			status: 'streaming'
		};
		answers = [...answers, answer];
		const mine = answers[answers.length - 1];
		question = '';
		controller = new AbortController();
		try {
			for await (const chunk of streamAnswer({
				key: gemini.key,
				model,
				request,
				signal: controller.signal
			})) {
				if (chunk.text) mine.answer += chunk.text;
				// Google repeats the running count; only the last is the answer's total.
				if (chunk.usage) usage = chunk.usage;
			}
			mine.status = 'done';
			said = 'Answer ready.';
		} catch (e) {
			if ((e as { name?: string })?.name === 'AbortError') {
				mine.status = mine.answer ? 'stopped' : 'error';
				mine.error = mine.answer ? undefined : 'Stopped before any answer arrived.';
				said = 'Stopped.';
			} else {
				mine.status = 'error';
				mine.error = e instanceof GeminiError ? e.message : 'Something went wrong while asking Google.';
				if (e instanceof GeminiError && e.kind === 'key') gemini.refused();
				said = mine.error;
			}
		} finally {
			controller = null;
			if (usage) gemini.count(model, usage.input, usage.output);
			usage = null;
		}
	}
	let usage: { input: number; output: number } | null = null;

	// A question handed in from outside (a lineage trace) is asked once per token.
	let asked = -1;
	$effect(() => {
		const request = ask;
		if (!request || request.token === asked || !gemini.ready) return;
		if (!gemini.active) return;
		asked = request.token;
		untrack(() => void send(request.question));
	});

	// Leaving the panel stops an answer still arriving.
	$effect(() => () => controller?.abort());

	function save(answer: Answer) {
		if (!onsave) return;
		answer.saved = onsave(answer.answer, answer.model);
		said =
			answer.saved === 'saved'
				? `Saved to your note on ${saveTo}.`
				: `Open your notes to finish saving to ${saveTo}.`;
	}

	async function clear() {
		controller?.abort();
		answers = [];
		await tick();
		inputEl?.focus();
	}
</script>

<section class="gemini" aria-label="Ask Gemini">
	{#if !gemini.ready}
		<p class="quiet">&nbsp;</p>
	{:else if !gemini.active}
		<div class="invite">
			<h3><span aria-hidden="true">✦</span> Google Gemini</h3>
			{#if gemini.status === 'invalid'}
				<p>Google no longer accepts the key kept in this browser. Check it in Settings.</p>
			{:else if gemini.status === 'unverified' || gemini.status === 'verifying'}
				<p>The key kept in this browser has not been verified yet.</p>
			{:else}
				<p>
					Bring your own API key to ask about the passage you are reading: why translations differ, what the
					Hebrew or Greek says, where a text is taken up again.
				</p>
				<p class="small">Optional. Everything else here works without it.</p>
			{/if}
			<button type="button" class="primary" onclick={() => (gemini.settingsOpen = true)}>
				{gemini.status === 'missing' ? 'Add API key in Settings' : 'Open Settings'}
			</button>
		</div>
	{:else}
		<div class="context">
			<label class="scope">
				<span>Scope</span>
				<select bind:value={scopeId} aria-label="Passage sent with your question">
					{#each scopes as s, i (s.id)}<option value={i === 0 ? '' : s.id}>{s.label}</option>{/each}
					<option value={NONE}>No passage</option>
				</select>
			</label>
			{#if scope && translations}<p class="texts"><span>Translations</span> {translations}</p>{/if}
			{#if scope && groundingCut(scope.grounding())}
				<p class="texts">This passage is longer than can be sent; its first part goes with your question.</p>
			{/if}
			{#if getNote}
				<label class="check">
					<input type="checkbox" bind:checked={includeNote} />
					<span>Include my note on this passage{includeNote ? ' (sent to Google)' : ''}</span>
				</label>
			{/if}
			<div class="row">
				<label class="model">
					<span class="sr-only">Model</span>
					<select value={gemini.model} onchange={(e) => gemini.setModel(e.currentTarget.value)}>
						{#each choices as m (m.id)}
							<option value={m.id}>{m.label}{known(m.id) ? '' : ' (not offered to your key)'}</option>
						{/each}
						{#if !modelOf(gemini.model)}<option value={gemini.model}>{gemini.model}</option>{/if}
					</select>
				</label>
				<div class="seg" role="group" aria-label="Thinking depth">
					{#each DEPTHS as d (d.id)}
						<button type="button" aria-pressed={gemini.depth === d.id} onclick={() => gemini.setDepth(d.id)}>
							{d.label}
						</button>
					{/each}
				</div>
			</div>
			<p class="use">{modelOf(gemini.model)?.use ?? ''}</p>
		</div>

		{#if answers.length}
			<ol class="answers">
				{#each answers as a (a.id)}
					<li aria-busy={a.status === 'streaming'}>
						<p class="q">{a.question}</p>
						<p class="meta">{a.scope} · {modelOf(a.model)?.label ?? a.model}</p>
						{#if a.answer}<Markdown source={a.answer} citations />{/if}
						{#if a.status === 'streaming'}
							<p class="state">{a.answer ? 'Writing…' : 'Thinking…'}</p>
						{:else if a.status === 'error'}
							<p class="state error" role="alert">{a.error}</p>
						{:else if a.status === 'stopped'}
							<p class="state">Stopped.</p>
						{/if}
						{#if onsave && a.answer && a.status !== 'streaming'}
							<p class="acts">
								{#if a.saved === 'saved'}
									<span class="done">Saved to your note on {saveTo} ✓</span>
								{:else if a.saved === 'waiting'}
									<span class="done">Open your notes below Compare to finish saving.</span>
								{:else}
									<button type="button" onclick={() => save(a)}>
										<span aria-hidden="true">✦</span> Save insight to passage notes
									</button>
								{/if}
							</p>
						{/if}
					</li>
				{/each}
			</ol>
		{/if}

		<div class="chips" role="group" aria-label="Quick questions">
			{#each QUICK_PROMPTS as p (p.id)}
				<button type="button" disabled={busy || !scope} onclick={() => send(p.question)}>
					<span aria-hidden="true">✦</span>
					{p.label}
				</button>
			{/each}
		</div>

		<form
			class="ask"
			onsubmit={(e) => {
				e.preventDefault();
				void send(question);
			}}
		>
			<label class="sr-only" for="gemini-question">Your question</label>
			<textarea
				id="gemini-question"
				bind:this={inputEl}
				bind:value={question}
				rows="2"
				maxlength="4000"
				placeholder={scope ? `Ask about ${scope.label}…` : 'Ask a question…'}
				onkeydown={(e) => {
					if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
						e.preventDefault();
						void send(question);
					}
				}}></textarea>
			<div class="send">
				{#if answers.length}<button type="button" class="plain" onclick={clear}>Clear</button>{/if}
				{#if busy}
					<button type="button" class="primary" onclick={() => controller?.abort()}>Stop</button>
				{:else}
					<button type="submit" class="primary" disabled={!question.trim()}>Ask</button>
				{/if}
			</div>
		</form>
		<p class="telemetry">{usageLine(gemini.usage)}</p>
		<p class="small">
			Sent from this browser to Google with your key. Answers can be wrong: check them against the text.
		</p>
	{/if}
	<p class="sr-only" role="status">{said}</p>
</section>

<style>
	.gemini {
		display: grid;
		gap: 0.75rem;
		min-width: 0;
	}
	p,
	h3 {
		margin: 0;
	}
	.invite {
		display: grid;
		gap: 0.5rem;
		justify-items: start;
		padding: 1rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-surface);
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--text-body);
	}
	.invite h3 {
		font-family: var(--serif);
		font-size: 1.1875rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.invite h3 span {
		color: var(--accent-gold);
	}
	.small,
	.use,
	.texts,
	.meta,
	.state {
		font-size: 0.75rem;
		line-height: 1.5;
		color: var(--text-secondary);
	}
	.primary {
		min-height: 2rem;
		padding: 0 0.875rem;
		border: 1px solid var(--gold-edge);
		border-radius: 6px;
		background: var(--accent-gold);
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--bg-canvas);
		transition: transform 0.12s var(--ease-out);
	}
	.primary:active:not(:disabled) {
		transform: translateY(1px);
	}
	.primary:disabled {
		opacity: 0.5;
	}
	.context {
		display: grid;
		gap: 0.5rem;
		padding-bottom: 0.75rem;
		border-bottom: 1px solid var(--border-subtle);
	}
	.scope,
	.texts {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		min-width: 0;
	}
	.scope span,
	.texts span {
		flex: none;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	select {
		min-width: 0;
		min-height: 1.75rem;
		padding: 0 0.5rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
		font-size: 0.8125rem;
		color: var(--text-primary);
	}
	.scope select {
		flex: 1;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.model {
		flex: 1;
		min-width: 9rem;
	}
	.model select {
		width: 100%;
	}
	.seg {
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
	}
	.seg button {
		min-height: 1.5rem;
		padding: 0 0.5rem;
		border-radius: 3px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.seg button[aria-pressed='true'] {
		color: var(--text-primary);
		background: var(--bg-hover);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	.check {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.75rem;
		color: var(--text-body);
	}
	.check input {
		accent-color: var(--accent-gold);
	}
	.answers {
		display: grid;
		gap: 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.answers li {
		display: grid;
		gap: 0.375rem;
		min-width: 0;
	}
	.answers li + li {
		padding-top: 1rem;
		border-top: 1px solid var(--border-subtle);
	}
	.q {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.state.error {
		color: var(--status-error);
	}
	.acts button,
	.plain {
		min-height: 1.75rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-body);
		text-decoration: underline;
		text-decoration-color: var(--border-active);
		text-underline-offset: 0.2em;
	}
	.acts button:hover,
	.plain:hover {
		color: var(--gold-pale);
	}
	.acts button span {
		color: var(--accent-gold);
	}
	.done {
		font-size: 0.75rem;
		color: var(--status-done);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
	.chips button {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-body);
		text-align: start;
	}
	.chips button:hover:not(:disabled) {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.chips button:disabled {
		opacity: 0.5;
	}
	.chips button span {
		color: var(--accent-gold);
	}
	.ask {
		display: grid;
		gap: 0.5rem;
	}
	textarea {
		width: 100%;
		padding: 0.5rem 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
		font: inherit;
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--text-primary);
		resize: vertical;
	}
	.send {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.75rem;
	}
	.telemetry {
		padding-top: 0.5rem;
		border-top: 1px solid var(--border-subtle);
		font-family: var(--mono);
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	@media (pointer: coarse) {
		.primary,
		select,
		.chips button,
		.seg button,
		.acts button,
		.plain {
			min-height: 2.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.primary {
			transition: none;
		}
	}
</style>
