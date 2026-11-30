<script lang="ts">
	import { page } from '$app/state';
	import SignInPrompt from '#lib/components/account/SignInPrompt.svelte';
	import LockedPlaceholder from '#lib/components/vault/LockedPlaceholder.svelte';
	import SetPassphrasePanel from '#lib/components/vault/SetPassphrasePanel.svelte';
	import UnlockPanel from '#lib/components/vault/UnlockPanel.svelte';
	import { decryptField, encryptField } from '#lib/crypto/envelope.js';
	import { vault } from '#lib/stores/vault.svelte.js';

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

	let notes = $state<NoteItem[]>([]);
	let draft = $state('');
	let saving = $state(false);
	let errorMsg = $state('');

	$effect(() => {
		const user = page.data.user;
		const b = bookAbbrev;
		const c = chapter;
		const v = verse;
		const key = vault.key;
		const status = vault.status;

		if (!user) {
			notes = [];
			return;
		}

		// A new verse (or a change of vault or visitor) cancels the answer for the one before.
		const controller = new AbortController();
		const { signal } = controller;
		notes = [];
		errorMsg = '';
		fetch(`/api/notes?book=${encodeURIComponent(b)}&chapter=${c}`, { signal })
			.then((r) => (r.ok ? r.json() : null))
			.then(async (data: { notes?: Array<Omit<NoteItem, 'body'>> } | null) => {
				if (signal.aborted || !data?.notes) return;
				const forVerse = data.notes.filter((n) => n.verseStart <= v && n.verseEnd >= v);
				const decrypted: NoteItem[] = [];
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
					decrypted.push({ ...n, body });
				}
				if (!signal.aborted) notes = decrypted;
			})
			// Notes that can't be fetched just aren't listed; writing a new one still says if it fails.
			.catch(() => {});

		return () => controller.abort();
	});

	/** The passage the panel is showing now, to check an answer still belongs to it. */
	const here = () => `${page.data.user?.id}:${bookAbbrev}.${chapter}.${verse}`;

	async function saveNote(e: SubmitEvent) {
		e.preventDefault();
		const user = page.data.user;
		if (saving || !user || !vault.key || !draft.trim()) return;
		errorMsg = '';
		saving = true;
		// The verse this note is for, even if another verse is chosen while it saves.
		const at = here();
		const body = draft.trim();
		const target = { bookAbbrev, chapter, verse };
		try {
			const id = crypto.randomUUID();
			const bodyEnc = await encryptField(vault.key, body, {
				userId: user.id,
				table: 'study_notes',
				rowId: id,
				field: 'body_enc'
			});
			const res = await fetch('/api/notes', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					id,
					bookAbbrev: target.bookAbbrev,
					chapter: target.chapter,
					verseStart: target.verse,
					verseEnd: target.verse,
					bodyEnc
				})
			});
			if (!res.ok) throw new Error('save failed');
			const { note } = (await res.json()) as { note: Omit<NoteItem, 'body'> };
			if (draft.trim() === body) draft = '';
			// Saved either way; it is listed only if its verse is still the one shown.
			if (here() === at) notes = [{ ...note, body }, ...notes];
		} catch {
			if (here() === at) errorMsg = "Your note couldn't be saved. It's still here; try again.";
		} finally {
			saving = false;
		}
	}

	// The note being deleted, so a second tap doesn't send it twice.
	let removing = $state<string | null>(null);

	async function removeNote(id: string) {
		if (removing) return;
		removing = id;
		errorMsg = '';
		const at = here();
		const res = await fetch(`/api/notes?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(
			() => null
		);
		removing = null;
		if (res?.ok) notes = notes.filter((n) => n.id !== id);
		else if (here() === at) errorMsg = "That note couldn't be deleted. Check your connection and try again.";
	}
</script>

<section class="notes-section" aria-label="Passage notes">
	<h3>Notes</h3>

	{#if !page.data.user}
		<SignInPrompt message="Sign in to save private encrypted notes." />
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
		<form onsubmit={saveNote} class="note-form">
			<textarea
				bind:value={draft}
				rows={3}
				placeholder="Write a private note on verse {verse}…"
				aria-label="Note for verse {verse}"></textarea>
			{#if errorMsg}
				<p class="error" role="alert">{errorMsg}</p>
			{/if}
			<button type="submit" class="save-btn" disabled={saving || !draft.trim()}>
				{saving ? 'Encrypting…' : 'Save note'}
			</button>
		</form>

		{#if notes.length > 0}
			<ul class="note-list">
				{#each notes as n (n.id)}
					<li class="note-item">
						{#if n.body !== null}
							<p class="note-body">{n.body}</p>
						{:else}
							<LockedPlaceholder label="Could not decrypt this note" />
						{/if}
						<button
							type="button"
							class="del-btn"
							disabled={removing !== null}
							onclick={() => removeNote(n.id)}
						>
							{removing === n.id ? 'Deleting…' : 'Delete'}
						</button>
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
	h3 {
		margin: 0;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
		text-transform: uppercase;
		letter-spacing: 0.04em;
	}
	.note-form {
		display: grid;
		gap: 0.5rem;
	}
	textarea {
		width: 100%;
		padding: 0.5rem 0.625rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-input);
		color: var(--text-primary);
		font-family: var(--sans);
		font-size: 0.875rem;
		line-height: 1.5;
		resize: vertical;
		box-sizing: border-box;
	}
	.save-btn {
		justify-self: start;
		padding: 0.375rem 0.75rem;
		border: 1px solid var(--gold-line);
		border-radius: 6px;
		background: color-mix(in srgb, var(--gold-dim) 45%, var(--bg-surface));
		color: var(--gold-pale);
		font-family: var(--sans);
		font-size: 0.8125rem;
		cursor: pointer;
	}
	.save-btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.note-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 0.625rem;
	}
	.note-item {
		display: grid;
		gap: 0.375rem;
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-surface);
	}
	.note-body {
		margin: 0;
		font-size: 0.875rem;
		line-height: 1.55;
		color: var(--text-primary);
		white-space: pre-wrap;
	}
	.del-btn {
		justify-self: end;
		background: none;
		border: 0;
		padding: 0;
		font-size: 0.75rem;
		color: var(--text-secondary);
		cursor: pointer;
	}
	.del-btn:hover {
		color: var(--status-error);
	}
	.error {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--status-error);
	}
</style>
