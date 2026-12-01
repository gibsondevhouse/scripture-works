<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { page } from '$app/state';
	import SignInPrompt from '#lib/components/account/SignInPrompt.svelte';
	import LockedPlaceholder from '#lib/components/vault/LockedPlaceholder.svelte';
	import SetPassphrasePanel from '#lib/components/vault/SetPassphrasePanel.svelte';
	import UnlockPanel from '#lib/components/vault/UnlockPanel.svelte';
	import { decryptField, encryptField } from '#lib/crypto/envelope.js';
	import { vault } from '#lib/stores/vault.svelte.js';
	import { noteDrafts } from '#lib/study/drafts.svelte.js';
	import { ago, parseStamp } from '#lib/study/time.js';
	import Markdown from './Markdown.svelte';

	// One living note per verse (Subphase 3.4): the editor holds the verse's newest note and saves it
	// a moment after typing stops, on leaving the field, and on moving to another verse. Older notes
	// on the verse are listed below and can be opened to edit; New note starts another.

	let {
		bookAbbrev,
		chapter,
		verse
	}: {
		bookAbbrev: string;
		chapter: number;
		verse: number;
	} = $props();

	interface NoteItem {
		id: string;
		verseStart: number;
		verseEnd: number;
		bodyEnc: string;
		updatedAt: string;
		body: string | null;
	}

	/** Everything a save needs, taken when it is asked for, so a later verse change can't alter it. */
	interface Snapshot {
		key: string;
		id: string;
		text: string;
		userId: string;
		cryptoKey: CryptoKey;
		bookAbbrev: string;
		chapter: number;
		verse: number;
		/** The model that helped write this note, when an AI answer was saved into it. */
		model: string | null;
	}

	const DEBOUNCE = 400;
	// At most one save a second per note while someone keeps pausing mid-sentence.
	const MIN_GAP = 1000;

	let notes = $state<NoteItem[]>([]);
	let loaded = $state(false);
	/** The note in the editor; `saved` is false until the server first holds it. */
	let current = $state<{ id: string; saved: boolean }>({ id: crypto.randomUUID(), saved: false });
	let text = $state('');
	/** What the server holds for the current note. */
	let savedText = $state('');
	let updatedAt = $state<string | null>(null);
	let saving = $state(false);
	let failed = $state(false);
	let view = $state<'write' | 'preview'>('write');
	let sectionEl = $state<HTMLElement>();
	let textareaEl = $state<HTMLTextAreaElement>();

	const here = () => noteDrafts.key(page.data.user?.id ?? '', bookAbbrev, chapter, verse);
	const dirty = $derived(text !== savedText && (current.saved || text.trim() !== ''));

	// Every note on this verse except the one in the editor. A note whose newest words have not
	// reached the server yet shows those words, marked as not saved, so nothing written is ever out
	// of sight; that includes a note that has never been saved at all, which the server's list
	// cannot name.
	const waiting = $derived(page.data.user && vault.status === 'unlocked' ? noteDrafts.list(here()) : []);
	const others = $derived.by(() => {
		const unsavedFor = (id: string) => waiting.find((d) => d.id === id)?.text ?? null;
		const listed = notes
			.filter((n) => n.id !== current.id)
			.map((n) => ({ note: n, unsaved: n.body === null ? null : unsavedFor(n.id) }))
			.filter(({ note, unsaved }) => note.body === null || note.body.trim() || unsaved !== null);
		if (!loaded) return listed;
		const unsent = waiting
			.filter((d) => d.id !== current.id && !notes.some((n) => n.id === d.id))
			.map((d) => ({
				note: { id: d.id, verseStart: verse, verseEnd: verse, bodyEnc: '', updatedAt: '', body: '' },
				unsaved: d.text as string | null
			}));
		return [...unsent, ...listed];
	});

	// "Updated 4 minutes ago" moves on by itself.
	let now = $state(new Date());
	$effect(() => {
		const timer = setInterval(() => (now = new Date()), 30_000);
		return () => clearInterval(timer);
	});

	// ---- an AI answer saved into the note (Subphase 5.3) ----

	/** Notes that hold a saved AI answer, and the model it came from, for this visit. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping, never shown
	const aiModels = new Map<string, string>();
	/** An answer waiting for the notes to be signed in to, unlocked and loaded. */
	let pendingInsight = $state.raw<{ markdown: string; model: string; key: string } | null>(null);

	/** The note in the editor, for a reader who chooses to send it with a question. */
	export function noteText(): string {
		return vault.status === 'unlocked' && loaded ? text : '';
	}

	/**
	 * Appends an AI answer to this verse's note. It is saved like anything typed here: encrypted
	 * in the browser first. When the notes are not open yet, the answer waits until they are.
	 */
	export function appendInsight(markdown: string, model: string): 'saved' | 'waiting' {
		const insight = { markdown, model, key: here() };
		if (page.data.user && vault.status === 'unlocked' && loaded) {
			applyInsight(insight);
			return 'saved';
		}
		pendingInsight = insight;
		return 'waiting';
	}

	function applyInsight(insight: { markdown: string; model: string }) {
		const block = `### ✦ Gemini insight (${insight.model})\n\n${insight.markdown.trim()}\n`;
		text = text.trim() ? `${text.trimEnd()}\n\n---\n\n${block}` : block;
		aiModels.set(current.id, insight.model);
		keep();
		flush();
	}

	$effect(() => {
		const waiting = pendingInsight;
		if (!waiting || !loaded || vault.status !== 'unlocked' || !page.data.user) return;
		untrack(() => {
			pendingInsight = null;
			// Only onto the verse it was asked about.
			if (waiting.key === here()) applyInsight(waiting);
		});
	});

	export function focusInput() {
		const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
		sectionEl?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'instant' : 'smooth' });
		if (vault.status === 'unlocked') {
			view = 'write';
			void tick().then(() => textareaEl?.focus());
			return;
		}
		sectionEl?.querySelector<HTMLElement>('input, button, a')?.focus();
	}

	// ---- loading a verse ----

	$effect(() => {
		const user = page.data.user;
		const b = bookAbbrev;
		const c = chapter;
		const v = verse;
		const key = vault.key;
		const status = vault.status;

		loaded = false;
		notes = [];
		failed = false;
		view = 'write';
		const draftKey = user ? noteDrafts.key(user.id, b, c, v) : '';
		// Read once, untracked: typing updates the drafts and must not reload the verse. A verse
		// with several unsaved notes opens on the one written last; the rest wait in the list.
		const draft = user ? untrack(() => noteDrafts.latest(draftKey)) : null;
		const id = draft?.id ?? crypto.randomUUID();
		current = { id, saved: false };
		text = draft?.text ?? '';
		savedText = '';
		updatedAt = null;
		saving = inflight.has(id);

		if (!user) return;

		// A new verse (or a change of vault or visitor) cancels the answer for the one before.
		const controller = new AbortController();
		const { signal } = controller;
		// A save or delete this page already sent for the verse lands first, so the list read here
		// is never older than the reader's own last words (coming straight back to a verse would
		// otherwise race the save made on leaving it).
		passageQuiet(draftKey)
			.then(() => fetch(`/api/notes?book=${encodeURIComponent(b)}&chapter=${c}`, { signal }))
			.then((r) => (r.ok ? r.json() : null))
			.then(async (data: { notes?: Array<Omit<NoteItem, 'body'>> } | null) => {
				if (signal.aborted || !data?.notes) return;
				const forVerse = data.notes.filter((n) => n.verseStart <= v && n.verseEnd >= v);
				const opened: NoteItem[] = [];
				for (const n of forVerse) {
					let body: string | null = null;
					if (status === 'unlocked' && key) {
						try {
							body = await decryptField(key, n.bodyEnc, {
								userId: user.id,
								table: 'study_notes',
								rowId: n.id,
								field: 'body_enc'
							});
						} catch {
							body = null;
						}
					}
					opened.push({ ...n, body });
				}
				if (signal.aborted) return;
				opened.sort((x, y) => parseStamp(y.updatedAt).getTime() - parseStamp(x.updatedAt).getTime());
				notes = opened;
				// The editor takes the note the unsaved words belong to, else the newest readable one;
				// but only if it still holds the note this load began with. A note chosen while the
				// list was on its way keeps the editor, or its words would be saved over another note.
				const target = draft ? opened.find((n) => n.id === draft.id) : opened.find((n) => n.body !== null);
				if (current.id === id && target && target.body !== null) {
					current = { id: target.id, saved: true };
					savedText = target.body;
					updatedAt = target.updatedAt;
					if (!draft) text = target.body;
				}
				loaded = true;
				// Words the server turns out to hold already are no longer a draft; the rest are sent.
				keep();
				if (dirty) schedule();
			})
			.catch(() => {
				if (!signal.aborted) loaded = true;
			});

		return () => {
			controller.abort();
			// Moving to another verse saves what was written on this one first. The props already
			// name the new verse here, so the save is addressed from what this run captured.
			if (timer) {
				clearTimeout(timer);
				timer = null;
			}
			if (user && key && dirty) {
				send({
					key: draftKey,
					id: current.id,
					text,
					userId: user.id,
					cryptoKey: key,
					bookAbbrev: b,
					chapter: c,
					verse: v,
					model: aiModels.get(current.id) ?? null
				});
			}
		};
	});

	// ---- saving ----

	/** A save on its way: the passage it is for, the newest words waiting to follow it, its end. */
	interface Running {
		key: string;
		queued: Snapshot | null;
		done: Promise<void>;
	}

	let timer: ReturnType<typeof setTimeout> | null = null;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping, never shown
	const lastSent = new Map<string, number>();
	/** Per note: the save on its way, if any. */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping, never shown
	const inflight = new Map<string, Running>();
	/**
	 * The ids in `inflight`, kept where the page can see them: a note in the list whose save is
	 * merely on its way says so, and is not taken for one whose save failed.
	 */
	let sending = $state<Record<string, true>>({});
	/**
	 * Notes being deleted or already deleted. Nothing is sent for these: the server would take a
	 * save for a deleted note as a new note and bring it back.
	 */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping, never shown
	const removed = new Set<string>();
	/** The delete on its way, if any, and the passage it is for. */
	let deleting: { key: string; done: Promise<unknown> } | null = null;

	/** Resolves once no save for this note is on its way, counting any that follow one another. */
	async function saveLanded(id: string): Promise<void> {
		for (let running = inflight.get(id); running; running = inflight.get(id)) await running.done;
	}

	/** Resolves once nothing this page sent for a passage is still on its way. */
	async function passageQuiet(key: string): Promise<void> {
		if (deleting?.key === key) await deleting.done;
		for (;;) {
			const waits = [...inflight.values()].filter((r) => r.key === key).map((r) => r.done);
			if (waits.length === 0) return;
			await Promise.all(waits);
		}
	}

	/**
	 * Keeps the drafts in step with the editor: the current note has a draft exactly while it holds
	 * words the server does not. A draft with nothing to save would hold the leave-page prompt open
	 * for good, and could later be taken for newer words than the saved ones.
	 */
	function keep() {
		if (!page.data.user) return;
		if (dirty) noteDrafts.set(here(), { id: current.id, text });
		else noteDrafts.drop(here(), current.id);
	}

	function snapshot(): Snapshot | null {
		const user = page.data.user;
		const cryptoKey = vault.key;
		if (!user || !cryptoKey || !dirty) return null;
		return {
			key: here(),
			id: current.id,
			text,
			userId: user.id,
			cryptoKey,
			bookAbbrev,
			chapter,
			verse,
			model: aiModels.get(current.id) ?? null
		};
	}

	function schedule() {
		if (timer) clearTimeout(timer);
		const since = Date.now() - (lastSent.get(current.id) ?? 0);
		timer = setTimeout(flush, Math.max(DEBOUNCE, MIN_GAP - since));
	}

	/** Saves the editor now, if it holds anything new. */
	function flush() {
		if (timer) {
			clearTimeout(timer);
			timer = null;
		}
		const s = snapshot();
		if (s) send(s);
		else if (!dirty) keep();
	}

	function send(s: Snapshot): void {
		if (removed.has(s.id)) return;
		const running = inflight.get(s.id);
		if (running) {
			running.queued = s;
			return;
		}
		const entry: Running = { key: s.key, queued: null, done: Promise.resolve() };
		inflight.set(s.id, entry);
		sending[s.id] = true;
		entry.done = run(s, entry);
	}

	async function run(s: Snapshot, entry: Running): Promise<void> {
		lastSent.set(s.id, Date.now());
		// The passage is still on screen, for the same visitor and the same open vault. Its list is
		// brought up to date whichever of its notes is in the editor by now; only the editor's own
		// fields wait on the note still being the one shown. (After a lock the plaintext is not put
		// back into the page.)
		const onPassage = () => here() === s.key && vault.key === s.cryptoKey;
		const isHere = () => onPassage() && current.id === s.id;
		if (isHere()) {
			saving = true;
			failed = false;
		}
		try {
			const bodyEnc = await encryptField(s.cryptoKey, s.text, {
				userId: s.userId,
				table: 'study_notes',
				rowId: s.id,
				field: 'body_enc'
			});
			const res = await fetch('/api/notes', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					id: s.id,
					bookAbbrev: s.bookAbbrev,
					chapter: s.chapter,
					verseStart: s.verse,
					verseEnd: s.verse,
					bodyEnc,
					...(s.model ? { sourceAiModel: s.model } : {})
				})
			});
			if (!res.ok) throw new Error(String(res.status));
			const { note } = (await res.json()) as { note: Omit<NoteItem, 'body'> };
			noteDrafts.settle(s.key, s.id, s.text);
			if (onPassage()) {
				const item = { ...note, body: s.text };
				notes = notes.some((n) => n.id === s.id)
					? notes.map((n) => (n.id === s.id ? item : n))
					: [item, ...notes];
				if (current.id === s.id) {
					savedText = s.text;
					updatedAt = note.updatedAt;
					current = { id: s.id, saved: true };
					// Typing that went on during the save is measured against what was just saved:
					// it may now match (nothing left to keep), or differ with no save lined up.
					keep();
					if (dirty && !entry.queued && !timer) schedule();
				}
			}
		} catch {
			// The words stay in the drafts until a save goes through: in the editor while this note
			// is open, and in the list below, marked as not saved, once another note is.
			if (isHere() && dirty) failed = true;
		} finally {
			const next = entry.queued;
			inflight.delete(s.id);
			delete sending[s.id];
			saving = inflight.has(current.id);
			if (next && next.text !== s.text) send(next);
		}
	}

	function oninput(value: string) {
		text = value;
		failed = false;
		if (!page.data.user) return;
		keep();
		schedule();
	}

	// ---- switching notes ----

	/** Puts a note in the editor, along with any words of its own still waiting to be saved. */
	function show(note: { id: string; saved: boolean }, saved: string, stamp: string | null) {
		const held = page.data.user ? noteDrafts.get(here(), note.id) : null;
		current = note;
		savedText = saved;
		text = held?.text ?? saved;
		updatedAt = stamp;
		failed = false;
		saving = inflight.has(note.id);
		view = 'write';
		keep();
		if (dirty) schedule();
	}

	async function openNote(n: NoteItem) {
		if (n.body === null) return;
		flush();
		// A note the server has never held is listed from its draft alone; it opens as unsaved.
		const saved = notes.some((x) => x.id === n.id);
		show({ id: n.id, saved }, n.body, saved ? n.updatedAt : null);
		await tick();
		textareaEl?.focus();
	}

	async function newNote() {
		flush();
		show({ id: crypto.randomUUID(), saved: false }, '', null);
		await tick();
		textareaEl?.focus();
	}

	// ---- deleting ----

	// The note being deleted, so a second tap doesn't send it twice.
	let removing = $state<string | null>(null);
	// The note whose Delete was pressed once: it asks before anything is removed (CC-003-03).
	let confirming = $state<string | null>(null);
	let deleteError = $state('');

	async function askDelete(id: string) {
		confirming = id;
		await tick();
		sectionEl?.querySelector<HTMLElement>(`[data-keep="${id}"]`)?.focus();
	}

	async function keepNote(id: string) {
		confirming = null;
		await tick();
		sectionEl?.querySelector<HTMLElement>(`[data-delete="${id}"]`)?.focus();
	}

	/**
	 * Gives the keyboard somewhere to stand after a delete took its own button away, unless the
	 * reader has already moved on to something else.
	 */
	async function refocus(selector?: string) {
		await tick();
		const active = document.activeElement;
		if (active && active !== document.body) return;
		const target =
			(selector ? sectionEl?.querySelector<HTMLElement>(selector) : null) ??
			textareaEl ??
			// In Preview there is no textarea; the pressed Write/Preview control stands in for it.
			sectionEl?.querySelector<HTMLElement>('.seg [aria-pressed="true"]');
		target?.focus();
	}

	async function removeNote(id: string) {
		if (removing) return;
		confirming = null;
		removing = id;
		deleteError = '';
		const at = here();
		if (timer && id === current.id) {
			clearTimeout(timer);
			timer = null;
		}
		// From here no save goes out for this note, and one already on its way is let land before
		// the delete is sent, so the delete is the last thing the server hears about it.
		removed.add(id);
		const request = saveLanded(id).then(() =>
			fetch(`/api/notes?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => null)
		);
		deleting = { key: at, done: request };
		const res = await request;
		deleting = null;
		removing = null;
		if (res?.ok || res?.status === 404) {
			notes = notes.filter((n) => n.id !== id);
			noteDrafts.drop(at, id);
			if (here() !== at) return;
			if (id === current.id) {
				// The editor moves to the next note, or starts a fresh one. Nothing is saved on the
				// way out: whatever the editor still held went with the note.
				const next = notes.find((n) => n.body !== null);
				if (next) show({ id: next.id, saved: true }, next.body ?? '', next.updatedAt);
				else show({ id: crypto.randomUUID(), saved: false }, '', null);
				await tick();
				textareaEl?.focus();
			} else {
				await refocus();
			}
			return;
		}
		// The note is still there, so saving it is allowed again, and anything typed while the
		// delete was out is sent after all.
		removed.delete(id);
		if (here() !== at) return;
		if (id === current.id) {
			keep();
			if (dirty) schedule();
		}
		deleteError = "That note couldn't be deleted. Check your connection and try again.";
		await refocus(`[data-delete="${id}"]`);
	}

	const statusLine = $derived.by(() => {
		if (saving || dirty) return 'Saving…';
		if (updatedAt) return `Updated ${ago(updatedAt, now)}`;
		return 'Saves as you type. Markdown works: **bold**, *italic*, # headings, - lists.';
	});
</script>

{#snippet confirmDelete(id: string, verseNumber: number)}
	{#if confirming === id}
		<div class="confirm" role="group" aria-label="Delete note on verse {verseNumber}?">
			<span>Delete this note for good?</span>
			<button type="button" class="act danger" onclick={() => removeNote(id)}>Delete</button>
			<button type="button" class="act" data-keep={id} onclick={() => keepNote(id)}>Keep</button>
		</div>
	{:else}
		<button
			type="button"
			class="act"
			data-delete={id}
			aria-label="Delete note on verse {verseNumber}"
			disabled={removing !== null}
			onclick={() => askDelete(id)}
		>
			{removing === id ? 'Deleting…' : 'Delete'}
		</button>
	{/if}
{/snippet}

<section class="notes-section" aria-labelledby="notes-title" bind:this={sectionEl}>
	<header class="head">
		<h3 id="notes-title">Notes</h3>
		{#if page.data.user && vault.status === 'unlocked'}
			<div class="seg" role="group" aria-label="Note view">
				<button type="button" aria-pressed={view === 'write'} onclick={() => (view = 'write')}>Write</button>
				<button type="button" aria-pressed={view === 'preview'} onclick={() => (view = 'preview')}>
					Preview
				</button>
			</div>
		{/if}
	</header>

	{#if !page.data.user}
		<SignInPrompt message="Sign in to save private encrypted notes." />
	{:else if vault.status === 'loading'}
		<p class="quiet" role="status">Opening your notes…</p>
	{:else if vault.status === 'error'}
		<p class="error" role="alert">
			Your notes couldn't be opened.
			<button type="button" class="act inline" onclick={() => vault.retry()}>Try again</button>
		</p>
	{:else if vault.status === 'no-key'}
		<SetPassphrasePanel />
	{:else if vault.status === 'locked'}
		<UnlockPanel />
		{#if notes.length > 0}
			<ul class="note-list">
				{#each notes as n (n.id)}
					<li><LockedPlaceholder /></li>
				{/each}
			</ul>
		{/if}
	{:else if vault.status === 'unlocked'}
		<div class="editor">
			{#if view === 'write'}
				<textarea
					bind:this={textareaEl}
					value={text}
					rows={5}
					placeholder="Write on verse {verse}…"
					aria-label="Note on verse {verse}"
					aria-describedby="note-status"
					disabled={!loaded}
					oninput={(e) => oninput(e.currentTarget.value)}
					onblur={flush}
					onkeydown={(e) => {
						// ⌘/Ctrl+Enter saves at once.
						if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
							e.preventDefault();
							flush();
						}
					}}></textarea>
			{:else}
				<div class="preview" aria-label="Preview of the note on verse {verse}">
					{#if text.trim()}
						<Markdown source={text} />
					{:else}
						<p class="quiet">Nothing to preview yet.</p>
					{/if}
				</div>
			{/if}

			<div class="meta">
				{#if failed}
					<p id="note-status" class="error" role="alert">
						Not saved yet. Your words are kept here.
						<button type="button" class="act inline" onclick={flush}>Try again</button>
					</p>
				{:else}
					<p id="note-status" class="quiet">{statusLine}</p>
				{/if}
				<!-- Not while the verse is still loading: the editor is not settled on a note yet. -->
				<div class="actions">
					{#if loaded && current.saved && savedText.trim()}
						<button type="button" class="act" onclick={newNote}>New note</button>
					{/if}
					{#if loaded && current.saved}
						{@render confirmDelete(current.id, verse)}
					{/if}
				</div>
			</div>
			{#if deleteError}
				<p class="error" role="alert">{deleteError}</p>
			{/if}
		</div>

		{#if others.length > 0}
			<ul class="note-list" aria-label="Other notes on verse {verse}">
				{#each others as { note: n, unsaved } (n.id)}
					<li class="note-item">
						{#if n.body !== null}
							<Markdown source={unsaved ?? n.body} />
						{:else}
							<LockedPlaceholder label="Could not decrypt this note" />
						{/if}
						<div class="meta">
							{#if unsaved !== null && sending[n.id]}
								<span class="quiet">Saving…</span>
							{:else if unsaved !== null}
								<span class="quiet">Not saved yet. Edit to try again.</span>
							{:else}
								<span class="quiet">Updated {ago(n.updatedAt, now)}</span>
							{/if}
							<div class="actions">
								{#if n.body !== null}
									<button
										type="button"
										class="act"
										aria-label="Edit note on verse {n.verseStart}"
										onclick={() => openNote(n)}
									>
										Edit
									</button>
								{/if}
								{@render confirmDelete(n.id, n.verseStart)}
							</div>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</section>

<style>
	.notes-section {
		display: grid;
		gap: 0.75rem;
		padding-top: 1rem;
		margin-top: 1rem;
		border-top: 1px solid var(--border-subtle);
	}
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 1.75rem;
	}
	h3 {
		margin: 0;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}

	/* The segmented switch (DESIGN.md), at its compact size. */
	.seg {
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.seg button {
		min-height: 1.5rem;
		padding: 0 0.625rem;
		border-radius: 5px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.seg button:hover {
		color: var(--text-primary);
	}
	.seg button[aria-pressed='true'] {
		background: var(--bg-hover);
		color: var(--text-primary);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
	}

	.editor {
		display: grid;
		gap: 0.5rem;
	}
	textarea {
		width: 100%;
		min-height: 7.5rem;
		max-height: 24rem;
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-input);
		color: var(--text-primary);
		font-family: var(--sans);
		font-size: 0.875rem;
		line-height: 1.55;
		resize: vertical;
		field-sizing: content;
		transition: border-color 0.15s var(--ease-out);
	}
	textarea::placeholder {
		color: var(--text-secondary);
	}
	textarea:hover {
		border-color: var(--border-strong);
	}
	textarea:focus-visible {
		border-color: var(--border-active);
	}
	textarea:disabled {
		opacity: 0.6;
		cursor: progress;
	}
	.preview {
		min-height: 7.5rem;
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
	}

	.meta {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.meta > p {
		margin: 0;
	}
	.actions {
		display: flex;
		align-items: baseline;
		gap: 0.75rem;
		flex-shrink: 0;
	}
	.quiet {
		margin: 0;
		font-size: 0.75rem;
		line-height: 1.5;
		color: var(--text-secondary);
	}
	.act {
		padding: 0;
		border: 0;
		background: none;
		font-family: var(--sans);
		font-size: 0.75rem;
		color: var(--text-secondary);
		cursor: pointer;
		transition: color 0.15s var(--ease-out);
	}
	.act:hover {
		color: var(--text-primary);
	}
	.act:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.act.danger,
	.act.danger:hover {
		color: var(--status-error);
	}
	.act.inline {
		color: var(--text-primary);
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.confirm {
		display: flex;
		align-items: baseline;
		gap: 0.75rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}

	.note-list {
		display: grid;
		gap: 0.625rem;
	}
	.note-item {
		display: grid;
		gap: 0.5rem;
		padding: 0.75rem 0.875rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-surface);
	}
	.error {
		margin: 0;
		font-size: 0.75rem;
		line-height: 1.5;
		color: var(--status-error);
	}
</style>
