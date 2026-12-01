<script lang="ts">
	// A passage's tags (#covenant, #sermon-prep), set in the Compare drawer (Subphase 3.4).
	// Tags are sealed in the browser before they are saved and opened after they load; the server
	// keeps only the envelope. While the notes are locked, tags can't be read or changed.
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { vault } from '#lib/stores/vault.svelte.js';
	import { MAX_TAGS, normalizeTag, openTags, sealTags, withTag } from '#lib/study/tags.js';
	import type { VerseTracking } from '#lib/study/taxonomy.js';

	let {
		bookAbbrev,
		chapter,
		verse,
		tracking,
		onsaved
	}: {
		bookAbbrev: string;
		chapter: number;
		verse: number;
		tracking: VerseTracking | null;
		onsaved?: (item: VerseTracking) => void;
	} = $props();

	const passage = $derived({ bookAbbrev, chapter, verseStart: verse, verseEnd: verse });

	/** The tags shown; null while they are being opened or can't be. */
	let tags = $state<string[] | null>(null);
	let unreadable = $state(false);
	let entry = $state('');
	let saving = $state(false);
	let errorMsg = $state('');
	let inputEl = $state<HTMLInputElement>();

	// The passage whose tags are shown, so a fresh save (which changes the envelope) re-opens them
	// in place instead of blanking the chips first.
	let shownFor = '';
	// The passage the save now on its way belongs to. The editor is shared by every verse, so a
	// save for a verse since left must not hold back the tags of the verse now shown.
	let savingFor = '';

	$effect(() => {
		const user = page.data.user;
		const key = vault.key;
		const p = passage;
		const sealed = tracking?.tagsEnc ?? null;
		const id = `${user?.id}:${p.bookAbbrev}.${p.chapter}.${p.verseStart}`;
		if (id !== shownFor) {
			shownFor = id;
			queued = false;
			tags = null;
			entry = '';
			errorMsg = '';
		}
		unreadable = false;
		if (!user || !key) return;
		let stale = false;
		void openTags(key, user.id, p, sealed).then((opened) => {
			if (stale) return;
			unreadable = opened === null;
			// A save of this passage's tags may be on its way; its result arrives here next.
			if ((saving && savingFor === id) || queued) return;
			tags = opened ?? [];
			confirmed = tags;
		});
		return () => {
			stale = true;
		};
	});

	// The tags the server last confirmed, to fall back to if a save fails.
	let confirmed: string[] = [];
	// A change made while a save is on its way waits for it, then goes as the latest list.
	let queued = false;

	/** Shows `next` at once and saves it; changes made meanwhile follow in one more save. */
	async function save(next: string[]) {
		const user = page.data.user;
		const key = vault.key;
		if (!user || !key || tags === null) return;
		tags = next;
		errorMsg = '';
		if (saving) {
			queued = true;
			return;
		}
		const p = passage;
		// Read now: by the time the tags are sealed the reader may be on another verse, and its
		// status and priority must not be saved onto this one.
		const status = tracking?.status ?? 'unread';
		const priority = tracking?.priority ?? 'none';
		// This passage's last confirmed tags, kept with the save: `confirmed` is shared by every
		// verse and may hold another verse's tags by the time this save fails.
		const fallback = confirmed;
		const same = () =>
			p.bookAbbrev === passage.bookAbbrev &&
			p.chapter === passage.chapter &&
			p.verseStart === passage.verseStart;
		saving = true;
		savingFor = shownFor;
		// Set when this save fails after the reader has moved to another verse.
		let leftBehind = false;
		try {
			const tagsEnc = await sealTags(key, user.id, p, next);
			const res = await fetch('/api/tracking', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					...p,
					status,
					priority,
					tagsEnc
				})
			});
			if (!res.ok) throw new Error(String(res.status));
			const { item } = (await res.json()) as { item: VerseTracking };
			if (same()) confirmed = next;
			onsaved?.(item);
		} catch {
			if (same()) {
				queued = false;
				tags = fallback;
				confirmed = fallback;
				errorMsg = "Tags couldn't be saved. Check your connection and try again.";
			} else {
				leftBehind = true;
			}
		} finally {
			saving = false;
			savingFor = '';
		}
		// `queued` is cleared whenever the passage changes, so a change still waiting belongs to the
		// passage now shown, even when the save it waited behind was for the verse before.
		let pending: Promise<void> | null = null;
		if (queued && tags !== null) {
			queued = false;
			pending = save(tags);
		}
		// Said after the waiting save starts, since starting one clears the message.
		if (leftBehind) {
			errorMsg = `Tags on ${p.bookAbbrev} ${p.chapter}:${p.verseStart} couldn't be saved. Go back to that verse to add them again.`;
		}
		await pending;
	}

	function add() {
		if (tags === null) return;
		const next = withTag(tags, entry);
		entry = '';
		if (next.length !== tags.length) void save(next);
	}

	async function remove(tag: string) {
		if (tags === null) return;
		await save(tags.filter((t) => t !== tag));
		await tick();
		inputEl?.focus();
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' || e.key === ',' || (e.key === ' ' && entry.trim())) {
			e.preventDefault();
			add();
		} else if (e.key === 'Backspace' && !entry && tags?.length) {
			e.preventDefault();
			void remove(tags[tags.length - 1]);
		}
	}

	const preview = $derived(normalizeTag(entry));
</script>

{#if page.data.user}
	{#if vault.status !== 'unlocked'}
		{#if tracking?.tagsEnc}
			<p class="quiet">Tags are locked with your notes.</p>
		{/if}
	{:else if unreadable}
		<p class="quiet">These tags could not be decrypted.</p>
	{:else if tags !== null}
		<div class="tags" role="group" aria-label="Tags on verse {verse}">
			{#each tags as tag (tag)}
				<span class="tag">
					<span>#{tag}</span>
					<button
						type="button"
						class="remove"
						aria-label="Remove tag {tag}"
						disabled={saving}
						onclick={() => remove(tag)}
					>
						<svg viewBox="0 0 12 12" fill="none" aria-hidden="true">
							<path
								d="m3.5 3.5 5 5m0-5-5 5"
								stroke="currentColor"
								stroke-width="1.25"
								stroke-linecap="round"
							/>
						</svg>
					</button>
				</span>
			{/each}
			{#if tags.length < MAX_TAGS}
				<label class="add">
					<span class="hash" aria-hidden="true">#</span>
					<input
						bind:this={inputEl}
						bind:value={entry}
						type="text"
						placeholder="Add tag"
						aria-label="Add a tag to verse {verse}"
						aria-describedby={preview && preview !== entry.replace(/^#/, '') ? 'tag-shape' : undefined}
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
						maxlength="40"
						{onkeydown}
						onblur={() => entry.trim() && add()}
					/>
				</label>
			{/if}
		</div>
		{#if preview && preview !== entry.replace(/^#/, '')}
			<p id="tag-shape" class="quiet">Saves as #{preview}</p>
		{/if}
		{#if errorMsg}
			<p class="error" role="alert">{errorMsg}</p>
		{/if}
	{/if}
{/if}

<style>
	.tags {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.375rem;
	}
	.tag {
		display: inline-flex;
		align-items: center;
		gap: 0.125rem;
		min-height: 1.75rem;
		padding: 0 0.25rem 0 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-body);
	}
	.remove {
		display: grid;
		place-items: center;
		width: 1.25rem;
		height: 1.25rem;
		border-radius: 999px;
		color: var(--text-secondary);
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.remove svg {
		width: 0.75rem;
		height: 0.75rem;
	}
	.remove:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.add {
		display: inline-flex;
		align-items: center;
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border: 1px dashed var(--border-strong);
		border-radius: 999px;
		font-size: 0.75rem;
		color: var(--text-secondary);
		cursor: text;
		transition: border-color 0.15s var(--ease-out);
	}
	.add:hover {
		border-color: var(--border-active);
	}
	.add:focus-within {
		border-style: solid;
		border-color: var(--border-active);
		outline: 2px solid var(--accent-gold);
		outline-offset: 2px;
	}
	.hash {
		color: var(--text-secondary);
	}
	.add input {
		width: 6.5rem;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		font-weight: 500;
		color: var(--text-primary);
		outline: none;
	}
	.add input::placeholder {
		color: var(--text-secondary);
	}
	.quiet {
		margin: 0;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.error {
		margin: 0;
		font-size: 0.75rem;
		color: var(--status-error);
	}
</style>
