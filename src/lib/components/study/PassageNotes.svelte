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

		let cancelled = false;
		fetch(`/api/notes?book=${encodeURIComponent(b)}&chapter=${c}`)
			.then((r) => (r.ok ? r.json() : null))
			.then(async (data: { notes?: Array<Omit<NoteItem, 'body'>> } | null) => {
				if (cancelled || !data?.notes) return;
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
				if (!cancelled) notes = decrypted;
			})
			.catch(() => {});

		return () => {
			cancelled = true;
		};
	});

	async function saveNote(e: SubmitEvent) {
		e.preventDefault();
		const user = page.data.user;
		if (!user || !vault.key || !draft.trim()) return;
		errorMsg = '';
		saving = true;
		try {
			const id = crypto.randomUUID();
			const bodyEnc = await encryptField(vault.key, draft.trim(), {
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
					bookAbbrev,
					chapter,
					verseStart: verse,
					verseEnd: verse,
					bodyEnc
				})
			});
			if (!res.ok) throw new Error('Could not save note.');
			const { note } = (await res.json()) as { note: Omit<NoteItem, 'body'> };
			notes = [{ ...note, body: draft.trim() }, ...notes];
			draft = '';
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Could not save note.';
		} finally {
			saving = false;
		}
	}

	async function removeNote(id: string) {
		const res = await fetch(`/api/notes?id=${encodeURIComponent(id)}`, { method: 'DELETE' });
		if (res.ok) {
			notes = notes.filter((n) => n.id !== id);
		}
	}
</script>

<section class="notes-section" aria-label="Passage notes">
	<h4>Notes</h4>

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
				aria-label="Note for verse {verse}"
			></textarea>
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
						<button type="button" class="del-btn" onclick={() => removeNote(n.id)}>Delete</button>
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
	h4 {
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
		color: #e58b8b;
	}
	.error {
		margin: 0;
		font-size: 0.8125rem;
		color: #e58b8b;
	}
</style>
