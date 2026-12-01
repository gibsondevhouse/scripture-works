<script lang="ts">
	import { onMount, tick, untrack } from 'svelte';
	import { afterNavigate, goto, replaceState } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import Reader from '#lib/components/reader/Reader.svelte';
	import TrackingPopover from '#lib/components/study/TrackingPopover.svelte';
	import { neighbour, placeHref, placeLabel, readerEnglish, type BibleBook, type Place } from '#lib/bible.js';
	import { originalFor } from '#lib/data/texts.js';
	import type { Passage, TextId } from '#lib/data/passages.js';
	import type { VerseLayout } from '#lib/layout.js';
	import { SIZE_MAX, SIZE_MIN, clampSize, sizeScale, type ReaderMode, type ReaderPrefs } from '#lib/prefs.js';
	import { priorityOption, statusOption, type VerseTracking } from '#lib/study/taxonomy.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import ChapterTurn from './ChapterTurn.svelte';
	import CompareDrawer from './CompareDrawer.svelte';

	// The reader: one chapter, read as running text or studied in columns with Compare beside it.
	// It sits inside the workspace shell (sidebar, Go to), which stays put as chapters change.

	let {
		book,
		chapter,
		verse,
		verses,
		text,
		layout = []
	}: {
		book: BibleBook;
		chapter: number;
		/** The verse the address names, or null to open the chapter with nothing chosen. */
		verse: number | null;
		verses: number;
		text: Partial<Record<TextId, string[]>>;
		/** Where the BSB's paragraphs, poetry lines and headings start, for Read mode. */
		layout?: VerseLayout[];
	} = $props();

	const passage = $derived<Passage>({
		id: `${book.slug}-${chapter}`,
		book: book.name,
		short: book.short,
		chapter,
		from: 1,
		to: verses,
		testament: book.testament,
		text,
		layout
	});
	const original = $derived(originalFor(book.testament));
	const prev = $derived(neighbour(book, chapter, -1));
	const next = $derived(neighbour(book, chapter, 1));

	// The chosen verse starts as the one the address names, and starts again on every new chapter.
	// The reader can change it in between (writable derived: assigning overrides it until the next reset).
	const place = $derived(`${book.slug}/${chapter}`);
	let selected = $derived.by<number | null>(() => (void place, verse));
	// The verse Compare last described, kept while its panel slides away so it does not empty mid-motion.
	let shown = $derived.by<number | null>(() => (void place, verse));

	/** Every change of the chosen verse goes through here, so Compare keeps the last one it showed. */
	function choose(v: number | null) {
		selected = v;
		if (v !== null) shown = v;
	}
	const study = $derived(workspace.prefs.mode === 'study');
	// Phones get Compare as a sheet from below instead of a side panel (see the 44rem rule in the shell).
	let narrow = $state(false);

	// On narrow screens the top bar steps aside while reading down the page and returns on the way up.
	let barAway = $state(false);
	let lastTop = 0;
	function onscroll(event: Event) {
		const el = event.target as HTMLElement;
		if (!el.classList?.contains('grid')) return;
		const top = el.scrollTop;
		if (top > lastTop + 6 && top > 96) barAway = true;
		else if (top < lastTop - 6 || top < 24) barAway = false;
		lastTop = top;
	}

	// The shell makes room for what the reader has open, and remembers the verse with the place.
	$effect(() => {
		workspace.drawer = !narrow && (study || selected !== null);
		workspace.sheetOpen = narrow && selected !== null;
		workspace.barAway = barAway;
		workspace.verse = selected;
	});
	$effect(() => () => {
		workspace.drawer = false;
		workspace.sheetOpen = false;
		workspace.barAway = false;
	});

	let atOpening = $state(true);
	let reader = $state<ReturnType<typeof Reader>>();
	let drawerRef = $state<ReturnType<typeof CompareDrawer>>();
	let trackingPopoverRef = $state<ReturnType<typeof TrackingPopover>>();
	let chapterTracking = $state<Record<number, VerseTracking>>({});

	// Load verse-level study tracking for the active chapter when signed in.
	$effect(() => {
		const userId = page.data.user?.id;
		const abbrev = book.abbrev;
		const ch = chapter;
		chapterTracking = {};
		if (!userId) return;
		const controller = new AbortController();
		fetch(`/api/tracking?book=${encodeURIComponent(abbrev)}&chapter=${ch}`, {
			signal: controller.signal
		})
			.then((r) => (r.ok ? r.json() : null))
			.then((data: { items?: VerseTracking[] } | null) => {
				if (controller.signal.aborted || !data?.items) return;
				const nextMap: Record<number, VerseTracking> = {};
				for (const item of data.items) {
					if (item.verseStart > 0) nextMap[item.verseStart] = item;
				}
				chapterTracking = nextMap;
			})
			.catch(() => {});
		return () => controller.abort();
	});

	// The columns: the chosen English texts, then the original language when it is shown.
	// The server renders Read mode, which is also what a first visit sees, so nothing jumps.
	let panes = $state<TextId[]>(['bsb']);
	const base = $derived(panes.find((id) => readerEnglish.includes(id)) ?? 'bsb');

	function panesFrom(p: ReaderPrefs, orig: TextId): TextId[] {
		if (p.mode === 'read') return p.columns.slice(0, 1);
		const english = p.columns.slice(0, p.original ? 2 : 3);
		return p.original ? [...english, orig] : english;
	}

	/** Read shows the page; Study brings back every column and the Compare panel in one motion. */
	/** A− and A+: one step smaller or larger, said aloud since nothing else on screen names the size. */
	function resize(step: -1 | 1) {
		const next = clampSize(workspace.prefs.size + step);
		if (next === workspace.prefs.size) return;
		workspace.prefs.size = next;
		toast = `Text size ${Math.round(sizeScale(next) * 100)}%`;
	}

	function setMode(mode: ReaderMode) {
		workspace.prefs.mode = mode;
		panes = panesFrom(workspace.prefs, original);
	}
	// The mode can also be changed from the Go to palette; the columns follow it either way.
	$effect(() => {
		void workspace.prefs.mode;
		if (!workspace.ready) return;
		untrack(() => (panes = panesFrom(workspace.prefs, original)));
	});

	onMount(() => {
		workspace.init();
		panes = panesFrom(workspace.prefs, original);
		if (verse !== null && verse > 1) reader?.reveal(verse, 'center');
		const phone = window.matchMedia('(max-width: 44rem)');
		const update = () => (narrow = phone.matches);
		update();
		phone.addEventListener('change', update);
		return () => phone.removeEventListener('change', update);
	});

	const isOriginal = (id: TextId) => id === 'wlc' || id === 'tr';

	// A new chapter has arrived from the server (the first page load is handled in onMount).
	afterNavigate((navigation) => {
		if (navigation.type === 'enter' || navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		panes = panes.map((id) => (isOriginal(id) ? original : id));
		barAway = false;
		const v = verse;
		if (v !== null && v > 1) requestAnimationFrame(() => reader?.reveal(v, 'center'));
		else reader?.toTop();
	});

	/** The reader changed its columns. They become the remembered layout: all of them in Study; in Read,
	 *  the one text being read moves to the front and the Study columns behind it are kept. */
	function setPanes(onScreen: TextId[]) {
		panes = onScreen;
		if (!workspace.ready) return;
		const prefs = workspace.prefs;
		const english = onScreen.filter((id) => readerEnglish.includes(id));
		if (prefs.mode === 'study') {
			prefs.columns = english.length ? english : ['bsb'];
			prefs.original = onScreen.some(isOriginal);
		} else if (english[0] && english[0] !== prefs.columns[0]) {
			prefs.columns = [english[0], ...prefs.columns.filter((id) => id !== english[0])].slice(0, 3);
		}
	}

	/** Keeps the address in step with the chosen verse, so a link opens to the same place. */
	function select(v: number | null) {
		const url = new URL(location.href);
		if (v === null) url.searchParams.delete('v');
		else url.searchParams.set('v', String(v));
		replaceState(url, {});
		// On a phone the sheet rises over the lower part of the page; keep the chosen verse above it.
		if (v !== null && narrow) requestAnimationFrame(() => reader?.keepClear(v, window.innerHeight * 0.6));
	}

	function release() {
		if (selected === null) return;
		// Letting the verse go makes Compare inert; focus inside it (or on the verse's rail) goes back
		// to the verse's number first, so it never drops to the page (CC-003-07).
		if (document.activeElement?.closest('aside.drawer, section.sheet, .flow-rail, .rail-slot')) {
			document
				.querySelector<HTMLElement>(`[data-verse="${selected}"] button`)
				?.focus({ preventScroll: true });
		}
		selected = null;
		select(null);
	}

	function navigate(to: Place) {
		// A second turn before the first has finished cancels the first; that is not an error.
		goto(placeHref(to), { reset: false }).catch(() => {});
	}

	function move(step: 1 | -1) {
		const v = Math.min(verses, Math.max(1, (selected ?? 0) + step));
		if (v === selected) return;
		choose(v);
		select(v);
		reader?.reveal(v);
	}

	// The sign-in note under the mark button belongs to the chapter it was asked from.
	let showSignInForMark = $state(false);
	$effect(() => {
		void place;
		showSignInForMark = false;
	});

	// The chapter whose end (and its mark button) the reader has scrolled to on this visit. A chapter
	// is marked read from there, never from the top: C/M can't mark one before then.
	let endReached = $state<string | null>(null);
	let toast = $state('');

	// The note fades on its own; it explains a key press that did nothing or confirms a completion.
	$effect(() => {
		if (!toast) return;
		const timer = setTimeout(() => (toast = ''), 3200);
		return () => clearTimeout(timer);
	});

	function toggleChapterRead() {
		if (!page.data.user) {
			showSignInForMark = true;
			return;
		}
		const markingRead = !workspace.readChapters.has(chapter);
		const at = place;
		void workspace.toggleRead({ book, chapter }).then((saved) => {
			if (!saved && place === at)
				toast = `Couldn't save ${placeLabel({ book, chapter })}. Check your connection and try again.`;
		});
		toast = markingRead
			? next
				? `${placeLabel({ book, chapter })} marked read · Next: ${placeLabel(next)}`
				: `${placeLabel({ book, chapter })} marked read`
			: `${placeLabel({ book, chapter })} marked unread`;
	}

	// A key with no verse chosen acts on the verse at the top of the page, not on verse 1.
	function actionVerse(): number {
		return selected ?? reader?.firstInView() ?? 1;
	}

	function handleVerseAction(action: 'compare' | 'status' | 'priority' | 'note' | 'echoes', v: number) {
		choose(v);
		select(v);
		reader?.reveal(v);
		if (action === 'compare') {
			void tick().then(() => drawerRef?.focusSection('compare'));
		} else if (action === 'echoes') {
			void tick().then(() => drawerRef?.focusSection('echoes'));
		} else if (action === 'note') {
			void tick().then(() => drawerRef?.focusSection('notes'));
		} else {
			trackingPopoverRef?.open(v, action, chapterTracking[v] ?? null);
		}
	}

	// The arrow keys turn the chapter only from the page itself: not while Go to is open or Compare
	// is open on a chosen verse (Esc lets it go), and not from a button in the reader's tools or in
	// Compare. The chapter title and steps leave them working.
	function arrowsTurn(target: HTMLElement): boolean {
		if (selected !== null || document.querySelector('dialog[open]')) return false;
		if (target.closest('aside.drawer, section.sheet')) return false;
		return !target
			.closest('button')
			?.closest('[role="toolbar"], [role="group"], [role="radiogroup"], .tools');
	}

	// The reader's own keys; Go to, / and [ belong to the shell and work on every page.
	function onkeydown(event: KeyboardEvent) {
		if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
		const target = event.target as HTMLElement;
		if (target.closest('input, textarea, select, [contenteditable], dialog')) return;
		const key = event.key.toLowerCase();
		if (event.key === 'Escape' && selected !== null) {
			event.preventDefault();
			release();
		} else if (event.key === 'ArrowLeft' && prev) {
			if (!arrowsTurn(target)) return;
			event.preventDefault();
			navigate(prev);
		} else if (event.key === 'ArrowRight' && next) {
			if (!arrowsTurn(target)) return;
			event.preventDefault();
			navigate(next);
		} else if (key === 'j' || key === 'k') {
			event.preventDefault();
			move(key === 'j' ? 1 : -1);
		} else if (key === 'm' || key === 'c') {
			event.preventDefault();
			if (workspace.readChapters.has(chapter) || endReached === place) {
				toast = '';
				toggleChapterRead();
			} else {
				toast = `Read to the end of ${placeLabel({ book, chapter })} to mark it read.`;
			}
		} else if (key === '-' || key === '=' || key === '+') {
			event.preventDefault();
			resize(key === '-' ? -1 : 1);
		} else if (key === 'd') {
			event.preventDefault();
			handleVerseAction('compare', actionVerse());
		} else if (key === 'e') {
			event.preventDefault();
			handleVerseAction('echoes', actionVerse());
		} else if (key === 'n') {
			event.preventDefault();
			handleVerseAction('note', actionVerse());
		} else if (key === 's') {
			event.preventDefault();
			handleVerseAction('status', actionVerse());
		} else if (key === 'p') {
			event.preventDefault();
			handleVerseAction('priority', actionVerse());
		} else if (event.key === ']') {
			event.preventDefault();
			if (workspace.drawer || workspace.sheetOpen) {
				release();
				if (study) setMode('read');
			} else {
				const v = shown ?? 1;
				choose(v);
				select(v);
			}
		} else if (key === 'f') {
			event.preventDefault();
			// Focus mode folds the sidebar and leaves Study; F again returns to the layout before, which
			// is saved with the preferences so it survives a reload (CC-003-09).
			const back = workspace.prefs.focus;
			const inFocus = !workspace.prefs.rail && !study && selected === null;
			if (inFocus && back) {
				workspace.prefs.focus = undefined;
				void workspace.setRail(back.rail);
				setMode(back.mode);
			} else {
				// With a verse chosen in Focus mode, F only lets the verse go. The layout saved on the
				// way in is kept, or the next F would have nothing but Focus itself to return to.
				const folded = !workspace.prefs.rail && !study;
				if (!(folded && back)) {
					workspace.prefs.focus = { rail: workspace.prefs.rail, mode: workspace.prefs.mode };
				}
				void workspace.setRail(false);
				setMode('read');
				release();
			}
		}
	}
</script>

<svelte:window {onkeydown} />

<main
	class="canvas"
	id="main"
	class:busy={navigating.to !== null}
	class:ready={workspace.ready}
	style:--reader-scale={workspace.ready ? sizeScale(workspace.prefs.size) : null}
	onscrollcapture={onscroll}
>
	<Reader
		bind:this={reader}
		{passage}
		bind:panes={() => panes, setPanes}
		bind:selected={() => selected, choose}
		bind:atOpening
		bind:points={workspace.prefs.points}
		bind:accents={workspace.prefs.accents}
		english={readerEnglish}
		tracking={chapterTracking}
		onselect={select}
		onaction={handleVerseAction}
		flow={!study}
		columns={study}
	>
		{#snippet tools()}
			<div class="size" role="group" aria-label="Text size">
				<button
					type="button"
					onclick={() => resize(-1)}
					disabled={workspace.prefs.size <= SIZE_MIN}
					title="Smaller text (-)"
				>
					<span aria-hidden="true">A−</span><span class="sr-only">Smaller text</span>
				</button>
				<button
					type="button"
					onclick={() => resize(1)}
					disabled={workspace.prefs.size >= SIZE_MAX}
					title="Larger text (+)"
				>
					<span aria-hidden="true">A+</span><span class="sr-only">Larger text</span>
				</button>
			</div>
			<button
				type="button"
				class="study"
				aria-pressed={study}
				onclick={() => setMode(study ? 'read' : 'study')}
				title={study
					? 'Back to reading: one column of running text'
					: 'Study: translations side by side, the original language, Compare and Echoes'}
			>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<rect
						x="1.75"
						y="2.75"
						width="12.5"
						height="10.5"
						rx="1.75"
						stroke="currentColor"
						stroke-width="1.25"
					/>
					<path d="M6 2.75v10.5M10 2.75v10.5" stroke="currentColor" stroke-width="1.25" />
				</svg>
				<span>Study</span>
			</button>
		{/snippet}
		{#snippet heading()}
			<div class="where">
				<a
					class="step"
					href={prev ? placeHref(prev) : undefined}
					aria-disabled={!prev}
					onclick={(e) => {
						if (!prev) e.preventDefault();
					}}
				>
					<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path
							d="M10 3.5 5.5 8l4.5 4.5"
							stroke="currentColor"
							stroke-width="1.4"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>
					<span class="sr-only">{prev ? `Previous: ${placeLabel(prev)}` : 'No earlier chapter'}</span>
				</a>
				<a
					class="step"
					href={next ? placeHref(next) : undefined}
					aria-disabled={!next}
					onclick={(e) => {
						if (!next) e.preventDefault();
					}}
				>
					<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path
							d="m6 3.5 4.5 4.5L6 12.5"
							stroke="currentColor"
							stroke-width="1.4"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>
					<span class="sr-only">{next ? `Next: ${placeLabel(next)}` : 'No later chapter'}</span>
				</a>
				<button
					type="button"
					class="title"
					class:resting={atOpening}
					onclick={() => workspace.palette?.open(book)}
					aria-label="{placeLabel({
						book,
						chapter
					})}. Choose another chapter"
				>
					<span>{placeLabel({ book, chapter })}</span>
					<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path
							d="m4.5 6.5 3.5 3.5 3.5-3.5"
							stroke="currentColor"
							stroke-width="1.25"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>
				</button>
			</div>
		{/snippet}

		{#snippet opening()}
			<h1>
				<button
					type="button"
					class="chapter"
					onclick={() => workspace.palette?.open(book)}
					aria-label="{placeLabel({
						book,
						chapter
					})}. Choose another chapter"
				>
					{book.name}{#if book.chapters > 1}{' '}<i>{chapter}</i>{/if}
				</button>
			</h1>
			<p class="facts">
				{book.testament === 'OT' ? 'Old Testament' : 'New Testament'}
				<span aria-hidden="true"></span>
				{#if book.chapters > 1}Chapter {chapter} of {book.chapters}<span aria-hidden="true"></span>{/if}
				{verses}
				{verses === 1 ? 'verse' : 'verses'}
			</p>
		{/snippet}

		{#snippet after()}
			<ChapterTurn
				{prev}
				{next}
				isRead={workspace.readChapters.has(chapter)}
				showSignInPrompt={showSignInForMark}
				ontoggleRead={toggleChapterRead}
				onreachedend={() => {
					endReached = place;
					toast = '';
				}}
			/>
		{/snippet}
	</Reader>
</main>

<p class="toast" class:shown={toast !== ''} role="status">{toast}</p>

<CompareDrawer
	bind:this={drawerRef}
	{book}
	{chapter}
	{passage}
	{panes}
	{base}
	{study}
	{narrow}
	{selected}
	{shown}
	tracking={shown !== null ? (chapterTracking[shown] ?? null) : null}
	ontrackingSaved={(item) => {
		if (item.bookAbbrev === book.abbrev && item.chapter === chapter)
			chapterTracking = { ...chapterTracking, [item.verseStart]: item };
	}}
	onopenTracking={(mode) =>
		shown !== null && trackingPopoverRef?.open(shown, mode, chapterTracking[shown] ?? null)}
	onclose={release}
/>

<TrackingPopover
	bind:this={trackingPopoverRef}
	{book}
	{chapter}
	onsaved={(item, field) => {
		if (item.bookAbbrev !== book.abbrev || item.chapter !== chapter) return;
		chapterTracking = { ...chapterTracking, [item.verseStart]: item };
		const label =
			field === 'status'
				? statusOption(item.status).label
				: item.priority === 'none'
					? 'No priority'
					: `${priorityOption(item.priority).label} priority`;
		toast = `${placeLabel({ book, chapter, verse: item.verseStart })} · ${label}`;
	}}
/>

<style>
	/* Someone who left in Study sees the page appear once their layout is applied, not the Read page
	   first (app.html marks such a visit before the first paint). */
	:global(html[data-reader='study']) .canvas:not(.ready) {
		opacity: 0;
	}
	/* A new chapter: the old page lifts away and the new one settles in. */
	.canvas {
		view-transition-name: reader-page;
	}
	:global(::view-transition-old(root)),
	:global(::view-transition-new(root)) {
		animation: none;
	}
	:global(::view-transition-old(reader-page)) {
		animation: page-out 0.14s var(--ease-out) both;
	}
	:global(::view-transition-new(reader-page)) {
		animation: page-in 0.32s var(--ease-out) both;
	}
	@keyframes page-out {
		to {
			opacity: 0;
		}
	}
	@keyframes page-in {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
	}
	.toast {
		position: fixed;
		left: 50%;
		bottom: calc(1.5rem + env(safe-area-inset-bottom));
		z-index: 20;
		margin: 0;
		max-width: calc(100vw - 2rem);
		padding: 0.5rem 0.875rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		background: var(--bg-raised);
		box-shadow:
			inset 0 1px 0 var(--edge-light),
			0 8px 24px rgba(0, 0, 0, 0.5);
		font-size: 0.8125rem;
		color: var(--text-body);
		text-align: center;
		opacity: 0;
		transform: translate(-50%, 0.375rem);
		pointer-events: none;
		transition:
			opacity 0.2s var(--ease-out),
			transform 0.2s var(--ease-out);
	}
	.toast.shown {
		opacity: 1;
		transform: translate(-50%, 0);
	}
	@media (prefers-reduced-motion: reduce) {
		.toast {
			transition: opacity 0.2s linear;
			transform: translate(-50%, 0);
		}
	}
	/* A chapter that takes a moment to arrive dims the one on screen instead of freezing it. */
	.canvas.busy {
		opacity: 0.55;
		transition-delay: 0.18s;
	}

	/* Read and Study: one quiet switch that brings the whole desk in or sends it away. */
	.size {
		display: inline-flex;
	}
	.size button {
		min-width: 1.875rem;
		min-height: 1.875rem;
		border-radius: 7px;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.size button:hover:not(:disabled) {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.size button:disabled {
		opacity: 0.4;
	}
	.study {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 1.875rem;
		padding: 0 0.625rem 0 0.5rem;
		border: 1px solid transparent;
		border-radius: 7px;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	.study svg {
		width: 1rem;
		height: 1rem;
	}
	.study:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.study:active {
		transform: translateY(1px);
	}
	.study[aria-pressed='true'] {
		border-color: var(--border-strong);
		background: var(--bg-raised);
		color: var(--text-primary);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
	}

	/* ---------- top bar: two steps, then the chapter's name ----------
	   The chapter is named in its opening; the bar takes the name over once that has scrolled away. */
	.where {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		min-width: 0;
	}
	.title {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-width: 0;
		min-height: 2rem;
		margin-left: 0.375rem;
		padding: 0 0.375rem 0 0.5rem;
		border-radius: 6px;
		font-family: var(--serif);
		font-size: 1.1875rem;
		font-weight: 500;
		letter-spacing: -0.01em;
		color: var(--text-primary);
		transition:
			background-color 0.15s var(--ease-out),
			opacity 0.22s var(--ease-out),
			transform 0.22s var(--ease-out),
			filter 0.22s var(--ease-out),
			visibility 0s;
	}
	.title span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	.title.resting {
		visibility: hidden;
		opacity: 0;
		transform: translateY(0.375rem);
		filter: blur(3px);
		transition-delay: 0s, 0s, 0s, 0s, 0.22s;
	}
	.title svg {
		flex: none;
		width: 1rem;
		height: 1rem;
		color: var(--text-secondary);
		transition:
			transform 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.title:hover {
		background: var(--bg-hover);
	}
	.title:hover svg {
		color: var(--accent-gold);
		transform: translateY(1px);
	}
	.title:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	/* Quiet until touched: the steps carry no edge at rest, so the bar reads as part of the page. */
	.step {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.875rem;
		height: 1.875rem;
		border: 1px solid transparent;
		border-radius: 7px;
		background: transparent;
		color: var(--text-secondary);
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out),
			box-shadow 0.12s var(--ease-out);
	}
	.step svg {
		width: 1rem;
		height: 1rem;
	}
	.step:hover {
		background: var(--bg-hover);
		border-color: var(--border-subtle);
		color: var(--text-primary);
	}
	.step:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.5);
	}
	.step[aria-disabled='true'] {
		opacity: 0.35;
		pointer-events: none;
	}

	/* ---------- chapter opening ---------- */
	h1 {
		margin: 0 0 0.625rem;
	}
	.chapter {
		display: inline-block;
		margin: -0.125rem -0.625rem;
		padding: 0.125rem 0.625rem;
		border-radius: 8px;
		font-family: var(--serif);
		font-size: clamp(2.25rem, 1.5rem + 3.2cqi, 3.5rem);
		font-weight: 400;
		line-height: 1.08;
		letter-spacing: -0.022em;
		color: var(--text-primary);
		text-align: start;
		text-wrap: balance;
		transition: background-color 0.15s var(--ease-out);
	}
	/* The chapter number is Scripture's own numbering, so it is set like a verse numeral. */
	.chapter i {
		color: var(--accent-gold);
		font-variant-numeric: lining-nums;
	}
	.chapter:hover {
		background: var(--bg-hover);
	}
	.chapter:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.625rem;
		margin: 0;
		font-size: 0.8125rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
	}
	.facts span {
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: var(--metadata);
	}
	/* A phone's bar has room for the name or its chevron, not both. */
	@container workspace (max-width: 30rem) {
		.title {
			margin-left: 0.125rem;
			padding-inline: 0.375rem;
		}
		.title svg {
			display: none;
		}
	}
	@media (pointer: coarse) {
		.step {
			width: 2.75rem;
			height: 2.75rem;
		}
		.size button {
			min-width: 2.75rem;
			min-height: 2.75rem;
		}
		.study {
			min-height: 2.75rem;
		}
		.title {
			min-height: 2.75rem;
		}
	}
</style>
