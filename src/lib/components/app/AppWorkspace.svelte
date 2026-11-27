<script lang="ts">
	import { onMount } from 'svelte';
	import { afterNavigate, goto, onNavigate, replaceState } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import Mark from '#lib/components/Mark.svelte';
	import Reader from '#lib/components/reader/Reader.svelte';
	import PlanDashboard from '#lib/components/plans/PlanDashboard.svelte';
	import EchoesTimeline from '#lib/components/echoes/EchoesTimeline.svelte';
	import BookRail from './BookRail.svelte';
	import ChapterTurn from './ChapterTurn.svelte';
	import CompareDrawer from './CompareDrawer.svelte';
	import GoTo from './GoTo.svelte';
	import { neighbour, placeHref, placeLabel, readerEnglish, type BibleBook, type Place } from '#lib/bible.js';
	import { originalFor } from '#lib/data/texts.js';
	import type { Passage, TextId } from '#lib/data/passages.js';
	import type { VerseLayout } from '#lib/layout.js';
	import { defaultPrefs, loadPrefs, savePrefs, type ReaderMode, type ReaderPrefs } from '#lib/prefs.js';

	type View = 'reader' | 'plan' | 'echoes';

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

	let view = $state<View>('reader');
	let prefs = $state<ReaderPrefs>({ ...defaultPrefs });
	let ready = $state(false);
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
	const study = $derived(prefs.mode === 'study');
	// Phones get Compare as a sheet from below instead of a side panel (see the 44rem rule below).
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

	// A new chapter fades in over the old one instead of cutting (the text column only).
	onNavigate((navigation) => {
		if (!document.startViewTransition || navigation.from?.url.pathname === navigation.to?.url.pathname)
			return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});
	let atOpening = $state(true);
	let reader = $state<ReturnType<typeof Reader>>();
	let palette = $state<ReturnType<typeof GoTo>>();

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
	function setMode(mode: ReaderMode) {
		prefs.mode = mode;
		panes = panesFrom(prefs, original);
	}

	onMount(() => {
		prefs = loadPrefs();
		panes = panesFrom(prefs, original);
		ready = true;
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
		view = 'reader';
		const v = verse;
		if (v !== null && v > 1) requestAnimationFrame(() => reader?.reveal(v, 'center'));
		else reader?.toTop();
	});

	/** The reader changed its columns. They become the remembered layout: all of them in Study; in Read,
	 *  the one text being read moves to the front and the Study columns behind it are kept. */
	function setPanes(onScreen: TextId[]) {
		panes = onScreen;
		if (!ready) return;
		const english = onScreen.filter((id) => readerEnglish.includes(id));
		if (prefs.mode === 'study') {
			prefs.columns = english.length ? english : ['bsb'];
			prefs.original = onScreen.some(isOriginal);
		} else if (english[0] && english[0] !== prefs.columns[0]) {
			prefs.columns = [english[0], ...prefs.columns.filter((id) => id !== english[0])].slice(0, 3);
		}
	}

	// Remember the layout, marks and place in this browser (PS-1).
	$effect(() => {
		if (!ready) return;
		savePrefs({
			...$state.snapshot(prefs),
			last: { slug: book.slug, chapter, ...(selected !== null && selected > 1 ? { verse: selected } : {}) }
		});
	});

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
		selected = null;
		select(null);
	}

	function navigate(place: Place) {
		view = 'reader';
		goto(placeHref(place), { reset: false });
	}

	function move(step: 1 | -1) {
		const v = Math.min(verses, Math.max(1, (selected ?? 0) + step));
		if (v === selected) return;
		choose(v);
		select(v);
		reader?.reveal(v);
	}

	let readChapters = $state<Set<number>>(new Set());
	let bookProgress = $state<Record<string, number>>({});
	let showSignInForMark = $state(false);

	$effect(() => {
		const user = page.data.user;
		if (!user) {
			bookProgress = {};
			return;
		}
		let cancelled = false;
		fetch('/api/progress')
			.then((r) => (r.ok ? r.json() : null))
			.then((data: { counts?: Record<string, number> } | null) => {
				if (!cancelled && data?.counts) bookProgress = data.counts;
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	});

	$effect(() => {
		const abbrev = book.abbrev;
		const user = page.data.user;
		showSignInForMark = false;
		if (!user) {
			readChapters = new Set();
			return;
		}
		let cancelled = false;
		fetch(`/api/progress?book=${encodeURIComponent(abbrev)}`)
			.then((r) => (r.ok ? r.json() : null))
			.then((data: { chapters?: number[] } | null) => {
				if (!cancelled && data?.chapters) {
					readChapters = new Set(data.chapters);
				}
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	});

	async function toggleChapterRead() {
		if (!page.data.user) {
			showSignInForMark = true;
			return;
		}
		const nextRead = !readChapters.has(chapter);
		const updated = new Set(readChapters);
		if (nextRead) updated.add(chapter);
		else updated.delete(chapter);
		readChapters = updated;
		bookProgress = { ...bookProgress, [book.abbrev]: updated.size };

		const res = await fetch('/api/progress', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ book: book.abbrev, chapter, read: nextRead })
		}).catch(() => null);
		if (!res || !res.ok) {
			const reverted = new Set(readChapters);
			if (nextRead) reverted.delete(chapter);
			else reverted.add(chapter);
			readChapters = reverted;
			bookProgress = { ...bookProgress, [book.abbrev]: reverted.size };
		}
	}

	function onkeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			palette?.open();
			return;
		}
		if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
		const target = event.target as HTMLElement;
		if (target.closest('input, textarea, select, [contenteditable], dialog')) return;
		if (event.key === 'Escape' && selected !== null) {
			event.preventDefault();
			release();
		} else if (event.key === '/') {
			event.preventDefault();
			palette?.open();
		} else if (event.key === '[') {
			event.preventDefault();
			prefs.rail = !prefs.rail;
		} else if (view === 'reader' && event.key === 'ArrowLeft' && prev) {
			event.preventDefault();
			navigate(prev);
		} else if (view === 'reader' && event.key === 'ArrowRight' && next) {
			event.preventDefault();
			navigate(next);
		} else if (view === 'reader' && (event.key === 'j' || event.key === 'k')) {
			event.preventDefault();
			move(event.key === 'j' ? 1 : -1);
		} else if (view === 'reader' && event.key.toLowerCase() === 'm') {
			event.preventDefault();
			toggleChapterRead();
		} else if (view === 'reader' && event.key.toLowerCase() === 'd') {
			event.preventDefault();
			choose(selected ?? 1);
		}
	}

	const views: { id: View; label: string }[] = [
		{ id: 'reader', label: 'Reader' },
		{ id: 'plan', label: 'Plan' },
		{ id: 'echoes', label: 'Echoes' }
	];
</script>

<svelte:window {onkeydown} />

<div class="frame" class:sheet-open={narrow && view === 'reader' && selected !== null}>
	<div
		class="ws"
		class:ready
		class:bar-away={barAway}
		class:with-drawer={view === 'reader' && !narrow && (study || selected !== null)}
		class:rail-collapsed={!prefs.rail}
	>
		{#if prefs.rail}
			<div class="rail">
				<BookRail
					{view}
					{book}
					{chapter}
					{readChapters}
					{bookProgress}
					onview={(v) => (view = v)}
					ongoto={() => palette?.open()}
					oncollapse={() => (prefs.rail = false)}
				/>
			</div>
		{/if}

		<!-- Shown in place of the rail when there is no room for it. -->
		<div class="compact">
			<a class="home" href="/" data-sveltekit-reload>
				<Mark size={22} /><span class="sr-only">scripture.works home</span>
			</a>
			<div class="switch" role="group" aria-label="View">
				{#each views as v (v.id)}
					<button type="button" aria-pressed={view === v.id} onclick={() => (view = v.id)}>{v.label}</button>
				{/each}
			</div>
			<button type="button" class="icon" onclick={() => palette?.open()}>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<circle cx="7" cy="7" r="4.25" stroke="currentColor" stroke-width="1.25" /><path
						d="m10.25 10.25 3 3"
						stroke="currentColor"
						stroke-width="1.25"
						stroke-linecap="round"
					/>
				</svg>
				<span class="sr-only">Go to a passage or search</span>
			</button>
		</div>

		<main class="canvas" id="main" class:busy={navigating.to !== null} class:ready onscrollcapture={onscroll}>
			{#if view === 'reader'}
				<Reader
					bind:this={reader}
					{passage}
					bind:panes={() => panes, setPanes}
					bind:selected={() => selected, choose}
					bind:atOpening
					bind:points={prefs.points}
					bind:accents={prefs.accents}
					english={readerEnglish}
					onselect={select}
					flow={!study}
					columns={study}
				>
					{#snippet tools()}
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
							{#if !prefs.rail}
								<button
									type="button"
									class="step expand-rail"
									onclick={() => (prefs.rail = true)}
									aria-label="Show sidebar"
									title="Show sidebar ([)"
								>
									<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
										<rect
											x="2"
											y="2.5"
											width="12"
											height="11"
											rx="1.75"
											stroke="currentColor"
											stroke-width="1.25"
										/>
										<path d="M6 2.5v11" stroke="currentColor" stroke-width="1.25" />
									</svg>
								</button>
							{/if}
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
								onclick={() => palette?.open(book)}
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
								onclick={() => palette?.open(book)}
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
							isRead={readChapters.has(chapter)}
							showSignInPrompt={showSignInForMark}
							ontoggleRead={toggleChapterRead}
						/>
					{/snippet}
				</Reader>
			{:else if view === 'plan'}
				<PlanDashboard />
			{:else}
				<EchoesTimeline />
			{/if}
		</main>

		{#if view === 'reader' && !narrow}
			<CompareDrawer
				{book}
				{chapter}
				{passage}
				{panes}
				{base}
				{study}
				{narrow}
				{selected}
				{shown}
				onclose={release}
			/>
		{/if}
	</div>

	{#if view === 'reader' && narrow}
		<CompareDrawer
			{book}
			{chapter}
			{passage}
			{panes}
			{base}
			{study}
			{narrow}
			{selected}
			{shown}
			onclose={release}
		/>
	{/if}
</div>

<GoTo bind:this={palette} current={book} {chapter} onnavigate={navigate} />

<style>
	.frame {
		height: 100dvh;
		min-height: 30rem;
		container: workspace / inline-size;
	}
	/* Three tracks always: rail, page, Compare. A closed rail or drawer is a track of no width, so
	   opening one is a slide rather than a jump. */
	.ws {
		--rail-w: 13.5rem;
		--drawer-w: 0rem;
		display: grid;
		grid-template-columns: var(--rail-w) minmax(0, 1fr) var(--drawer-w);
		grid-template-rows: minmax(0, 1fr);
		height: 100%;
		background: var(--bg-canvas);
		transition: grid-template-columns 0.38s var(--ease-out);
	}
	.ws.with-drawer {
		--drawer-w: 21rem;
	}
	/* Saved layouts apply without sliding into place on load. */
	.ws:not(.ready) {
		transition: none;
	}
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
	.ws.rail-collapsed {
		--rail-w: 0rem;
	}
	.rail,
	.canvas {
		min-width: 0;
		min-height: 0;
	}
	.rail {
		display: grid;
		grid-column: 1;
		grid-row: 1 / -1;
	}
	.canvas {
		grid-column: 2;
		overflow: hidden;
		transition: opacity 0.2s var(--ease-out);
	}
	.compact {
		display: none;
	}
	/* A chapter that takes a moment to arrive dims the one on screen instead of freezing it. */
	.canvas.busy {
		opacity: 0.55;
		transition-delay: 0.18s;
	}

	/* Read and Study: one quiet switch that brings the whole desk in or sends it away. */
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

	.frame.sheet-open {
		--sheet-space: 60dvh;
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
	.title:hover svg,
	.chapter:hover::after {
		color: var(--accent-gold);
	}
	.title:hover svg {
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

	/* ---------- compact bar ---------- */
	.switch {
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.switch button {
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border-radius: 5px;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
		white-space: nowrap;
		transition: color 0.15s var(--ease-out);
	}
	.switch button:hover {
		color: var(--text-primary);
	}
	.switch button[aria-pressed='true'] {
		background: var(--bg-hover);
		color: var(--text-primary);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
	}
	.home,
	.icon {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border-radius: 7px;
		color: var(--text-body);
	}
	.icon {
		border: 1px solid var(--border-strong);
		background: var(--bg-raised);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
		transition:
			transform 0.12s var(--ease-out),
			box-shadow 0.12s var(--ease-out);
	}
	.icon:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.5);
	}
	.icon svg {
		width: 1rem;
		height: 1rem;
	}

	/* Narrower containers: the rail folds into a compact bar. */
	@container workspace (max-width: 62rem) {
		.ws,
		.ws.rail-collapsed {
			--rail-w: 0rem;
			grid-template-rows: auto minmax(0, 1fr);
		}
		.ws.with-drawer {
			--drawer-w: 19rem;
		}
		.canvas {
			grid-row: 2;
		}
		.rail {
			display: none;
		}
		.expand-rail {
			display: none;
		}
		.compact {
			grid-column: 1 / -1;
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 0.5rem;
			max-height: 4rem;
			padding: 0.375rem 0.75rem;
			overflow: hidden;
			background: var(--bg-surface);
			border-bottom: 1px solid var(--border-subtle);
			transition:
				max-height 0.3s var(--ease-out),
				padding 0.3s var(--ease-out),
				opacity 0.2s var(--ease-out),
				border-color 0.3s var(--ease-out);
		}
		/* Reading down the page, the brand and view bar steps aside; the chapter bar stays. */
		.bar-away .compact:not(:focus-within) {
			max-height: 0;
			padding-block: 0;
			opacity: 0;
			border-bottom-color: transparent;
		}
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
	/* Narrowest: the side panel goes, and Compare and Echoes open under the chosen verse. */
	@container workspace (max-width: 44rem) {
		.ws.with-drawer {
			--drawer-w: 0rem;
		}
	}
	@media (pointer: coarse) {
		.switch button {
			min-height: 2.75rem;
		}
		.step,
		.home,
		.icon {
			width: 2.75rem;
			height: 2.75rem;
		}
		.study {
			min-height: 2.75rem;
		}
		.title {
			min-height: 2.75rem;
		}
	}
</style>
