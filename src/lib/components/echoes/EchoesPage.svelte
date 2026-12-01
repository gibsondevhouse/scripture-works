<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { bookByAbbrev, parseReference, placeHref, type BibleBook } from '#lib/bible.js';
	import {
		ALL_SHOWN,
		KINDS,
		directLinks,
		kindOf,
		nodeLabel,
		type AxisOrder,
		type Shown
	} from '#lib/echoes/model.js';
	import type { Relationship } from '#lib/server/bible.js';
	import type { Lineage, LineageNode } from '#lib/server/echoes/lineage-service.js';
	import { workspace } from '#lib/stores/workspace.svelte.js';
	import GeminiPanel, { type Scope } from '#lib/components/gemini/GeminiPanel.svelte';
	import { texts } from '#lib/data/texts.js';
	import { TRACE_QUESTION } from '#lib/gemini/prompt.js';
	import EchoCompare from './EchoCompare.svelte';
	import EchoesFamilyTree from './EchoesFamilyTree.svelte';
	import EchoesGanttChart from './EchoesGanttChart.svelte';
	import EchoesHeaderBar, { type EchoView } from './EchoesHeaderBar.svelte';

	interface Root {
		book: BibleBook;
		chapter: number;
		verse: number;
	}

	// The chosen verse and the view live in the address, so a map can be linked to and reloaded.
	// With no verse named, Isaiah 40:3: the voice in the wilderness, taken up by all four Gospels.
	const root = $derived.by<Root>(() => {
		const params = page.url.searchParams;
		const book = bookByAbbrev(params.get('b') ?? '');
		const chapter = Number(params.get('c'));
		const verse = Number(params.get('v'));
		if (
			book &&
			Number.isInteger(chapter) &&
			chapter >= 1 &&
			chapter <= book.chapters &&
			Number.isInteger(verse) &&
			verse >= 1 &&
			verse <= 200
		) {
			return { book, chapter, verse };
		}
		return { book: bookByAbbrev('is')!, chapter: 40, verse: 3 };
	});
	const view = $derived<EchoView>(page.url.searchParams.get('view') === 'tree' ? 'tree' : 'timeline');
	const rootLabel = $derived(nodeLabel({ book: root.book.abbrev, chapter: root.chapter, verse: root.verse }));
	// The text the reader has open, once this browser's preferences are known.
	const textId = $derived(workspace.ready ? (workspace.prefs.columns[0] ?? 'bsb') : 'bsb');

	function address(next: Root, nextView: EchoView): string {
		const query = `b=${next.book.abbrev}&c=${next.chapter}&v=${next.verse}`;
		return `/app/echoes?${query}${nextView === 'tree' ? '&view=tree' : ''}`;
	}
	const go = (next: Root, nextView: EchoView, replace = false) =>
		goto(address(next, nextView), { reset: false, replace });

	let order = $state<AxisOrder>('canonical');
	let shown = $state<Shown>({ ...ALL_SHOWN });
	let selectedId = $state<string | null>(null);
	let said = $state('');

	type Load =
		| { key: string; status: 'loading'; lineage?: Lineage }
		| { key: string; status: 'ready'; lineage: Lineage }
		| { key: string; status: 'error'; code: number; lineage?: undefined };
	let load = $state.raw<Load>({ key: '', status: 'loading' });
	let attempt = $state(0);
	const key = $derived(`${root.book.abbrev}.${root.chapter}.${root.verse}.${textId}`);

	// One request per chosen verse and text; a slower answer for a verse since left is dropped.
	$effect(() => {
		const current = key;
		void attempt;
		const controller = new AbortController();
		const query = `b=${root.book.abbrev}&c=${root.chapter}&v=${root.verse}&depth=2&t=${textId}`;
		// The last answer stays on screen, dimmed, until the next one arrives.
		load = { key: current, status: 'loading', lineage: untrack(() => load.lineage) };
		fetch(`/api/echoes/lineage?${query}`, { signal: controller.signal })
			.then(async (res) => {
				if (!res.ok) {
					load = { key: current, status: 'error', code: res.status };
					return;
				}
				const lineage = (await res.json()) as Lineage;
				load = { key: current, status: 'ready', lineage };
				const first = directLinks(lineage).find((l) => l.direction === 'later') ?? directLinks(lineage)[0];
				selectedId = first?.node.id ?? null;
			})
			.catch((e: unknown) => {
				if ((e as { name?: string })?.name !== 'AbortError')
					load = { key: current, status: 'error', code: 0 };
			});
		return () => controller.abort();
	});

	const lineage = $derived(load.lineage);
	const links = $derived(lineage ? directLinks(lineage) : []);
	const origin = $derived(lineage?.nodes.find((n) => n.id === lineage.root) ?? null);
	const picked = $derived(lineage?.nodes.find((n) => n.id === selectedId && n.id !== lineage.root) ?? null);
	const pickedLink = $derived(links.find((l) => l.node.id === selectedId) ?? null);
	const counts = $derived(
		Object.fromEntries(KINDS.map((k) => [k.id, links.filter((l) => l.kind === k.id).length])) as Record<
			Relationship,
			number
		>
	);
	const listed = $derived(links.filter((l) => shown[l.kind]));

	function toggle(kind: Relationship) {
		shown = { ...shown, [kind]: !shown[kind] };
		// A passage whose kind was just hidden is no longer the one compared.
		if (pickedLink && !shown[pickedLink.kind]) selectedId = listed[0]?.node.id ?? null;
	}

	function reroot(node: LineageNode) {
		const book = bookByAbbrev(node.book);
		if (!book) return;
		said = `Now tracing ${nodeLabel(node)}.`;
		void go({ book, chapter: node.chapter, verse: node.verse }, view);
	}

	function typed(reference: string): boolean {
		const place = parseReference(reference);
		if (!place) return false;
		const next = { book: place.book, chapter: place.chapter, verse: place.verse ?? 1 };
		said = `Now tracing ${nodeLabel({ book: next.book.abbrev, chapter: next.chapter, verse: next.verse })}.`;
		void go(next, view);
		return true;
	}

	// "Trace lineage with Gemini" (Subphase 5.3): the origin and the picked passage, or every
	// direct connection, go to the reader's own Gemini key with a question about how the text
	// is taken up. Nothing is asked until the button is pressed.
	let trace = $state<{ question: string; token: number } | null>(null);
	let traceEl = $state<HTMLElement>();
	const quoted = (n: LineageNode) => ({
		ref: nodeLabel(n),
		texts: [{ code: texts[n.textId].code, text: n.text }]
	});
	const relation = (l: (typeof links)[number], o: LineageNode) =>
		l.direction === 'later'
			? `${nodeLabel(l.node)} — ${kindOf(l.kind).label.toLowerCase()} of ${nodeLabel(o)}`
			: `${nodeLabel(o)} draws on ${nodeLabel(l.node)} (${kindOf(l.kind).label.toLowerCase()})`;
	const traceScopes = $derived.by<Scope[]>(() => {
		const o = origin;
		if (!o) return [];
		const all: Scope = {
			id: 'all',
			label: `${nodeLabel(o)} and its ${listed.length} direct connections`,
			grounding: () => ({
				scope: `${nodeLabel(o)} and the passages joined to it`,
				verses: [quoted(o), ...listed.map((l) => quoted(l.node))],
				relations: listed.map((l) => relation(l, o))
			})
		};
		const p = picked;
		if (!p) return [all];
		const pair: Scope = {
			id: 'pair',
			label: `${nodeLabel(o)} → ${nodeLabel(p)}`,
			grounding: () => ({
				scope: `${nodeLabel(o)} and ${nodeLabel(p)}`,
				verses: [quoted(o), quoted(p)],
				relations: pickedLink ? [relation(pickedLink, o)] : []
			})
		};
		return [pair, all];
	});
	function startTrace() {
		trace = { question: TRACE_QUESTION, token: (trace?.token ?? 0) + 1 };
		void tick().then(() => traceEl?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
	}

	function read(node: LineageNode) {
		const book = bookByAbbrev(node.book);
		if (book) void goto(placeHref({ book, chapter: node.chapter, verse: node.verse }));
	}
</script>

<section class="echoes" aria-label="Scripture Echoes">
	<EchoesHeaderBar
		{view}
		{order}
		{shown}
		label={rootLabel}
		{counts}
		onview={(next) => void go(root, next)}
		onorder={(next) => (order = next)}
		ontoggle={toggle}
		onroot={typed}
	/>
	<p class="sr-only" role="status">{said}</p>

	{#if load.status === 'error'}
		<div class="notice" role="alert">
			{#if load.code === 400}
				<p>{rootLabel} is not a verse in this library.</p>
			{:else}
				<p>The connections for {rootLabel} could not be loaded.</p>
				<button type="button" onclick={() => (attempt += 1)}>Try again</button>
			{/if}
		</div>
	{:else if !lineage || !origin}
		<div class="skeleton" aria-busy="true" aria-label="Loading the connections for {rootLabel}"></div>
	{:else}
		<div class="views" class:stale={load.status === 'loading'} aria-busy={load.status === 'loading'}>
			{#if links.length === 0}
				<p class="notice quiet">No cross-references are recorded for {rootLabel}.</p>
			{:else if view === 'timeline'}
				<div class="wide">
					<EchoesGanttChart
						{origin}
						{links}
						{order}
						{shown}
						{selectedId}
						onselect={(id) => (selectedId = id)}
					/>
				</div>
				<ol class="list">
					<li class="origin">
						<i class="node" aria-hidden="true"></i><span>{rootLabel}</span><small>Origin</small>
					</li>
					{#each listed as link (link.node.id)}
						{@const kind = kindOf(link.kind)}
						<li>
							<button
								type="button"
								class={kind.css}
								aria-pressed={selectedId === link.node.id}
								onclick={() => (selectedId = link.node.id)}
							>
								<i class="node" aria-hidden="true"></i><span>{nodeLabel(link.node)}</span><small>
									{kind.label}{link.direction === 'earlier' ? ' · earlier' : ''}
								</small>
							</button>
						</li>
					{/each}
				</ol>
			{:else}
				<EchoesFamilyTree
					{lineage}
					{shown}
					{selectedId}
					onselect={(id) => (selectedId = id)}
					onreroot={reroot}
					onread={read}
				/>
			{/if}

			<div class="below">
				<EchoCompare {origin} {picked} link={pickedLink} onreroot={reroot}>
					{#snippet actions()}
						<button type="button" onclick={startTrace}>
							<span aria-hidden="true">✦</span> Trace lineage with Gemini
						</button>
					{/snippet}
				</EchoCompare>
			</div>
			{#if trace}
				<div class="trace" bind:this={traceEl}>
					<GeminiPanel scopes={traceScopes} ask={trace} />
				</div>
			{/if}
			<p class="note">
				{#if lineage.origins > 0}Draws on {lineage.origins} earlier {lineage.origins === 1
						? 'passage'
						: 'passages'}.{/if}
				{#if origin.childCount > 0}
					Taken up in {origin.childCount} later {origin.childCount === 1
						? 'passage'
						: 'passages'}{origin.childCount > links.filter((l) => l.direction === 'later').length
						? `; the ${links.filter((l) => l.direction === 'later').length} strongest are shown`
						: ''}.
				{/if}
				Cross-references from OpenBible.info, <abbr title="Creative Commons Attribution">CC BY</abbr>.
			</p>
		</div>
	{/if}
</section>

<style>
	.echoes {
		display: flex;
		flex-direction: column;
		min-width: 0;
		height: 100%;
		overflow: auto;
		padding: 0 1.5rem 1.25rem;
		container: echoes / inline-size;
	}
	/* The page scrolls as a whole: no part of it is squeezed to fit the height (CC-002-11). */
	.echoes > :global(*),
	.views > :global(*) {
		flex: none;
	}
	.echoes :global(.quote) {
		--c: var(--accent-gold);
	}
	.echoes :global(.allusion) {
		--c: var(--status-study);
	}
	.echoes :global(.parallel) {
		--c: var(--text-secondary);
	}
	.echoes :global(.fulfillment) {
		--c: var(--status-done);
	}
	.views {
		display: flex;
		flex-direction: column;
		min-width: 0;
		transition: opacity 0.15s var(--ease-out);
	}
	.views.stale {
		opacity: 0.55;
	}
	.below {
		margin-top: 1rem;
	}
	.trace {
		max-width: 46rem;
		margin-top: 1.25rem;
		padding-top: 1rem;
		border-top: 1px solid var(--border-subtle);
	}
	.skeleton {
		height: 18rem;
		border-top: 1px solid var(--border-subtle);
		border-bottom: 1px solid var(--border-subtle);
		background: linear-gradient(var(--bg-surface), transparent);
	}
	.notice {
		padding: 1.5rem 0;
		border-top: 1px solid var(--border-subtle);
		font-size: 0.875rem;
		color: var(--text-body);
	}
	.notice p {
		margin: 0;
	}
	.notice.quiet {
		margin: 0;
		color: var(--text-secondary);
	}
	.notice button {
		margin-top: 0.75rem;
		min-height: 1.75rem;
		padding: 0 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.notice button:hover {
		background: var(--bg-hover);
	}
	.note {
		margin: 0.75rem 0 0;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.list {
		display: none;
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--border-subtle);
		border-bottom: 1px solid var(--border-subtle);
	}
	.list li + li {
		border-top: 1px solid var(--border-subtle);
	}
	.list li.origin,
	.list button {
		display: grid;
		grid-template-columns: 1.5rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.625rem;
		width: 100%;
		min-height: 2.75rem;
		padding: 0 0.875rem;
		font-size: 0.875rem;
		color: var(--text-primary);
		text-align: start;
	}
	.list small {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.list i.node {
		width: 1.5rem;
		height: 0.625rem;
		border-radius: 3px;
		background: var(--c);
	}
	.list li.origin {
		--c: var(--accent-gold);
	}
	.list button[aria-pressed='true'] {
		background: var(--bg-hover);
	}
	@container echoes (max-width: 44rem) {
		.wide {
			display: none;
		}
		.list {
			display: block;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.views {
			transition: none;
		}
	}
</style>
