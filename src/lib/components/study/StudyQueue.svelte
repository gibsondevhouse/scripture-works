<script lang="ts">
	import { page } from '$app/state';
	import { bookByAbbrev, placeHref } from '#lib/bible.js';
	import SignInPrompt from '#lib/components/account/SignInPrompt.svelte';
	import LockedPlaceholder from '#lib/components/vault/LockedPlaceholder.svelte';
	import UnlockPanel from '#lib/components/vault/UnlockPanel.svelte';
	import { decryptField } from '#lib/crypto/envelope.js';
	import { vault } from '#lib/stores/vault.svelte.js';

	interface TrackingItem {
		id: string;
		bookAbbrev: string;
		chapter: number;
		verseStart: number;
		verseEnd: number;
		status: 'unread' | 'reading' | 'studying' | 'revisit' | 'completed';
		priority: 'urgent' | 'high' | 'medium' | 'low' | 'none';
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

	let items = $state<TrackingItem[]>([]);
	let notes = $state<Array<NoteExportItem & { body: string | null }>>([]);
	let statusFilter = $state<string>('all');
	let loadState = $state<'loading' | 'ready' | 'failed'>('loading');
	// The last change that couldn't be saved, said above the list.
	let failure = $state('');
	// Bumped by Try again, so the load below runs once more.
	let attempt = $state(0);

	const json = (r: Response) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))));

	$effect(() => {
		const user = page.data.user;
		const key = vault.key;
		const vStatus = vault.status;
		void attempt;
		if (!user) {
			items = [];
			notes = [];
			return;
		}
		const controller = new AbortController();
		const { signal } = controller;
		loadState = 'loading';
		Promise.all([fetch('/api/tracking', { signal }).then(json), fetch('/api/notes', { signal }).then(json)])
			.then(async ([tData, nData]: [{ items?: TrackingItem[] }, { notes?: NoteExportItem[] }]) => {
				if (signal.aborted) return;
				const out: Array<NoteExportItem & { body: string | null }> = [];
				for (const n of nData.notes ?? []) {
					let body: string | null = null;
					if (vStatus === 'unlocked' && key) {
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
				if (signal.aborted) return;
				items = tData.items ?? [];
				notes = out;
				loadState = 'ready';
			})
			.catch(() => {
				if (!signal.aborted) loadState = 'failed';
			});
		return () => controller.abort();
	});

	const filtered = $derived(statusFilter === 'all' ? items : items.filter((i) => i.status === statusFilter));

	/** A passage's name, for its link and for the controls on its row. */
	function passageLabel(item: { bookAbbrev: string; chapter: number; verseStart: number }): string {
		const name = bookByAbbrev(item.bookAbbrev)?.name ?? item.bookAbbrev;
		return item.verseStart > 0 ? `${name} ${item.chapter}:${item.verseStart}` : `${name} ${item.chapter}`;
	}

	// Rows being saved, so a second change to a row waits for the first instead of racing it.
	let saving = $state<Record<string, boolean>>({});

	async function updateItem(item: TrackingItem, patch: Partial<Pick<TrackingItem, 'status' | 'priority'>>) {
		if (saving[item.id]) return;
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
		if (res?.ok) return;
		// Put the row back as the server still has it.
		items = items.map((i) => (i.id === item.id ? before : i));
		failure = `${passageLabel(item)} couldn't be updated. Check your connection and try again.`;
	}

	function exportMarkdown() {
		const lines = ['# scripture.works — Study Notes Export', ''];
		for (const n of notes) {
			if (n.body === null) continue;
			const book = bookByAbbrev(n.bookAbbrev);
			const label = book
				? `${book.name} ${n.chapter}:${n.verseStart}`
				: `${n.bookAbbrev} ${n.chapter}:${n.verseStart}`;
			lines.push(`## ${label}`, '', n.body, '');
		}
		const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'scripture-works-notes.md';
		a.click();
		URL.revokeObjectURL(url);
	}
</script>

<div class="queue">
	<h2 class="sr-only">Study queue</h2>
	{#if !page.data.user}
		<SignInPrompt message="Sign in to view your study queue and encrypted notes." />
	{:else}
		<div class="toolbar">
			<label class="filter">
				<span>Status</span>
				<select bind:value={statusFilter}>
					<option value="all">All</option>
					<option value="unread">Unread</option>
					<option value="studying">Studying</option>
					<option value="revisit">Revisit</option>
					<option value="reading">Reading</option>
					<option value="completed">Completed</option>
				</select>
			</label>
			{#if vault.status === 'unlocked' && notes.some((n) => n.body !== null)}
				<button type="button" class="export-btn" onclick={exportMarkdown}>Export Markdown</button>
			{/if}
		</div>

		{#if vault.status === 'locked'}
			<UnlockPanel />
		{/if}

		{#if failure}
			<p class="failure" role="alert">{failure}</p>
		{/if}

		{#if loadState === 'failed'}
			<p class="failure" role="alert">
				Your study queue couldn't be loaded.
				<button type="button" class="plink" onclick={() => attempt++}>Try again</button>
			</p>
		{:else if loadState === 'loading' && items.length === 0 && notes.length === 0}
			<p class="empty" role="status">Loading your study queue…</p>
		{:else if filtered.length > 0}
			<ul class="list">
				{#each filtered as item (item.id)}
					{@const b = bookByAbbrev(item.bookAbbrev)}
					{@const label = passageLabel(item)}
					<li class="row">
						<a
							href={b
								? placeHref({ book: b, chapter: item.chapter, verse: item.verseStart || undefined })
								: '/app'}
						>
							{label}
						</a>
						<select
							aria-label="Status of {label}"
							disabled={saving[item.id]}
							value={item.status}
							onchange={(e) => updateItem(item, { status: e.currentTarget.value as TrackingItem['status'] })}
						>
							<option value="unread">Unread</option>
							<option value="reading">Reading</option>
							<option value="studying">Studying</option>
							<option value="revisit">Revisit</option>
							<option value="completed">Completed</option>
						</select>
						<select
							aria-label="Priority of {label}"
							disabled={saving[item.id]}
							value={item.priority}
							onchange={(e) =>
								updateItem(item, { priority: e.currentTarget.value as TrackingItem['priority'] })}
						>
							<option value="none">No priority</option>
							<option value="low">Low</option>
							<option value="medium">Medium</option>
							<option value="high">High</option>
							<option value="urgent">Urgent</option>
						</select>
					</li>
				{/each}
			</ul>
		{/if}

		{#if notes.length > 0}
			<div class="notes-block">
				<h3>Recent notes ({notes.length})</h3>
				<ul class="notes-list">
					{#each notes as n (n.id)}
						{@const b = bookByAbbrev(n.bookAbbrev)}
						<li>
							<a href={b ? placeHref({ book: b, chapter: n.chapter, verse: n.verseStart }) : '/app'}>
								{b ? b.name : n.bookAbbrev}
								{n.chapter}:{n.verseStart}
							</a>
							{#if n.body !== null}
								<p>{n.body}</p>
							{:else}
								<LockedPlaceholder />
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		{:else if loadState === 'ready' && filtered.length === 0}
			<p class="empty">No tracked passages or notes yet. Open any verse in the reader to add a note.</p>
		{/if}
	{/if}
</div>

<style>
	.queue {
		display: grid;
		gap: 1rem;
		padding: 1.25rem 1.5rem;
	}
	.toolbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.filter {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	select {
		padding: 0.3125rem 0.5rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-input);
		color: var(--text-primary);
		font-family: var(--sans);
		font-size: 0.8125rem;
	}
	.export-btn {
		padding: 0.375rem 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-surface);
		color: var(--text-primary);
		font-family: var(--sans);
		font-size: 0.8125rem;
		cursor: pointer;
	}
	.list,
	.notes-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.5rem;
	}
	.row {
		display: grid;
		grid-template-columns: 1fr auto auto;
		align-items: center;
		gap: 0.5rem;
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-surface);
	}
	.row a,
	.notes-list a {
		color: var(--gold-pale);
		text-decoration: none;
		font-size: 0.875rem;
		font-weight: 500;
	}
	.notes-block h3 {
		margin: 0 0 0.5rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.notes-list li {
		display: grid;
		gap: 0.25rem;
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-surface);
	}
	.notes-list p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-primary);
		white-space: pre-wrap;
	}
	.empty {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-secondary);
	}
</style>
