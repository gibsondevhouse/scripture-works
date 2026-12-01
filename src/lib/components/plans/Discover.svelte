<script lang="ts">
	import { bookByAbbrev } from '#lib/bible.js';
	import {
		SHELVES,
		TEMPLATES,
		templateChapterCount,
		type PlanTemplate,
		type Shelf
	} from '#lib/plans/catalog.js';
	import { PLAN_ORDERS, type PlanOrder } from '#lib/plans/schedule.js';
	import { plansNav } from '#lib/stores/plans.svelte.js';
	import PlanCover from './PlanCover.svelte';

	let { shelf }: { shelf: Shelf | 'all' } = $props();

	type Span = 'any' | 'month' | 'quarter' | 'year' | 'longer';
	const SPANS: { id: Span; label: string; test: (days: number) => boolean }[] = [
		{ id: 'any', label: 'Any length', test: () => true },
		{ id: 'month', label: 'Up to a month', test: (d) => d <= 31 },
		{ id: 'quarter', label: '1 to 3 months', test: (d) => d > 31 && d <= 92 },
		{ id: 'year', label: '3 months to a year', test: (d) => d > 92 && d <= 366 },
		{ id: 'longer', label: 'Over a year', test: (d) => d > 366 }
	];

	let query = $state('');
	let span = $state<Span>('any');
	let order = $state<PlanOrder | 'any'>('any');

	const STATUS_LABEL = { active: 'Reading', paused: 'Paused', finished: 'Finished' } as const;

	// What a plan can be found by: its words, and the names of the books it reads.
	const haystacks = new Map(
		TEMPLATES.map((t) => [
			t.id,
			{
				words: `${t.title} ${t.blurb} ${t.description} ${t.cover}`.toLowerCase(),
				books: t.books.map((a) => bookByAbbrev(a)?.name.toLowerCase() ?? a)
			}
		])
	);

	const searching = $derived(query.trim() !== '' || span !== 'any' || order !== 'any');
	const results = $derived.by(() => {
		const q = query.trim().toLowerCase();
		const test = SPANS.find((s) => s.id === span)!.test;
		const ranked: { t: PlanTemplate; rank: number }[] = [];
		for (const t of TEMPLATES) {
			if (shelf !== 'all' && !t.shelves.includes(shelf)) continue;
			if (!test(t.days) || (order !== 'any' && t.order !== order)) continue;
			if (!q) {
				ranked.push({ t, rank: 0 });
				continue;
			}
			const h = haystacks.get(t.id)!;
			// Plans named for it come before plans that merely include the book.
			if (h.words.includes(q)) ranked.push({ t, rank: 0 });
			else if (q.length >= 2 && h.books.some((name) => name.startsWith(q) || name.includes(` ${q}`)))
				ranked.push({ t, rank: 1 + t.books.length / 100 });
		}
		return ranked.sort((a, b) => a.rank - b.rank).map((r) => r.t);
	});

	function clear() {
		query = '';
		span = 'any';
		order = 'any';
	}

	const shelves = $derived(
		(shelf === 'all' ? SHELVES : SHELVES.filter((s) => s.id === shelf)).map((s) => ({
			...s,
			plans: TEMPLATES.filter((t) => t.shelves.includes(s.id))
		}))
	);

	function choose(next: Shelf | 'all') {
		// A filter, not a new page: Back leaves the library instead of stepping through shelves.
		plansNav.open({ kind: 'discover', shelf: next }, { replace: true });
	}

	function length(t: PlanTemplate): string {
		return t.days === 365 ? '1 year' : `${t.days} days`;
	}
</script>

{#snippet card(t: PlanTemplate)}
	{@const status = plansNav.templateStatus(t.id)}
	<li>
		<button type="button" class="card" onclick={() => plansNav.open({ kind: 'template', id: t.id })}>
			<PlanCover
				text={t.cover}
				order={t.order}
				caption="{templateChapterCount(t).toLocaleString('en-US')} chapters"
			/>
			<strong>{t.title}</strong>
			<small>
				{length(t)}{#if status}
					· <span class="status" class:on={status === 'active'}>{STATUS_LABEL[status]}</span>
				{/if}
			</small>
		</button>
	</li>
{/snippet}

<div class="discover">
	<header>
		<h2>Reading plans</h2>
		<p>Start one as it is, or make your own from any books, in any order, at your own pace.</p>
	</header>

	<div class="find">
		<div class="chips" role="group" aria-label="Show plans">
			<button type="button" aria-pressed={shelf === 'all'} onclick={() => choose('all')}>All</button>
			{#each SHELVES as s (s.id)}
				<button type="button" aria-pressed={shelf === s.id} onclick={() => choose(s.id)}>{s.label}</button>
			{/each}
		</div>
		<div class="filters" role="search">
			<label class="search">
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<circle cx="7" cy="7" r="4.25" stroke="currentColor" stroke-width="1.25" /><path
						d="m10.25 10.25 3 3"
						stroke="currentColor"
						stroke-width="1.25"
						stroke-linecap="round"
					/>
				</svg>
				<input
					type="search"
					bind:value={query}
					placeholder="Search plans or books"
					aria-label="Search plans or books"
				/>
			</label>
			<select bind:value={span} aria-label="Length">
				{#each SPANS as s (s.id)}<option value={s.id}>{s.label}</option>{/each}
			</select>
			<select bind:value={order} aria-label="Order">
				<option value="any">Any order</option>
				{#each Object.entries(PLAN_ORDERS) as [key, o] (key)}<option value={key}>{o.label}</option>{/each}
			</select>
		</div>
	</div>

	<button type="button" class="make" onclick={() => plansNav.open({ kind: 'create' })}>
		<span class="plus" aria-hidden="true">
			<svg viewBox="0 0 16 16" fill="none">
				<path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
			</svg>
		</span>
		<span>
			<strong>Create a plan</strong>
			<small>Choose books, order, pace and reading days.</small>
		</span>
	</button>

	{#if searching}
		<section aria-labelledby="results-title">
			<h3 id="results-title" aria-live="polite">
				{results.length === 0
					? 'No plans match'
					: `${results.length} ${results.length === 1 ? 'plan' : 'plans'}`}
				<button type="button" class="plink clear" onclick={clear}>Clear</button>
			</h3>
			{#if results.length > 0}
				<ul class="grid">
					{#each results as t (t.id)}{@render card(t)}{/each}
				</ul>
			{:else}
				<p class="none">
					Nothing in the library fits that. You can make a plan from exactly the books you want.
					<button type="button" class="plink" onclick={() => plansNav.open({ kind: 'create' })}>
						Create a plan
					</button>
				</p>
			{/if}
		</section>
	{/if}

	{#each searching ? [] : shelves as s (s.id)}
		<section aria-labelledby="shelf-{s.id}">
			<h3 id="shelf-{s.id}">
				{#if shelf === 'all'}
					<button type="button" onclick={() => choose(s.id)}>
						{s.label}
						<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path
								d="m6 4 4 4-4 4"
								stroke="currentColor"
								stroke-width="1.5"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
					</button>
				{:else}
					{s.label}
				{/if}
			</h3>
			<ul class="grid">
				{#each s.plans as t (t.id)}{@render card(t)}{/each}
			</ul>
		</section>
	{/each}
</div>

<style>
	.discover {
		display: grid;
		gap: 1.5rem;
		padding: 1.5rem;
		max-width: 72rem;
	}
	header {
		display: grid;
		gap: 0.375rem;
	}
	h2 {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.75rem;
		font-weight: 400;
		color: var(--text-primary);
	}
	header p {
		margin: 0;
		font-size: 0.9375rem;
		color: var(--text-secondary);
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
	.chips button {
		min-height: 2rem;
		padding: 0 0.875rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		background: none;
		color: var(--text-body);
		font-size: 0.8125rem;
		cursor: pointer;
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out);
	}
	.chips button:hover {
		border-color: var(--gold-line);
	}
	.chips button[aria-pressed='true'] {
		border-color: var(--gold-line);
		background: var(--gold-dim);
		color: var(--text-primary);
	}
	.find {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1rem;
	}
	.filters {
		display: flex;
		flex: 1 1 22rem;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.375rem;
	}
	.search {
		position: relative;
		display: flex;
		flex: 1 1 12rem;
		align-items: center;
		max-width: 20rem;
	}
	.search svg {
		position: absolute;
		left: 0.625rem;
		width: 0.875rem;
		height: 0.875rem;
		color: var(--text-secondary);
		pointer-events: none;
	}
	.search input,
	select {
		min-height: 2rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
		color: var(--text-primary);
		font: inherit;
		font-size: 0.8125rem;
		color-scheme: dark;
	}
	.search input {
		width: 100%;
		padding: 0 0.625rem 0 1.875rem;
	}
	.search input::placeholder {
		color: var(--text-secondary);
	}
	select {
		flex: 0 1 auto;
		padding: 0 0.5rem;
		color: var(--text-body);
		cursor: pointer;
	}
	.search input:focus-visible,
	select:focus-visible {
		outline: none;
		border-color: var(--gold-line);
		box-shadow: 0 0 0 3px var(--gold-dim);
	}
	.clear {
		margin-inline-start: 0.75rem;
		font-weight: 400;
	}
	.none {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-secondary);
	}
	.status {
		color: var(--text-body);
	}
	.status.on {
		color: var(--gold-pale);
	}
	.make {
		display: flex;
		align-items: center;
		gap: 0.875rem;
		padding: 0.875rem 1rem;
		border: 1px dashed var(--border-strong);
		border-radius: 10px;
		background: none;
		color: var(--text-primary);
		text-align: left;
		cursor: pointer;
		transition: border-color 0.15s var(--ease-out);
	}
	.make:hover {
		border-color: var(--gold-line);
	}
	.plus {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 50%;
		background: var(--gold-dim);
		color: var(--gold-pale);
	}
	.plus svg {
		width: 1rem;
		height: 1rem;
	}
	.make strong {
		display: block;
		font-size: 0.9375rem;
		font-weight: 500;
	}
	.make small {
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	section {
		display: grid;
		gap: 0.75rem;
	}
	h3 {
		margin: 0;
		font-size: 0.9375rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	h3 button {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
	}
	h3 button:hover {
		color: var(--gold-pale);
	}
	h3 svg {
		width: 0.875rem;
		height: 0.875rem;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 12.5rem), 1fr));
		gap: 1.25rem 1rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.card {
		display: grid;
		gap: 0.375rem;
		width: 100%;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		text-align: left;
		cursor: pointer;
	}
	.card:hover :global(.cover) {
		border-color: var(--gold-line);
		transform: translateY(-2px);
	}
	.card strong {
		margin-top: 0.25rem;
		font-size: 0.9375rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.card small {
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	@media (prefers-reduced-motion: reduce) {
		.card:hover :global(.cover) {
			transform: none;
		}
	}
</style>
