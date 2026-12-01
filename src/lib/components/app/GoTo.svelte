<script lang="ts">
	import { onMount } from 'svelte';
	import {
		bible,
		bookByAbbrev,
		matchBooks,
		parseReference,
		placeLabel,
		type BibleBook,
		type Place
	} from '#lib/bible.js';
	import type { SearchHit } from '#lib/server/bible.js';

	export interface Command {
		id: string;
		label: string;
		/** Other words that find it: "bigger" for Larger text. */
		words?: string;
		hint?: string;
		run: () => void;
	}

	let {
		onnavigate,
		current,
		chapter: currentChapter,
		commands = []
	}: {
		onnavigate: (place: Place) => void;
		current: BibleBook;
		chapter: number;
		/** Things the workspace can do, found by typing part of their name. */
		commands?: Command[];
	} = $props();

	let dialog = $state<HTMLDialogElement>();
	let input = $state<HTMLInputElement>();
	let text = $state('');
	// Raw, so a chosen book is still the same object as the one being read.
	let picked = $state.raw<BibleBook | undefined>();
	// The highlighted option; back to the first whenever the list of options changes.
	let active = $derived.by(() => (void options.length, 0));
	let search = $state<{ q: string; status: 'idle' | 'loading' | 'ready' | 'error'; hits: SearchHit[] }>({
		q: '',
		status: 'idle',
		hits: []
	});

	interface Option {
		id: string;
		label: string;
		hint?: string;
		/** The key that runs this option, shown as a keycap. */
		key?: string;
		parts?: string[];
		run: () => void;
	}

	// With a book chosen, the field takes a chapter (or chapter and verse) within it.
	const within = $derived(picked && /^\d{1,3}(\s*[:. ]\s*\d{0,3})?$/.test(text.trim()) ? picked : undefined);
	const reference = $derived(
		!text.trim()
			? undefined
			: within
				? parseReference(`${within.name} ${text.trim().replace(/[:. ]+$/, '')}`)
				: parseReference(text)
	);
	const bookMatches = $derived(
		text.trim() && !within ? matchBooks(text.replace(/\s+\d[\d:.\s–-]*$/, ''), 5) : []
	);
	const wantsSearch = $derived(text.trim().length >= 3 && !/\d/.test(text));
	// The key's name is known only in the browser; the server draws Backspace.
	let mac = $state(false);
	onMount(() => {
		mac = /Mac|iPhone|iPad/.test(navigator.platform);
	});

	const options = $derived.by<Option[]>(() => {
		const out: Option[] = [];
		if (reference) {
			out.push({
				id: 'ref',
				label: `Go to ${placeLabel(reference)}`,
				key: 'Enter',
				run: () => go(reference)
			});
		}
		for (const book of bookMatches) {
			if (reference && reference.book === book && !/\d/.test(text)) continue;
			out.push({
				id: `book-${book.slug}`,
				label: book.name,
				hint: `${book.chapters} ${book.chapters === 1 ? 'chapter' : 'chapters'}`,
				run: () => pick(book)
			});
		}
		// Commands whose name or other words hold everything typed.
		const typed = text.trim().toLowerCase().replace(/^>\s*/, '');
		if (typed.length >= 2 || text.trim().startsWith('>')) {
			const words = typed.split(/\s+/).filter(Boolean);
			for (const command of commands) {
				const hay = `${command.label} ${command.words ?? ''}`.toLowerCase();
				if (!words.every((w) => hay.includes(w))) continue;
				out.push({
					id: `cmd-${command.id}`,
					label: command.label,
					hint: command.hint ?? 'Command',
					run: () => {
						close();
						command.run();
					}
				});
			}
		}
		if (wantsSearch && search.q === text.trim()) {
			for (const hit of search.hits) {
				const book = bookByAbbrev(hit.book);
				if (!book) continue;
				const place = { book, chapter: hit.chapter, verse: hit.verse };
				out.push({
					id: `hit-${hit.book}.${hit.chapter}.${hit.verse}`,
					label: placeLabel(place),
					parts: hit.parts,
					run: () => go(place)
				});
			}
		}
		return out;
	});

	// Word search waits for a pause in typing, and drops answers to earlier words.
	$effect(() => {
		const q = text.trim();
		if (!wantsSearch) {
			search = { q: '', status: 'idle', hits: [] };
			return;
		}
		const controller = new AbortController();
		const timer = setTimeout(() => {
			search = { q, status: 'loading', hits: search.q === q ? search.hits : [] };
			fetch(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
				.then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
				.then((body: { hits: SearchHit[] }) => (search = { q, status: 'ready', hits: body.hits }))
				.catch((e) => {
					if (e?.name !== 'AbortError') search = { q, status: 'error', hits: [] };
				});
		}, 220);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	export function open(book?: BibleBook) {
		text = '';
		picked = book;
		dialog?.showModal();
		// A keyboard is at hand: start in the field. On a touch screen the chapter keys come first.
		if (!book || matchMedia('(pointer: fine)').matches) queueMicrotask(() => input?.focus());
		else queueMicrotask(() => dialog?.focus());
	}

	function clearBook() {
		picked = undefined;
		// On a touch screen the keyboard stays down, so the list of books is not covered.
		if (matchMedia('(pointer: fine)').matches) input?.focus();
	}

	function close() {
		dialog?.close();
	}

	function go(place: Place) {
		close();
		onnavigate(place);
	}

	function pick(book: BibleBook) {
		if (book.chapters === 1) return go({ book, chapter: 1 });
		picked = book;
		text = '';
		if (matchMedia('(pointer: fine)').matches) input?.focus();
	}

	// Letters leave the chosen book: they name another book, or words to find anywhere.
	function oninput() {
		if (picked && /[a-z]/i.test(text)) picked = undefined;
	}

	// Anywhere in the palette (the field or a chapter key), Backspace with nothing typed goes back to
	// every book, as the footer says.
	function ondialogkeydown(event: KeyboardEvent) {
		if (event.key !== 'Backspace' || text || !picked || event.defaultPrevented) return;
		event.preventDefault();
		picked = undefined;
		if (matchMedia('(pointer: fine)').matches) input?.focus();
		else dialog?.focus();
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'ArrowDown' && options.length) {
			event.preventDefault();
			active = (active + 1) % options.length;
			document.getElementById(`goto-${options[active].id}`)?.scrollIntoView({ block: 'nearest' });
		} else if (event.key === 'ArrowUp' && options.length) {
			event.preventDefault();
			active = (active - 1 + options.length) % options.length;
			document.getElementById(`goto-${options[active].id}`)?.scrollIntoView({ block: 'nearest' });
		} else if (event.key === 'Enter' && options[active]) {
			event.preventDefault();
			options[active].run();
		}
	}

	const testaments = [
		{ id: 'OT', label: 'Old Testament', books: bible.filter((b) => b.testament === 'OT') },
		{ id: 'NT', label: 'New Testament', books: bible.filter((b) => b.testament === 'NT') }
	];
</script>

<dialog
	bind:this={dialog}
	aria-label="Go to a passage"
	tabindex="-1"
	onclick={(e) => e.target === dialog && close()}
	onkeydown={ondialogkeydown}
>
	<div class="sheet">
		<div class="field">
			<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<circle cx="7" cy="7" r="4.25" stroke="currentColor" stroke-width="1.25" /><path
					d="m10.25 10.25 3 3"
					stroke="currentColor"
					stroke-width="1.25"
					stroke-linecap="round"
				/>
			</svg>
			{#if picked}
				<button type="button" class="scope" onclick={clearBook} aria-label="{picked.name}. Show all books">
					{picked.name}
					<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path d="m5 5 6 6m0-6-6 6" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" />
					</svg>
				</button>
			{/if}
			<input
				bind:this={input}
				bind:value={text}
				{onkeydown}
				{oninput}
				type="search"
				placeholder={picked ? 'Chapter, or chapter and verse' : 'John 3:16, or words to find'}
				aria-label={picked ? `Chapter of ${picked.name}` : 'Passage or words'}
				role="combobox"
				aria-expanded={options.length > 0}
				aria-controls={text.trim() ? 'goto-results' : undefined}
				aria-activedescendant={options[active] ? `goto-${options[active].id}` : undefined}
				autocomplete="off"
				spellcheck="false"
				maxlength="80"
			/>
			<button type="button" class="close" onclick={close}>
				<span class="sr-only">Close</span>
				<kbd aria-hidden="true">Esc</kbd>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="m4.5 4.5 7 7m0-7-7 7" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" />
				</svg>
			</button>
		</div>

		<div class="body">
			{#if text.trim()}
				<ul id="goto-results" role="listbox" aria-label="Results">
					{#each options as option, i (option.id)}
						<!-- svelte-ignore a11y_click_events_have_key_events (options are chosen from the search field with the arrow keys and Enter) -->
						<li
							id="goto-{option.id}"
							role="option"
							aria-selected={i === active}
							class:hit={option.parts}
							onclick={() => option.run()}
							onpointermove={() => (active = i)}
						>
							<span class="label">{option.label}</span>
							{#if option.parts}
								<span class="snippet">
									{#each option.parts as part, p (p)}{#if p % 2}<mark>{part}</mark>{:else}{part}{/if}{/each}
								</span>
							{:else if option.key}
								<kbd aria-hidden="true">{option.key}</kbd>
							{:else if option.hint}
								<span class="hint">{option.hint}</span>
							{/if}
						</li>
					{/each}
				</ul>
				{#if within && !reference}
					<p class="status" role="status">
						{within.name} has {within.chapters}
						{within.chapters === 1 ? 'chapter' : 'chapters'}.
					</p>
				{:else if wantsSearch}
					<p class="status" role="status">
						{#if search.status === 'loading' && !search.hits.length}
							Searching the Berean Standard Bible…
						{:else if search.status === 'error'}
							Search is unavailable right now. A reference still works.
						{:else if search.status === 'ready' && !search.hits.length}
							No verse in the BSB contains those words.
						{:else if search.status === 'ready'}
							{search.hits.length === 30
								? 'The 30 closest verses'
								: `${search.hits.length} ${search.hits.length === 1 ? 'verse' : 'verses'}`} in the Berean Standard
							Bible.
						{/if}
					</p>
				{:else if !options.length}
					<p class="status" role="status">Type a book and chapter, or three letters or more to search.</p>
				{/if}
			{:else if picked}
				{@const book = picked}
				<div class="picked">
					<h2>{book.name}</h2>
					<p>{book.chapters} {book.chapters === 1 ? 'chapter' : 'chapters'}</p>
				</div>
				<div class="keys" role="group" aria-label="Chapters of {book.name}">
					{#each Array.from({ length: book.chapters }, (_, i) => i + 1) as n (n)}
						<button
							type="button"
							class="key"
							aria-current={book === current && n === currentChapter ? 'page' : undefined}
							onclick={() => go({ book, chapter: n })}
							aria-label="{book.name} {n}"
						>
							{n}
						</button>
					{/each}
				</div>
			{:else}
				{#each testaments as t (t.id)}
					<h2 class="testament">{t.label}</h2>
					<div class="books">
						{#each t.books as book (book.slug)}
							<button type="button" class="book" class:here={book === current} onclick={() => pick(book)}>
								{book.name}
							</button>
						{/each}
					</div>
				{/each}
			{/if}
		</div>

		<footer>
			{#if picked && !text.trim()}
				<span><kbd>{mac ? 'Delete' : 'Backspace'}</kbd> all books</span>
			{:else}
				<span><kbd>↑</kbd><kbd>↓</kbd> choose</span>
				<span><kbd>Enter</kbd> open</span>
			{/if}
			<span class="aside"><kbd>←</kbd><kbd>→</kbd> chapters</span>
			<span><kbd>J</kbd><kbd>K</kbd> verses</span>
		</footer>
	</div>
</dialog>

<style>
	/* The one floating surface in the app. It settles into place and leaves the same way. */
	dialog {
		--away: translateY(0.5rem) scale(0.985);
		width: min(40rem, calc(100vw - 2rem));
		max-height: min(36rem, calc(100dvh - 6rem));
		margin: 12vh auto auto;
		padding: 0;
		border: 1px solid var(--border-strong);
		border-radius: 12px;
		background: var(--bg-surface);
		color: var(--text-body);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.09),
			0 0 0 1px rgba(0, 0, 0, 0.7),
			0 2px 4px rgba(0, 0, 0, 0.5),
			0 32px 64px -16px rgba(0, 0, 0, 0.9);
		overflow: hidden;
		opacity: 0;
		transform: var(--away);
		transition:
			opacity 0.14s var(--ease-out),
			transform 0.14s var(--ease-out),
			overlay 0.14s allow-discrete,
			display 0.14s allow-discrete;
	}
	dialog:focus {
		outline: none;
	}
	dialog[open] {
		opacity: 1;
		transform: none;
		transition-duration: 0.24s;
	}
	dialog::backdrop {
		background: rgba(5, 6, 8, 0);
		backdrop-filter: blur(0);
		transition:
			background-color 0.14s var(--ease-out),
			backdrop-filter 0.14s var(--ease-out),
			overlay 0.14s allow-discrete,
			display 0.14s allow-discrete;
	}
	dialog[open]::backdrop {
		background: rgba(5, 6, 8, 0.66);
		backdrop-filter: blur(3px);
		transition-duration: 0.24s;
	}
	@starting-style {
		dialog[open] {
			opacity: 0;
			transform: var(--away);
		}
		dialog[open]::backdrop {
			background: rgba(5, 6, 8, 0);
			backdrop-filter: blur(0);
		}
	}
	.sheet {
		display: flex;
		flex-direction: column;
		max-height: inherit;
	}

	/* ---------- the field ---------- */
	.field {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		padding: 0 0.625rem 0 1.125rem;
		border-bottom: 1px solid var(--border-subtle);
		color: var(--text-secondary);
		transition: border-color 0.2s var(--ease-out);
	}
	.field:focus-within {
		border-bottom-color: var(--gold-line);
	}
	.field > svg {
		flex: none;
		width: 1rem;
		height: 1rem;
		transition: color 0.2s var(--ease-out);
	}
	.field:focus-within > svg {
		color: var(--accent-gold);
	}
	/* The chosen book sits in the field as a key; pressing it, or deleting past it, lets it go. */
	.scope {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 1.75rem;
		padding: 0 0.375rem 0 0.625rem;
		border: 1px solid var(--gold-line);
		border-radius: 6px;
		background: var(--gold-dim);
		box-shadow: inset 0 1px 0 var(--edge-light);
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--gold-pale);
		white-space: nowrap;
		transition:
			border-color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	.scope svg {
		width: 0.875rem;
		height: 0.875rem;
		color: var(--accent-gold);
	}
	.scope:hover {
		border-color: var(--gold-edge);
	}
	.scope:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	input {
		flex: 1;
		min-width: 0;
		height: 3.5rem;
		padding: 0;
		border: 0;
		background: transparent;
		font: inherit;
		font-size: 1rem;
		letter-spacing: -0.005em;
		color: var(--text-primary);
		outline: none;
	}
	input::placeholder {
		color: var(--text-secondary);
	}
	input::-webkit-search-cancel-button {
		display: none;
	}
	.close {
		flex: none;
		display: grid;
		place-items: center;
		min-width: 2rem;
		height: 2rem;
		padding: 0 0.25rem;
		border-radius: 6px;
		color: var(--text-secondary);
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.close:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.close:active kbd {
		transform: translateY(1px);
		box-shadow: none;
	}
	.close svg {
		display: none;
		width: 1rem;
		height: 1rem;
	}
	.close kbd {
		margin: 0;
	}

	/* ---------- the body ---------- */
	.body {
		flex: 1;
		min-height: 0;
		overflow: auto;
		padding: 0.5rem;
		overscroll-behavior: contain;
		scroll-padding-block: 0.5rem;
		scrollbar-width: thin;
	}
	ul {
		display: grid;
		gap: 1px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		min-height: 2.5rem;
		padding: 0.5rem 0.625rem 0.5rem 0.75rem;
		border-radius: 7px;
		cursor: pointer;
	}
	li.hit {
		flex-direction: column;
		align-items: stretch;
		gap: 0.125rem;
		padding-block: 0.625rem 0.6875rem;
	}
	li[aria-selected='true'] {
		background: var(--bg-hover);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	li:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.label {
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	li[aria-selected='true'] .label {
		color: var(--gold-pale);
	}
	.hint {
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
	}
	li kbd {
		margin: 0;
		opacity: 0;
	}
	li[aria-selected='true'] kbd {
		opacity: 1;
	}
	.snippet {
		font-family: var(--serif);
		font-size: 1rem;
		line-height: 1.5;
		color: var(--text-body);
		text-wrap: pretty;
	}
	li[aria-selected='true'] .snippet {
		color: var(--text-primary);
	}
	mark {
		color: var(--gold-pale);
		background: var(--gold-dim);
		border-bottom: 1px solid var(--gold-line);
		border-radius: 2px;
		padding: 0 2px;
	}
	.status {
		margin: 0.5rem 0.75rem 0.5rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}

	/* The canon as an index, read down each column in its own order. */
	.testament {
		margin: 0.75rem 0.75rem 0.375rem;
		font-size: 0.75rem;
		font-weight: 400;
		color: var(--text-secondary);
	}
	.books {
		columns: 4 8rem;
		column-gap: 0.25rem;
		margin-bottom: 0.5rem;
	}
	.books:last-child {
		margin-bottom: 0.25rem;
	}
	.book {
		display: block;
		width: 100%;
		min-height: 1.875rem;
		padding: 0 0.75rem;
		border-radius: 6px;
		break-inside: avoid;
		font-size: 0.8125rem;
		color: var(--text-body);
		text-align: start;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.book:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.book:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.book.here {
		color: var(--accent-gold);
		font-weight: 500;
	}

	/* A chosen book: its name, then every chapter as a key. */
	.picked {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.75rem;
		margin: 0.625rem 0.75rem 0.875rem;
	}
	.picked h2 {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.5rem;
		font-weight: 400;
		line-height: 1.2;
		letter-spacing: -0.015em;
		color: var(--text-primary);
	}
	.picked p {
		margin: 0;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
	}
	.keys {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(2.75rem, 1fr));
		gap: 0.375rem;
		padding: 0 0.75rem 0.75rem;
	}
	.key {
		height: 2.5rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-raised);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
		font-size: 0.875rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-primary);
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out),
			box-shadow 0.12s var(--ease-out);
	}
	.key:hover {
		background: var(--bg-hover);
		border-color: var(--border-active);
	}
	.key:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.5);
	}
	/* The chapter being read is the lit key, as it is in the rail. */
	.key[aria-current] {
		background: var(--accent-gold);
		border-color: var(--gold-edge);
		color: var(--bg-canvas);
		font-weight: 600;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.35),
			0 1px 2px rgba(0, 0, 0, 0.6);
	}

	/* ---------- keys worth knowing ---------- */
	footer {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem 1.25rem;
		padding: 0.625rem 1.125rem;
		border-top: 1px solid var(--border-subtle);
		background: var(--bg-input);
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	footer .aside {
		margin-left: auto;
	}
	kbd {
		display: inline-grid;
		place-items: center;
		min-width: 1.25rem;
		height: 1.25rem;
		margin-right: 0.25rem;
		padding: 0 0.3125rem;
		border: 1px solid var(--border-strong);
		border-radius: 4px;
		background: var(--bg-raised);
		box-shadow:
			0 1px 0 rgba(0, 0, 0, 0.6),
			inset 0 1px 0 var(--edge-light);
		font: inherit;
		font-size: 0.6875rem;
		line-height: 1;
		color: var(--text-body);
	}
	@media (max-width: 40rem) {
		dialog {
			--away: translateY(1rem);
			width: 100vw;
			max-width: none;
			height: 100dvh;
			max-height: none;
			margin: 0;
			border: 0;
			border-radius: 0;
		}
		.books {
			columns: 2;
		}
		footer {
			display: none;
		}
	}
	@media (pointer: coarse) {
		.book,
		.scope {
			min-height: 2.75rem;
		}
		.close {
			min-width: 2.75rem;
			height: 2.75rem;
		}
		.close kbd {
			display: none;
		}
		.close svg {
			display: block;
		}
		.key {
			height: 2.75rem;
		}
		li {
			min-height: 2.75rem;
		}
	}
</style>
