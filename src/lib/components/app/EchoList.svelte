<script lang="ts">
	import { bookByAbbrev, placeHref, placeLabel, type BibleBook } from '#lib/bible.js';
	import type { Echo, EchoResult, Relationship } from '#lib/server/bible.js';

	let { book, chapter, verse }: { book: BibleBook; chapter: number; verse: number } = $props();

	const KINDS: { id: Relationship; label: string; css: string }[] = [
		{ id: 'direct_quote', label: 'Quoted', css: 'quote' },
		{ id: 'fulfillment', label: 'Fulfilled', css: 'fulfillment' },
		{ id: 'allusion', label: 'Alluded to', css: 'allusion' },
		{ id: 'thematic_parallel', label: 'Parallel', css: 'parallel' }
	];
	const kindOf = (id: Relationship) => KINDS.find((k) => k.id === id)!;
	const FIRST = 6;

	let load = $state<{ key: string; status: 'loading' | 'ready' | 'error'; result?: EchoResult }>({
		key: '',
		status: 'loading'
	});
	let expanded = $state(false);
	/** When set, only this kind of echo is listed. */
	let only = $state<Relationship | null>(null);
	const key = $derived(`${book.abbrev}.${chapter}.${verse}`);

	// One request per chosen verse; a slower answer for a verse no longer chosen is dropped.
	$effect(() => {
		const current = key;
		const controller = new AbortController();
		expanded = false;
		only = null;
		const timer = setTimeout(() => {
			load = { key: current, status: 'loading', result: load.key === current ? load.result : undefined };
			fetch(`/api/echoes?b=${book.abbrev}&c=${chapter}&v=${verse}`, { signal: controller.signal })
				.then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
				.then((result: EchoResult) => {
					if (current === key) load = { key: current, status: 'ready', result };
				})
				.catch((e) => {
					if (e?.name !== 'AbortError' && current === key) load = { key: current, status: 'error' };
				});
		}, 120);
		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	});

	const rows = $derived(
		(load.result?.echoes ?? []).flatMap((echo) => {
			const target = bookByAbbrev(echo.book);
			return target ? [{ echo, place: { book: target, chapter: echo.chapter, verse: echo.verse } }] : [];
		})
	);
	// The kinds present for this verse, each with how many there are.
	const tally = $derived(
		KINDS.map((kind) => ({ ...kind, count: rows.filter((r) => r.echo.kind === kind.id).length })).filter(
			(k) => k.count
		)
	);
	const listed = $derived(only ? rows.filter((r) => r.echo.kind === only) : rows);
	const shown = $derived(expanded ? listed : listed.slice(0, FIRST));
	const groups = $derived(
		(['earlier', 'later'] as const).map((direction) => ({
			direction,
			items: shown.filter((r) => r.echo.direction === direction),
			count: listed.filter((r) => r.echo.direction === direction).length
		}))
	);

	function groupLabel(direction: Echo['direction']) {
		return direction === 'earlier' ? 'Draws on' : 'Heard again in';
	}
</script>

<section class="echoes" aria-labelledby="echoes-title" aria-busy={load.status === 'loading'}>
	<h3 id="echoes-title">Echoes <span>of {placeLabel({ book, chapter, verse })}</span></h3>

	{#if load.status === 'error'}
		<p class="quiet">Cross-references could not be loaded. Choose the verse again to retry.</p>
	{:else if load.status === 'loading' && !rows.length}
		<ul class="skeleton" aria-hidden="true">
			<li></li>
			<li></li>
			<li></li>
		</ul>
	{:else if !rows.length}
		<p class="quiet">No cross-references are recorded for this verse.</p>
	{:else}
		{#if tally.length > 1}
			<div class="kinds" role="group" aria-label="Show one kind of echo">
				{#each tally as kind (kind.id)}
					<button
						type="button"
						class="kind {kind.css}"
						aria-pressed={only === kind.id}
						onclick={() => {
							only = only === kind.id ? null : kind.id;
							expanded = false;
						}}
					>
						<i aria-hidden="true"></i>{kind.label}<span>{kind.count}</span>
					</button>
				{/each}
			</div>
		{/if}

		{#each groups as group (group.direction)}
			{#if group.items.length}
				<p class="group">{groupLabel(group.direction)}<span>{group.count}</span></p>
				<ul>
					{#each group.items as { echo, place } (`${echo.direction}${echo.book}${echo.chapter}.${echo.verse}`)}
						{@const kind = kindOf(echo.kind)}
						<li>
							<a href={placeHref(place)} class={kind.css}>
								<span class="top">
									<b>{placeLabel(place)}</b>
									<small><i aria-hidden="true"></i>{kind.label}</small>
								</span>
								{#if echo.text}<span class="text">{echo.text}</span>{/if}
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		{/each}

		{#if listed.length > FIRST}
			<button type="button" class="more" aria-expanded={expanded} onclick={() => (expanded = !expanded)}>
				{expanded ? 'Show fewer' : `Show all ${listed.length}`}
			</button>
		{/if}
		<a class="more map" href="/app/echoes?b={book.abbrev}&c={chapter}&v={verse}">Open the Echo map</a>
		{#if load.result && load.result.total > rows.length}
			<p class="quiet">The {rows.length} strongest of {load.result.total.toLocaleString('en-US')} links.</p>
		{/if}
	{/if}

	<p class="credit">
		Cross-references from OpenBible.info, <abbr title="Creative Commons Attribution">CC BY</abbr>. Verse text:
		BSB.
	</p>
</section>

<style>
	.echoes {
		--c-quote: var(--accent-gold);
		--c-allusion: var(--status-study);
		--c-parallel: var(--text-secondary);
		--c-fulfillment: var(--status-done);
		margin-top: 0.75rem;
		padding-top: 1.125rem;
		border-top: 1px solid var(--border-strong);
	}
	h3 {
		display: flex;
		align-items: baseline;
		gap: 0.375rem;
		margin: 0 0 0.25rem;
		font-family: var(--serif);
		font-size: 1.0625rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	h3 span {
		font-family: var(--sans);
		font-size: 0.75rem;
		font-weight: 400;
		color: var(--text-secondary);
	}
	/* One chip for each kind of echo this verse has; pressing one lists that kind alone. */
	.kinds {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
		margin: 0.625rem 0 0.25rem;
	}
	.kind {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
		transition:
			color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	.kind i {
		width: 6px;
		height: 6px;
		border-radius: 2px;
		box-shadow: inset 0 0 0 1px var(--c);
		transition: background-color 0.15s var(--ease-out);
	}
	.kind span {
		font-weight: 400;
		font-variant-numeric: tabular-nums;
	}
	.kind:hover {
		color: var(--text-primary);
		border-color: var(--border-active);
	}
	.kind:active {
		transform: translateY(1px);
	}
	.kind[aria-pressed='true'] {
		color: var(--text-primary);
		background: var(--bg-hover);
		border-color: var(--border-active);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	.kind[aria-pressed='true'] i {
		background: var(--c);
	}
	.group {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		margin: 0.875rem 0 0.25rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.group span {
		font-variant-numeric: tabular-nums;
	}
	ul {
		display: grid;
		gap: 2px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	a {
		display: grid;
		gap: 0.125rem;
		margin-inline: -0.5rem;
		padding: 0.5rem 0.5rem 0.5625rem;
		border-radius: 6px;
		color: inherit;
		text-decoration: none;
		transition:
			background-color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	a:hover {
		background: var(--bg-hover);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	a:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.top {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
	}
	b {
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	small {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		flex: none;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	small {
		transition: color 0.15s var(--ease-out);
	}
	a:hover small {
		color: var(--text-body);
	}
	a:hover b {
		color: var(--gold-pale);
	}
	b {
		transition: color 0.15s var(--ease-out);
	}
	small i {
		width: 6px;
		height: 6px;
		border-radius: 2px;
		background: var(--c);
	}
	.quote {
		--c: var(--c-quote);
	}
	.allusion {
		--c: var(--c-allusion);
	}
	.parallel {
		--c: var(--c-parallel);
	}
	.fulfillment {
		--c: var(--c-fulfillment);
	}
	.text {
		font-family: var(--serif);
		font-size: 0.9375rem;
		line-height: 1.5;
		color: var(--text-body);
		text-wrap: pretty;
		display: -webkit-box;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		-webkit-box-orient: vertical;
		overflow: hidden;
	}
	.more {
		min-height: 2rem;
		margin-top: 0.5rem;
		padding: 0 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-raised);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
		transition:
			background-color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out);
	}
	a.more {
		display: inline-flex;
		align-items: center;
		margin-inline-start: 0.375rem;
	}
	.more:hover {
		background: var(--bg-hover);
	}
	.more:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.quiet {
		margin: 0.5rem 0 0;
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--text-secondary);
	}
	.credit {
		margin: 1rem 0 0;
		font-size: 0.75rem;
		line-height: 1.45;
		color: var(--text-secondary);
	}
	abbr {
		text-decoration: none;
	}
	.skeleton li {
		height: 3.25rem;
		margin-top: 0.5rem;
		border-radius: 6px;
		background: linear-gradient(90deg, var(--bg-raised), var(--bg-hover), var(--bg-raised)) 0 0 / 200% 100%;
	}
	@media (prefers-reduced-motion: no-preference) {
		.skeleton li {
			animation: shimmer 1.4s linear infinite;
		}
	}
	@keyframes shimmer {
		to {
			background-position: -200% 0;
		}
	}
	@media (pointer: coarse) {
		.more,
		.kind {
			min-height: 2.75rem;
		}
	}
</style>
