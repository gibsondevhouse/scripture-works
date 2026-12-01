<script lang="ts">
	import { noteDrafts } from '#lib/study/drafts.svelte.js';
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import { goto, onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import Mark from '#lib/components/Mark.svelte';
	import AccountMenu from '#lib/components/account/AccountMenu.svelte';
	import GeminiStatus from '#lib/components/gemini/GeminiStatus.svelte';
	import SettingsModal from '#lib/components/settings/SettingsModal.svelte';
	import { gemini } from '#lib/stores/gemini.svelte.js';
	import { bookBySlug, placeHref, type Place } from '#lib/bible.js';
	import { ECHOES_PATH, VIEW_LABELS, viewFromUrl, type WorkspaceView } from '#lib/plans/nav.js';
	import { clampSize, savePrefs } from '#lib/prefs.js';
	import { plansNav } from '#lib/stores/plans.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import BookRail from './BookRail.svelte';
	import GoTo, { type Command } from './GoTo.svelte';
	import GoToField from './GoToField.svelte';
	import ShowRail from './ShowRail.svelte';

	// The frame every workspace page sits in: the sidebar, or the top bar whenever the sidebar is not
	// shown (folded, or no room for it), Go to, and the shortcuts that work everywhere. The page inside is the reader, Plans or Echoes,
	// each at its own address; this stays put while they change, so the sidebar never reloads.
	// Pages render their own <main class="canvas"> (and the reader its Compare panel) straight into
	// the grid below, as its second and third tracks.

	let { children }: { children: Snippet } = $props();

	const view = $derived<WorkspaceView>(viewFromUrl(page.url));

	// The chapter in the address, when the reader is open. Known on the server too, so the sidebar
	// is drawn right on the first paint; elsewhere it shows the chapter last read in this browser.
	const current = $derived.by(() => {
		const slug = page.data.slug as string | undefined;
		const chapter = page.data.chapter as number | undefined;
		const book = slug ? bookBySlug(slug) : undefined;
		return book && chapter ? { book, chapter } : null;
	});
	$effect(() => {
		if (current) workspace.place = current;
	});
	const place = $derived(current ?? workspace.place);

	// The last Plans screen, so the Plans link returns to it from the reader.
	$effect(() => {
		if (view === 'plan') plansNav.last = plansNav.section;
	});

	onMount(() => {
		workspace.init();
	});

	// Slides and collapses run only once the saved layout is on screen, so a reader who left the
	// sidebar open finds it open instead of watching it slide in on every load (CC-002-02). Turning
	// transitions on in the same frame as the layout would animate it: two frames apart, it cannot.
	let animate = $state(false);
	$effect(() => {
		if (!workspace.ready) return;
		let second = 0;
		const first = requestAnimationFrame(() => {
			second = requestAnimationFrame(() => (animate = true));
		});
		return () => {
			cancelAnimationFrame(first);
			cancelAnimationFrame(second);
		};
	});

	// Remember the layout and the place in this browser (PS-1).
	$effect(() => {
		if (!workspace.ready) return;
		const at = workspace.place;
		const verse = workspace.verse;
		savePrefs({
			...$state.snapshot(workspace.prefs),
			last: at
				? { slug: at.book.slug, chapter: at.chapter, ...(verse !== null && verse > 1 ? { verse } : {}) }
				: workspace.prefs.last
		});
	});

	// How much of each book is read, for the sidebar's rings.
	$effect(() => {
		if (!page.data.user) {
			workspace.bookProgress = {};
			return;
		}
		// Signing out (or in as someone else) cancels an answer still on its way.
		const controller = new AbortController();
		fetch('/api/progress', { signal: controller.signal })
			.then((r) => (r.ok ? r.json() : null))
			.then((data: { counts?: Record<string, number> } | null) => {
				if (!controller.signal.aborted && data?.counts) workspace.bookProgress = data.counts;
			})
			// The rings are a nicety: without them the sidebar still works, so a failure stays quiet.
			.catch(() => {});
		return () => controller.abort();
	});

	// Which chapters of the book being read are marked read, for its chapter keys and the reader.
	const placeBook = $derived(place?.book.abbrev ?? null);
	$effect(() => {
		const abbrev = placeBook;
		workspace.readChapters = new Set();
		if (!abbrev || !page.data.user) return;
		const controller = new AbortController();
		fetch(`/api/progress?book=${encodeURIComponent(abbrev)}`, { signal: controller.signal })
			.then((r) => (r.ok ? r.json() : null))
			.then((data: { chapters?: number[] } | null) => {
				if (!controller.signal.aborted && data?.chapters) workspace.readChapters = new Set(data.chapters);
			})
			// Unknown marks show as unread; marking a chapter still works, and the reader says so if it fails.
			.catch(() => {});
		return () => controller.abort();
	});

	// A new chapter fades in over the old one instead of cutting (the text column only). Moving to
	// Plans or Echoes and back is a change of page, not of chapter, and simply cuts.
	const isChapter = (id: string | null | undefined) => Boolean(id?.endsWith('[chapter]'));
	onNavigate((navigation) => {
		if (!document.startViewTransition) return;
		if (!isChapter(navigation.from?.route.id) || !isChapter(navigation.to?.route.id)) return;
		if (navigation.from?.url.pathname === navigation.to?.url.pathname) return;
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		return new Promise((resolve) => {
			document.startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
		});
	});

	let palette = $state<ReturnType<typeof GoTo>>();
	$effect(() => {
		workspace.palette = palette ?? null;
		return () => {
			workspace.palette = null;
		};
	});

	function navigate(to: Place) {
		// A second turn before the first has finished cancels the first; that is not an error.
		goto(placeHref(to), { reset: false }).catch(() => {});
	}

	// Shortcuts that work on every page; the reader adds its own (arrows, j/k, C/M, D, E, S, P, N, F, ]).
	function onkeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			palette?.open();
			return;
		}
		// ⌘, opens Settings, as it does in most apps.
		if ((event.metaKey || event.ctrlKey) && event.key === ',') {
			event.preventDefault();
			gemini.settingsOpen = true;
			return;
		}
		if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return;
		const target = event.target as HTMLElement;
		if (target.closest('input, textarea, select, [contenteditable], dialog')) return;
		if (event.key === '/') {
			event.preventDefault();
			palette?.open();
		} else if (event.key === '[') {
			event.preventDefault();
			void workspace.setRail(!workspace.prefs.rail);
		}
	}

	// What the Go to palette can do besides going somewhere (Subphase 2.2).
	const commands = $derived<Command[]>([
		{ id: 'reader', label: 'Open the Reader', words: 'read bible', run: () => void goto(readerHref) },
		{ id: 'plans', label: 'Open Plans', words: 'reading plan', run: () => void goto(plansNav.href) },
		{
			id: 'queue',
			label: 'Open the Study queue',
			words: 'notes tracking',
			run: () => void goto('/app/plans/study')
		},
		{
			id: 'echoes',
			label: 'Open Scripture Echoes',
			words: 'map timeline tree cross-references',
			run: () => void goto(ECHOES_PATH)
		},
		{
			id: 'mode',
			label: workspace.prefs.mode === 'study' ? 'Switch to Read mode' : 'Switch to Study mode',
			words: 'columns compare translations side by side',
			run: () => {
				workspace.prefs.mode = workspace.prefs.mode === 'study' ? 'read' : 'study';
				if (view !== 'reader') void goto(readerHref);
			}
		},
		{
			id: 'rail',
			label: workspace.prefs.rail ? 'Hide the sidebar' : 'Show the sidebar',
			words: 'books rail toggle',
			hint: '[',
			run: () => void workspace.setRail(!workspace.prefs.rail)
		},
		{
			id: 'larger',
			label: 'Larger text',
			words: 'bigger font size a+',
			run: () => (workspace.prefs.size = clampSize(workspace.prefs.size + 1))
		},
		{
			id: 'smaller',
			label: 'Smaller text',
			words: 'font size a-',
			run: () => (workspace.prefs.size = clampSize(workspace.prefs.size - 1))
		},
		{
			id: 'settings',
			label: 'Open Settings',
			words: 'gemini api key preferences',
			hint: '⌘,',
			run: () => (gemini.settingsOpen = true)
		}
	]);

	const readerHref = $derived(placeHref(place ?? workspace.readerPlace));
	const views = $derived<{ id: WorkspaceView; href: string }[]>([
		{ id: 'reader', href: readerHref },
		{ id: 'plan', href: plansNav.href },
		{ id: 'echoes', href: ECHOES_PATH }
	]);
</script>

<!-- A note written but not saved lives only in this page; closing or reloading it asks first
     (CC-003-10). Moving within the app keeps it. -->
<svelte:window
	{onkeydown}
	onbeforeunload={(event) => {
		if (noteDrafts.pending) event.preventDefault();
	}}
/>

<a class="skip" href="#main">Skip to content</a>

<div class="frame" class:sheet-open={view === 'reader' && workspace.sheetOpen}>
	<div
		class="ws"
		class:ready={workspace.ready}
		class:animate
		class:bar-away={view === 'reader' && workspace.barAway}
		class:with-drawer={view === 'reader' && workspace.drawer}
		class:rail-collapsed={!workspace.prefs.rail}
	>
		<!-- Kept in place while folded, at no width and out of reach, so it slides in and out whole. -->
		<div class="rail" inert={!workspace.prefs.rail}>
			<BookRail
				{view}
				book={place?.book ?? null}
				chapter={place?.chapter ?? 1}
				{readerHref}
				readChapters={workspace.readChapters}
				bookProgress={workspace.bookProgress}
				ongoto={() => palette?.open()}
				oncollapse={() => workspace.setRail(false)}
			/>
		</div>

		<!-- Shown whenever the sidebar is not: folded, or no room for it (CC-002-01). -->
		<header class="topbar">
			<div class="start">
				<ShowRail />
				<a class="home" href="/" data-sveltekit-reload>
					<Mark size={20} />
					<span class="word" aria-hidden="true">scripture<b>.works</b></span>
					<span class="sr-only">scripture.works home</span>
				</a>
			</div>
			<nav class="switch" aria-label="Workspace">
				{#each views as v (v.id)}
					<a href={v.href} aria-current={view === v.id ? 'page' : undefined}>{VIEW_LABELS[v.id]}</a>
				{/each}
			</nav>
			<div class="end">
				<div class="goto wide-only"><GoToField onopen={() => palette?.open()} /></div>
				<div class="narrow-only"><GoToField compact onopen={() => palette?.open()} /></div>
				<GeminiStatus compact />
				<AccountMenu variant="key" user={page.data.user ?? null} next={page.url.pathname} />
			</div>
		</header>

		{@render children()}
	</div>
</div>

<SettingsModal />

<GoTo
	bind:this={palette}
	current={(place ?? workspace.readerPlace).book}
	chapter={(place ?? workspace.readerPlace).chapter}
	onnavigate={navigate}
	{commands}
/>

<style>
	.frame {
		height: 100dvh;
		min-height: 30rem;
		container: workspace / inline-size;
	}
	.frame.sheet-open {
		--sheet-space: 60dvh;
	}
	.skip {
		position: fixed;
		left: 0.75rem;
		top: -4rem;
		z-index: 40;
		padding: 0.5rem 0.875rem;
		border-radius: 7px;
		background: var(--accent-gold);
		color: var(--bg-canvas);
		font-size: 0.8125rem;
		font-weight: 600;
		text-decoration: none;
	}
	.skip:focus {
		top: 0.75rem;
	}

	/* Three columns always: sidebar, page, Compare. A closed sidebar or drawer is a column of no width,
	   so opening one is a slide rather than a jump. Two rows: the top bar, which has no height while
	   the sidebar stands in for it, and the page. */
	.ws {
		--rail-w: 13.5rem;
		--drawer-w: 0rem;
		display: grid;
		grid-template-columns: var(--rail-w) minmax(0, 1fr) var(--drawer-w);
		grid-template-rows: auto minmax(0, 1fr);
		height: 100%;
		background: var(--bg-canvas);
	}
	.ws.animate {
		transition: grid-template-columns 0.38s var(--ease-out);
	}
	.ws.with-drawer {
		--drawer-w: 21rem;
	}
	.ws.rail-collapsed {
		--rail-w: 0rem;
	}
	/* The sidebar keeps its full width inside a column that opens around it, so it slides in whole. */
	.rail {
		position: relative;
		z-index: 2;
		display: grid;
		grid-template-columns: 13.5rem;
		grid-column: 1;
		grid-row: 1 / -1;
		min-width: 0;
		min-height: 0;
		overflow: hidden;
	}
	.ws.rail-collapsed .rail {
		visibility: hidden;
	}
	.ws.animate.rail-collapsed .rail {
		transition: visibility 0s linear 0.38s;
	}
	/* Every page's main column, and the reader's Compare drawer beside it. */
	.ws > :global(.canvas) {
		grid-column: 2;
		grid-row: 2;
		min-width: 0;
		min-height: 0;
		overflow: hidden;
		transition: opacity 0.2s var(--ease-out);
	}

	/* ---------- the top bar ---------- */
	.topbar {
		grid-column: 1 / -1;
		grid-row: 1;
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
		align-items: center;
		gap: 0.75rem;
		/* A cap for the collapse to run from, a little above the bar's real height. */
		--bar-h: 3.5rem;
		max-height: var(--bar-h);
		/* Its first key lines up with the chapter steps in the reader's bar beneath. */
		padding: 0.5rem 1rem;
		overflow: hidden;
		background: var(--bg-canvas);
		border-bottom: 1px solid var(--border-subtle);
	}
	.ws.animate .topbar {
		transition:
			max-height 0.3s var(--ease-out),
			padding 0.3s var(--ease-out),
			opacity 0.2s var(--ease-out),
			border-color 0.3s var(--ease-out),
			visibility 0s linear 0s;
	}
	/* The sidebar is open and has room: it carries all of this, so the bar stands down. */
	.ws:not(.rail-collapsed) .topbar {
		max-height: 0;
		padding-block: 0;
		opacity: 0;
		border-bottom-color: transparent;
		visibility: hidden;
	}
	.ws.animate:not(.rail-collapsed) .topbar {
		transition:
			max-height 0.3s var(--ease-out),
			padding 0.3s var(--ease-out),
			opacity 0.2s var(--ease-out),
			border-color 0.3s var(--ease-out),
			visibility 0s linear 0.3s;
	}
	/* Reading down the page, the bar steps aside; the reader's own chapter bar stays. Any keyboard
	   focus inside brings it back. */
	.ws.bar-away .topbar:not(:focus-within) {
		max-height: 0;
		padding-block: 0;
		opacity: 0;
		border-bottom-color: transparent;
	}
	.start,
	.end {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		min-width: 0;
	}
	.end {
		justify-content: flex-end;
	}
	.home {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-width: 0;
		min-height: 2.25rem;
		padding: 0 0.5rem;
		border-radius: 7px;
		font-size: 0.875rem;
		font-weight: 500;
		letter-spacing: -0.02em;
		color: var(--text-primary);
		text-decoration: none;
		white-space: nowrap;
		transition: background-color 0.15s var(--ease-out);
	}
	.home:hover {
		background: var(--bg-hover);
	}
	.word b {
		font-weight: inherit;
		color: var(--accent-gold);
	}
	.goto {
		width: 12.5rem;
	}
	.narrow-only {
		display: none;
	}

	/* The views: a sunken track holding a raised key for the one that is open. */
	.switch {
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.switch a {
		display: inline-flex;
		align-items: center;
		min-height: 1.75rem;
		padding: 0 0.75rem;
		border-radius: 5px;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
		text-decoration: none;
		white-space: nowrap;
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.switch a:hover {
		color: var(--text-primary);
	}
	.switch a:active {
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.switch a[aria-current='page'] {
		background: var(--bg-hover);
		color: var(--text-primary);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
	}

	/* Before this browser's layout is read, a sidebar left open is drawn open (app.html marks it), so
	   it neither jumps in at the first paint nor slides in after it. */
	@container workspace (width > 62rem) {
		:global(html[data-rail='open']) .ws:not(.ready) {
			--rail-w: 13.5rem;
		}
		:global(html[data-rail='open']) .ws:not(.ready) .rail {
			visibility: visible;
		}
		:global(html[data-rail='open']) .ws:not(.ready) .topbar {
			max-height: 0;
			padding-block: 0;
			opacity: 0;
			border-bottom-color: transparent;
			visibility: hidden;
		}
	}

	/* Narrower: no room for the sidebar, so the bar always leads. */
	@container workspace (max-width: 62rem) {
		.ws,
		.ws.rail-collapsed {
			--rail-w: 0rem;
		}
		.ws.with-drawer {
			--drawer-w: 19rem;
		}
		.rail {
			display: none;
		}
		.ws:not(.rail-collapsed) .topbar {
			max-height: var(--bar-h);
			padding-block: 0.5rem;
			opacity: 1;
			border-bottom-color: var(--border-subtle);
			visibility: visible;
		}
		.ws.bar-away .topbar:not(:focus-within) {
			max-height: 0;
			padding-block: 0;
			opacity: 0;
			border-bottom-color: transparent;
		}
		.topbar {
			display: flex;
			justify-content: space-between;
			gap: 0.5rem;
			padding-inline: 0.75rem;
			background: var(--bg-surface);
		}
		.word {
			display: none;
		}
		.home {
			padding: 0;
			width: 2.25rem;
			justify-content: center;
		}
		.wide-only {
			display: none;
		}
		.narrow-only {
			display: block;
		}
	}
	/* Narrowest: the side panel goes, and Compare and Echoes open under the chosen verse. */
	@container workspace (max-width: 44rem) {
		.ws.with-drawer {
			--drawer-w: 0rem;
		}
	}
	/* The smallest phones: the bar tightens so the account key still fits beside the views. */
	@container workspace (max-width: 23rem) {
		.topbar {
			gap: 0.25rem;
			padding-inline: 0.5rem;
		}
		.end {
			gap: 0.25rem;
		}
		.switch a {
			padding: 0 0.5rem;
		}
	}
	@media (pointer: coarse) {
		.switch a {
			min-height: 2.75rem;
		}
		.home {
			min-height: 2.75rem;
		}
		.topbar {
			--bar-h: 4.5rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ws.animate,
		.ws.animate .topbar,
		.ws.animate .rail {
			transition: none;
		}
	}
</style>
