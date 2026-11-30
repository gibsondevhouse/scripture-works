<script lang="ts">
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import { goto, onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import Mark from '#lib/components/Mark.svelte';
	import { bookBySlug, placeHref, type Place } from '#lib/bible.js';
	import { ECHOES_PATH, viewFromUrl, type WorkspaceView } from '#lib/plans/nav.js';
	import { savePrefs } from '#lib/prefs.js';
	import { plansNav } from '#lib/stores/plans.svelte.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import BookRail from './BookRail.svelte';
	import GoTo from './GoTo.svelte';

	// The frame every workspace page sits in: the sidebar (or the compact bar on a narrow screen),
	// Go to, and the shortcuts that work everywhere. The page inside is the reader, Plans or Echoes,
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
		let cancelled = false;
		fetch('/api/progress')
			.then((r) => (r.ok ? r.json() : null))
			.then((data: { counts?: Record<string, number> } | null) => {
				if (!cancelled && data?.counts) workspace.bookProgress = data.counts;
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	});

	// Which chapters of the book being read are marked read, for its chapter keys and the reader.
	const placeBook = $derived(place?.book.abbrev ?? null);
	$effect(() => {
		const abbrev = placeBook;
		workspace.readChapters = new Set();
		if (!abbrev || !page.data.user) return;
		let cancelled = false;
		fetch(`/api/progress?book=${encodeURIComponent(abbrev)}`)
			.then((r) => (r.ok ? r.json() : null))
			.then((data: { chapters?: number[] } | null) => {
				if (!cancelled && data?.chapters) workspace.readChapters = new Set(data.chapters);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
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
		void goto(placeHref(to), { reset: false });
	}

	// Shortcuts that work on every page; the reader adds its own (arrows, j/k, m, d).
	function onkeydown(event: KeyboardEvent) {
		if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
			event.preventDefault();
			palette?.open();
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
			workspace.prefs.rail = !workspace.prefs.rail;
		}
	}

	const readerHref = $derived(placeHref(place ?? workspace.readerPlace));
	const views = $derived<{ id: WorkspaceView; label: string; href: string }[]>([
		{ id: 'reader', label: 'Reader', href: readerHref },
		{ id: 'plan', label: 'Plans', href: plansNav.href },
		{ id: 'echoes', label: 'Echoes', href: ECHOES_PATH }
	]);
</script>

<svelte:window {onkeydown} />

<div class="frame" class:sheet-open={view === 'reader' && workspace.sheetOpen}>
	<div
		class="ws"
		class:ready={workspace.ready}
		class:bar-away={view === 'reader' && workspace.barAway}
		class:with-drawer={view === 'reader' && workspace.drawer}
		class:rail-collapsed={!workspace.prefs.rail}
	>
		{#if workspace.prefs.rail}
			<div class="rail">
				<BookRail
					{view}
					book={place?.book ?? null}
					chapter={place?.chapter ?? 1}
					{readerHref}
					readChapters={workspace.readChapters}
					bookProgress={workspace.bookProgress}
					ongoto={() => palette?.open()}
					oncollapse={() => (workspace.prefs.rail = false)}
				/>
			</div>
		{/if}

		<!-- Shown in place of the rail when there is no room for it. -->
		<div class="compact">
			<a class="home" href="/" data-sveltekit-reload>
				<Mark size={22} /><span class="sr-only">scripture.works home</span>
			</a>
			<nav class="switch" aria-label="View">
				{#each views as v (v.id)}
					<a href={v.href} aria-current={view === v.id ? 'page' : undefined}>{v.label}</a>
				{/each}
			</nav>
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

		{@render children()}
	</div>
</div>

<GoTo
	bind:this={palette}
	current={(place ?? workspace.readerPlace).book}
	chapter={(place ?? workspace.readerPlace).chapter}
	onnavigate={navigate}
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
	.ws.rail-collapsed {
		--rail-w: 0rem;
	}
	.rail {
		display: grid;
		grid-column: 1;
		grid-row: 1 / -1;
		min-width: 0;
		min-height: 0;
	}
	/* Every page's main column. */
	.ws > :global(.canvas) {
		grid-column: 2;
		min-width: 0;
		min-height: 0;
		overflow: hidden;
		transition: opacity 0.2s var(--ease-out);
	}
	.compact {
		display: none;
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
	.switch a {
		display: inline-flex;
		align-items: center;
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border-radius: 5px;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
		text-decoration: none;
		white-space: nowrap;
		transition: color 0.15s var(--ease-out);
	}
	.switch a:hover {
		color: var(--text-primary);
	}
	.switch a[aria-current='page'] {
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
		.ws > :global(.canvas) {
			grid-row: 2;
		}
		.rail {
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
	/* Narrowest: the side panel goes, and Compare and Echoes open under the chosen verse. */
	@container workspace (max-width: 44rem) {
		.ws.with-drawer {
			--drawer-w: 0rem;
		}
	}
	@media (pointer: coarse) {
		.switch a {
			min-height: 2.75rem;
		}
		.home,
		.icon {
			width: 2.75rem;
			height: 2.75rem;
		}
	}
</style>
