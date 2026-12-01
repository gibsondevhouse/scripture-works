<script lang="ts">
	import { tick, untrack } from 'svelte';
	import StatusIcon from './StatusIcon.svelte';
	import { page } from '$app/state';
	import { bookByAbbrev, placeHref } from '#lib/bible.js';
	import SignInPrompt from '#lib/components/account/SignInPrompt.svelte';
	import LockedPlaceholder from '#lib/components/vault/LockedPlaceholder.svelte';
	import UnlockPanel from '#lib/components/vault/UnlockPanel.svelte';
	import { decryptField } from '#lib/crypto/envelope.js';
	import { vault } from '#lib/stores/vault.svelte.js';
	import { matchesQuery, openTags, parseQueueQuery } from '#lib/study/tags.js';
	import {
		PRIORITY_OPTIONS,
		STATUS_OPTIONS,
		priorityOption,
		statusOption,
		type TrackingPriority,
		type TrackingStatus
	} from '#lib/study/taxonomy.js';
	import { ago } from '#lib/study/time.js';
	import Markdown from './Markdown.svelte';

	// The Study Queue (Subphase 3.4): every passage given a status, priority or tag, grouped by
	// priority, status or book, and searched by words and `tag:#name`. Tags are encrypted, so they
	// are opened and matched here in the browser; while the notes are locked, grouping still works
	// and tag search waits for the unlock.

	interface TrackingItem {
		id: string;
		bookAbbrev: string;
		chapter: number;
		verseStart: number;
		verseEnd: number;
		status: TrackingStatus;
		priority: TrackingPriority;
		tagsEnc?: string | null;
		updatedAt: string;
	}

	interface NoteExportItem {
		id: string;
		bookAbbrev: string;
		chapter: number;
		verseStart: number;
		verseEnd: number;
		bodyEnc: string;
		updatedAt: string;
	}

	type GroupBy = 'priority' | 'status' | 'book';

	let items = $state<TrackingItem[]>([]);
	// The server lists at most 250 passages; it says when there are more.
	let capped = $state(false);
	let notes = $state<Array<NoteExportItem & { body: string | null }>>([]);
	/** Opened tags by passage; null where they could not be opened (or the notes are locked). */
	let tagsByPassage = $state<Record<string, string[] | null>>({});
	let groupBy = $state<GroupBy>('priority');
	let query = $state('');
	let loadState = $state<'loading' | 'ready' | 'failed'>('loading');
	// The last change that couldn't be saved, said above the list.
	let failure = $state('');
	// Bumped by Try again, so the load below runs once more.
	let attempt = $state(0);

	const json = (r: Response) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))));
	const passageKey = (p: { bookAbbrev: string; chapter: number; verseStart: number }) =>
		`${p.bookAbbrev}.${p.chapter}.${p.verseStart}`;

	$effect(() => {
		const user = page.data.user;
		const key = vault.key;
		const vStatus = vault.status;
		void attempt;
		if (!user) {
			items = [];
			notes = [];
			tagsByPassage = {};
			return;
		}
		const controller = new AbortController();
		const { signal } = controller;
		loadState = 'loading';
		// Locked means nothing readable stays on screen: blank the opened notes and tags now, not
		// when the reload below returns (or never, if it fails). Untracked, so this effect does not
		// re-run on its own write.
		if (vStatus !== 'unlocked' || !key) {
			notes = untrack(() => notes).map((n) => ({ ...n, body: null }));
			tagsByPassage = {};
		}
		Promise.all([fetch('/api/tracking', { signal }).then(json), fetch('/api/notes', { signal }).then(json)])
			.then(
				async ([tData, nData]: [
					{ items?: TrackingItem[]; capped?: boolean },
					{ notes?: NoteExportItem[] }
				]) => {
					if (signal.aborted) return;
					const unlocked = vStatus === 'unlocked' && key;
					const out: Array<NoteExportItem & { body: string | null }> = [];
					for (const n of nData.notes ?? []) {
						let body: string | null = null;
						if (unlocked) {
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
						out.push({ ...n, body });
					}
					const tags: Record<string, string[] | null> = {};
					for (const item of tData.items ?? []) {
						tags[passageKey(item)] = unlocked ? await openTags(key, user.id, item, item.tagsEnc) : null;
					}
					if (signal.aborted) return;
					// A row whose change is still on its way to the server keeps what the reader chose:
					// this snapshot may have been read before that save landed.
					const local = untrack(() => items);
					items = (tData.items ?? []).map((row) =>
						saving[row.id] ? (local.find((i) => i.id === row.id) ?? row) : row
					);
					capped = tData.capped === true;
					notes = out.filter((n) => n.body === null || n.body.trim());
					tagsByPassage = tags;
					loadState = 'ready';
				}
			)
			.catch(() => {
				if (!signal.aborted) loadState = 'failed';
			});
		return () => controller.abort();
	});

	/** A passage's name, for its link and for the controls on its row. */
	function passageLabel(item: { bookAbbrev: string; chapter: number; verseStart: number }): string {
		const name = bookByAbbrev(item.bookAbbrev)?.name ?? item.bookAbbrev;
		return item.verseStart > 0 ? `${name} ${item.chapter}:${item.verseStart}` : `${name} ${item.chapter}`;
	}

	function passageHref(p: { bookAbbrev: string; chapter: number; verseStart: number }): string {
		const b = bookByAbbrev(p.bookAbbrev);
		return b ? placeHref({ book: b, chapter: p.chapter, verse: p.verseStart || undefined }) : '/app';
	}

	const canon = (abbrev: string) => bookByAbbrev(abbrev)?.index ?? 999;
	const byCanon = (a: TrackingItem, b: TrackingItem) =>
		canon(a.bookAbbrev) - canon(b.bookAbbrev) || a.chapter - b.chapter || a.verseStart - b.verseStart;

	const parsed = $derived(parseQueueQuery(query));
	const searching = $derived(parsed.tags.length > 0 || parsed.words.length > 0);
	const tagsLocked = $derived(parsed.tags.length > 0 && vault.status !== 'unlocked');

	const matching = $derived(
		items.filter((i) => matchesQuery(parsed, passageLabel(i), tagsByPassage[passageKey(i)] ?? null))
	);

	const STATUS_ORDER: TrackingStatus[] = ['studying', 'revisit', 'reading', 'completed', 'unread'];

	/** The visible rows in their groups, each group in canon order. */
	const groups = $derived.by(() => {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- built and read within this derivation
		const buckets = new Map<string, { key: string; label: string; items: TrackingItem[] }>();
		const keys =
			groupBy === 'priority'
				? PRIORITY_OPTIONS.map((o) => ({ key: o.value as string, label: o.label }))
				: groupBy === 'status'
					? STATUS_ORDER.map((s) => ({ key: s as string, label: statusOption(s).label }))
					: [...new Set([...matching].sort(byCanon).map((i) => i.bookAbbrev))].map((a) => ({
							key: a,
							label: bookByAbbrev(a)?.name ?? a
						}));
		for (const k of keys) buckets.set(k.key, { ...k, items: [] });
		for (const item of matching) {
			const k = groupBy === 'priority' ? item.priority : groupBy === 'status' ? item.status : item.bookAbbrev;
			buckets.get(k)?.items.push(item);
		}
		return [...buckets.values()]
			.filter((g) => g.items.length > 0)
			.map((g) => ({ ...g, items: g.items.sort(byCanon) }));
	});

	const shownNotes = $derived(
		notes.filter((n) =>
			matchesQuery(parsed, `${passageLabel(n)} ${n.body ?? ''}`, tagsByPassage[passageKey(n)] ?? null)
		)
	);

	function filterByTag(tag: string) {
		query = `tag:#${tag}`;
	}

	// Rows being saved, so a second change to a row waits for the first instead of racing it.
	let saving = $state<Record<string, boolean>>({});
	// Said to screen readers when a row leaves the queue, since nothing else marks it going.
	let left = $state('');
	let queueEl = $state<HTMLElement>();

	const rowOf = (id: string) =>
		[...(queueEl?.querySelectorAll<HTMLElement>('li.row') ?? [])].find((r) => r.dataset.row === id);

	async function updateItem(item: TrackingItem, patch: Partial<Pick<TrackingItem, 'status' | 'priority'>>) {
		if (saving[item.id]) return;
		// Whether the keyboard is on this row now. Asked before the save, because the row's selects
		// are disabled while it runs and a disabled control can give up focus.
		const held = rowOf(item.id)?.contains(document.activeElement) ?? false;
		left = '';
		const before = item;
		const next = { ...item, ...patch };
		items = items.map((i) => (i.id === item.id ? next : i));
		failure = '';
		saving = { ...saving, [item.id]: true };
		const res = await fetch('/api/tracking', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({
				bookAbbrev: next.bookAbbrev,
				chapter: next.chapter,
				verseStart: next.verseStart,
				verseEnd: next.verseEnd,
				status: next.status,
				priority: next.priority
			})
		}).catch(() => null);
		const rest = { ...saving };
		delete rest[item.id];
		saving = rest;
		if (res?.ok) {
			// The server lists a passage only while it has something to say about it (listTracking in
			// notes.ts). A row set back to nothing leaves at once instead of lingering until a reload,
			// and when the list was cut at 250 it is fetched again so the next passage takes its place.
			const listed =
				next.status === 'studying' ||
				next.status === 'revisit' ||
				next.priority !== 'none' ||
				(next.verseStart > 0 && (next.status !== 'unread' || !!next.tagsEnc));
			// A reload still running when this save landed may have read the list before it, and would
			// put the old value back over this one, so the list is read again after the save.
			const refetch = (!listed && capped) || loadState === 'loading';
			if (!listed) {
				// The row takes its focused select with it. Move the keyboard to the row that follows
				// (or the one before, or the search box) instead of dropping it at the top of the page.
				const rows = [...(queueEl?.querySelectorAll<HTMLElement>('li.row') ?? [])];
				const at = rows.findIndex((r) => r.dataset.row === item.id);
				const row = rows[at];
				const active = document.activeElement;
				const move = held && (!active || active === document.body || !!row?.contains(active));
				const target =
					[rows[at + 1], rows[at - 1]]
						.map((r) => r?.querySelector<HTMLSelectElement>('select:not(:disabled)'))
						.find((el) => !!el) ?? queueEl?.querySelector<HTMLInputElement>('input[type="search"]');
				items = items.filter((i) => i.id !== item.id);
				left = `${passageLabel(item)} left the queue.`;
				if (refetch) attempt++;
				if (move) {
					await tick();
					if (target?.isConnected) target.focus();
				}
				return;
			}
			if (refetch) attempt++;
			return;
		}
		// Put the row back as the server still has it.
		items = items.map((i) => (i.id === item.id ? before : i));
		failure = `${passageLabel(item)} couldn't be updated. Check your connection and try again.`;
	}

	let exporting = $state(false);
	let exported = $state('');

	/**
	 * A note's body, made safe to sit under its passage heading in the exported file: its own
	 * headings are moved two levels down so none outranks the `## Passage` above it, and a code
	 * fence left open is closed so it cannot swallow the notes that follow. The file is opened in
	 * other Markdown readers, so fences are read by the CommonMark rules, not the in-app parser's
	 * looser ones, and nothing inside one is touched.
	 */
	function exportBody(body: string): string {
		const out: string[] = [];
		// The whole run of backticks or tildes that opened the fence we are inside.
		let fence: string | null = null;
		for (const line of body.replace(/\r\n?/g, '\n').split('\n')) {
			if (fence) {
				// Only a bare run of the same character, at least as long as the opener, closes it.
				const close = /^ {0,3}(`+|~+)\s*$/.exec(line);
				if (close && close[1][0] === fence[0] && close[1].length >= fence.length) fence = null;
				out.push(line);
				continue;
			}
			// A backtick run followed by more backticks is inline code (```word```), not a fence.
			const open = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
			if (open && !(open[1][0] === '`' && open[2].includes('`'))) {
				fence = open[1];
				out.push(line);
				continue;
			}
			// A line of = or - right under text would turn that text into a heading. Set apart by a
			// blank line it stays what the app shows: plain text, or a rule.
			if (/^ {0,3}(=+|-+)\s*$/.test(line) && out.length > 0 && out[out.length - 1].trim() !== '') {
				out.push('');
			}
			// Markdown stops at six levels, so the deepest headings meet there.
			out.push(
				line.replace(/^(\s*)(#{1,6})(?=\s|$)/, (_, indent: string, marks: string) => {
					return indent + '#'.repeat(Math.min(marks.length + 2, 6));
				})
			);
		}
		if (fence) out.push(fence);
		return out.join('\n');
	}

	/**
	 * Every note, not just the recent ones listed here: the export pages through the whole list,
	 * decrypts each note in the browser, and says how many it could not open (CC-003-01).
	 */
	async function exportMarkdown() {
		const user = page.data.user;
		const key = vault.key;
		if (exporting || !user || !key) return;
		exporting = true;
		exported = '';
		failure = '';
		try {
			const all: NoteExportItem[] = [];
			let after: string | null = null;
			do {
				// `export=1` asks for the whole list in a stable order; `next` is an opaque cursor.
				const res = await fetch(`/api/notes?export=1${after ? `&after=${encodeURIComponent(after)}` : ''}`);
				const data = (await json(res)) as { notes?: NoteExportItem[]; next?: string | null };
				all.push(...(data.notes ?? []));
				after = data.next ?? null;
			} while (after);

			const order = (n: NoteExportItem) => bookByAbbrev(n.bookAbbrev)?.index ?? 99;
			all.sort((a, b) => order(a) - order(b) || a.chapter - b.chapter || a.verseStart - b.verseStart);
			const sections: string[] = [];
			let skipped = 0;
			// Notes written to the file: empty ones are left out, so they are not counted either.
			let written = 0;
			for (const n of all) {
				let body: string;
				try {
					body = await decryptField(key, n.bodyEnc, {
						userId: user.id,
						table: 'study_notes',
						rowId: n.id,
						field: 'body_enc'
					});
				} catch {
					skipped++;
					continue;
				}
				if (!body.trim()) continue;
				const book = bookByAbbrev(n.bookAbbrev);
				const label = `${book ? book.name : n.bookAbbrev} ${n.chapter}:${n.verseStart}`;
				const tags = tagsByPassage[passageKey(n)];
				sections.push(`## ${label}`, '');
				if (tags?.length) sections.push(`Tags: ${tags.map((t) => `#${t}`).join(' ')}`, '');
				sections.push(exportBody(body), '');
				written++;
			}
			const head = ['# scripture.works — Study Notes Export', ''];
			if (skipped > 0) {
				head.push(
					`> ${skipped} ${skipped === 1 ? 'note' : 'notes'} could not be decrypted and ${skipped === 1 ? 'is' : 'are'} not included.`,
					''
				);
			}
			// Tags come from the queue as loaded, and the server cuts that list at 250 passages.
			if (capped) {
				head.push(
					'> Tags are listed only for the first 250 tracked passages, so some notes here may be missing theirs.',
					''
				);
			}
			const blob = new Blob([[...head, ...sections].join('\n')], { type: 'text/markdown;charset=utf-8' });
			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			a.download = 'scripture-works-notes.md';
			a.click();
			URL.revokeObjectURL(url);
			exported =
				`Exported ${written} ${written === 1 ? 'note' : 'notes'}.` +
				(skipped > 0
					? ` ${skipped} could not be decrypted and ${skipped === 1 ? 'was' : 'were'} left out.`
					: '') +
				(capped ? ' Tags may be missing for passages beyond the first 250 tracked.' : '');
		} catch {
			failure = "Your notes couldn't be exported. Check your connection and try again.";
		} finally {
			exporting = false;
		}
	}
</script>

{#snippet tagChips(tags: string[] | null | undefined)}
	{#if tags?.length}
		<span class="tags">
			{#each tags as tag (tag)}
				<button
					type="button"
					class="tag"
					aria-label="Show passages tagged {tag}"
					onclick={() => filterByTag(tag)}
				>
					#{tag}
				</button>
			{/each}
		</span>
	{/if}
{/snippet}

<div class="queue" bind:this={queueEl}>
	<h2 class="sr-only">Study queue</h2>
	{#if !page.data.user}
		<SignInPrompt message="Sign in to view your study queue and encrypted notes." />
	{:else}
		<div class="toolbar">
			<label class="search">
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<circle cx="7" cy="7" r="4.25" stroke="currentColor" stroke-width="1.35" />
					<path d="m10.25 10.25 3 3" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" />
				</svg>
				<span class="sr-only">Search the queue</span>
				<input
					type="search"
					bind:value={query}
					placeholder="Search passages, or tag:#covenant"
					autocomplete="off"
					spellcheck="false"
					onkeydown={(e) => {
						if (e.key === 'Escape' && query) {
							e.preventDefault();
							query = '';
						}
					}}
				/>
			</label>
			<div class="group-by">
				<span id="group-by-label">Group by</span>
				<div class="seg" role="group" aria-labelledby="group-by-label">
					{#each [['priority', 'Priority'], ['status', 'Status'], ['book', 'Book']] as [value, label] (value)}
						<button
							type="button"
							aria-pressed={groupBy === value}
							onclick={() => (groupBy = value as GroupBy)}
						>
							{label}
						</button>
					{/each}
				</div>
			</div>
			{#if vault.status === 'unlocked' && notes.length > 0}
				<button type="button" class="export-btn" disabled={exporting} onclick={exportMarkdown}>
					{exporting ? 'Exporting…' : 'Export Markdown'}
				</button>
			{/if}
		</div>

		{#if vault.status === 'locked'}
			<UnlockPanel />
		{/if}

		{#if failure}
			<p class="failure" role="alert">{failure}</p>
		{/if}
		{#if exported}
			<p class="quiet" role="status">{exported}</p>
		{/if}
		{#if left}
			<p class="sr-only" role="status">{left}</p>
		{/if}
		{#if capped}
			<p class="quiet">
				Showing your first 250 tracked passages, most urgent first. Set some back to Unread with no priority
				to see the rest.
			</p>
		{/if}
		{#if tagsLocked}
			<p class="quiet">Tags are encrypted with your notes. Unlock them to search by tag.</p>
		{/if}

		{#if loadState === 'failed'}
			<p class="failure" role="alert">
				Your study queue couldn't be loaded.
				<button type="button" class="plink" onclick={() => attempt++}>Try again</button>
			</p>
		{:else if loadState === 'loading' && items.length === 0 && notes.length === 0}
			<p class="quiet" role="status">Loading your study queue…</p>
		{:else if items.length === 0 && notes.length === 0}
			<div class="empty">
				<p>Nothing in your queue yet.</p>
				<p class="quiet">
					In the reader, choose a verse and press <kbd>S</kbd> for its status, <kbd>P</kbd> for its priority,
					or <kbd>N</kbd> to write a note. Tags go on a verse from the Compare panel.
				</p>
			</div>
		{:else}
			{#if searching && groups.length === 0 && shownNotes.length === 0 && !tagsLocked}
				<p class="quiet">
					Nothing matches “{query.trim()}”.
					<button type="button" class="plink" onclick={() => (query = '')}>Clear search</button>
				</p>
			{/if}

			{#each groups as group (group.key)}
				<section class="group" aria-labelledby="group-{group.key}">
					<h3 id="group-{group.key}">
						{group.label}
						<span class="count">{group.items.length}</span>
					</h3>
					<ul class="list">
						{#each group.items as item (item.id)}
							{@const label = passageLabel(item)}
							{@const status = statusOption(item.status)}
							<li class="row" data-row={item.id}>
								<div class="lead">
									<span class="glyph" title={status.label}><StatusIcon status={item.status} /></span>
									<a href={passageHref(item)}>{label}</a>
									{#if vault.status === 'unlocked'}
										{@render tagChips(tagsByPassage[passageKey(item)])}
									{:else if item.tagsEnc}
										<span class="quiet">Tags locked</span>
									{/if}
								</div>
								<div class="controls">
									<select
										aria-label="Status of {label}"
										disabled={saving[item.id]}
										value={item.status}
										onchange={(e) => updateItem(item, { status: e.currentTarget.value as TrackingStatus })}
									>
										{#each STATUS_OPTIONS as opt (opt.value)}
											<option value={opt.value}>{opt.label}</option>
										{/each}
									</select>
									<select
										aria-label="Priority of {label}"
										disabled={saving[item.id]}
										value={item.priority}
										class:urgent={item.priority === 'urgent'}
										onchange={(e) =>
											updateItem(item, { priority: e.currentTarget.value as TrackingPriority })}
									>
										{#each PRIORITY_OPTIONS as opt (opt.value)}
											<option value={opt.value}>{priorityOption(opt.value).label}</option>
										{/each}
									</select>
								</div>
							</li>
						{/each}
					</ul>
				</section>
			{/each}

			{#if shownNotes.length > 0}
				<section class="group" aria-labelledby="recent-notes">
					<h3 id="recent-notes">
						Recent notes
						<span class="count">{shownNotes.length}</span>
					</h3>
					<ul class="notes-list">
						{#each shownNotes as n (n.id)}
							<li>
								<div class="note-head">
									<a href={passageHref(n)}>{passageLabel(n)}</a>
									<span class="quiet">Updated {ago(n.updatedAt)}</span>
								</div>
								{#if n.body !== null}
									<div class="note-body"><Markdown source={n.body} /></div>
								{:else}
									<LockedPlaceholder />
								{/if}
							</li>
						{/each}
					</ul>
				</section>
			{/if}
		{/if}
	{/if}
</div>

<style>
	.queue {
		display: grid;
		gap: 1.25rem;
		max-width: 64rem;
		padding: 1.25rem 1.5rem 2.5rem;
	}

	.toolbar {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
	}
	.search {
		display: flex;
		flex: 1 1 16rem;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.25rem;
		padding: 0 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
		color: var(--text-secondary);
		transition: border-color 0.15s var(--ease-out);
	}
	.search:hover {
		border-color: var(--border-strong);
	}
	.search:focus-within {
		border-color: var(--border-active);
		outline: 2px solid var(--accent-gold);
		outline-offset: 2px;
	}
	.search svg {
		width: 1rem;
		height: 1rem;
		flex-shrink: 0;
	}
	.search input {
		flex: 1;
		min-width: 0;
		padding: 0;
		border: 0;
		background: none;
		font-family: var(--sans);
		font-size: 0.875rem;
		color: var(--text-primary);
		outline: none;
	}
	.search input::placeholder {
		color: var(--text-secondary);
	}
	.search input::-webkit-search-cancel-button {
		filter: grayscale(1) brightness(0.8);
	}

	.group-by {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	/* The segmented switch (DESIGN.md). */
	.seg {
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.seg button {
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border-radius: 5px;
		font-size: 0.8125rem;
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

	.export-btn {
		min-height: 2rem;
		padding: 0 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-surface);
		color: var(--text-primary);
		font-family: var(--sans);
		font-size: 0.8125rem;
		cursor: pointer;
		transition: background-color 0.15s var(--ease-out);
	}
	.export-btn:hover {
		background: var(--bg-hover);
	}
	.export-btn:disabled {
		opacity: 0.6;
		cursor: progress;
	}

	.group {
		display: grid;
		gap: 0.5rem;
	}
	.group h3 {
		display: flex;
		align-items: baseline;
		gap: 0.5rem;
		margin: 0;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.count {
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
		opacity: 0.8;
	}

	.list,
	.notes-list {
		display: grid;
		gap: 0.375rem;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
		min-height: 2.75rem;
		padding: 0.375rem 0.5rem 0.375rem 0.875rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-surface);
		transition: border-color 0.15s var(--ease-out);
	}
	.row:hover {
		border-color: var(--border-strong);
	}
	.lead {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.375rem 0.625rem;
		min-width: 0;
	}
	.glyph {
		display: grid;
		place-items: center;
		width: 1rem;
	}
	.row a,
	.note-head a {
		font-family: var(--serif);
		font-size: 1.0625rem;
		color: var(--text-primary);
		text-decoration: none;
		transition: color 0.15s var(--ease-out);
	}
	.row a:hover,
	.note-head a:hover {
		color: var(--gold-pale);
	}
	.tags {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 0.25rem;
	}
	.tag {
		min-height: 1.5rem;
		padding: 0 0.5rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
		transition:
			color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out);
	}
	.tag:hover {
		color: var(--text-primary);
		border-color: var(--border-active);
	}
	.controls {
		display: flex;
		gap: 0.375rem;
	}
	select {
		min-height: 2rem;
		padding: 0 0.5rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-input);
		color: var(--text-body);
		font-family: var(--sans);
		font-size: 0.8125rem;
		cursor: pointer;
	}
	select:hover {
		border-color: var(--border-strong);
	}
	select.urgent {
		color: var(--status-error);
	}

	.notes-list li {
		display: grid;
		gap: 0.5rem;
		padding: 0.75rem 0.875rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-surface);
	}
	.note-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 1rem;
	}
	/* A long note shows its opening; the rest is in the reader, one click away. */
	.note-body {
		max-height: 9.5rem;
		overflow: hidden;
		mask-image: linear-gradient(to bottom, #000 70%, transparent);
	}

	.quiet {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.empty {
		display: grid;
		gap: 0.375rem;
		padding: 1.5rem 0;
	}
	.empty > p:first-child {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.25rem;
		color: var(--text-primary);
	}
	kbd {
		padding: 0 0.3125rem;
		border: 1px solid var(--border-strong);
		border-radius: 4px;
		font-family: var(--mono);
		font-size: 0.6875rem;
		color: var(--text-primary);
	}
</style>
