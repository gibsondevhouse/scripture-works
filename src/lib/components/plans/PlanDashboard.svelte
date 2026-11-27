<script lang="ts">
	import { page } from '$app/state';
	import { bible, bookByAbbrev } from '#lib/bible.js';
	import SignInPrompt from '#lib/components/account/SignInPrompt.svelte';
	import StudyQueue from '#lib/components/study/StudyQueue.svelte';
	import { NT_CHAPTERS, OT_CHAPTERS, books, divisions } from '#lib/data/canon.js';
	import {
		bookProgress,
		finishDay,
		formatDay,
		overdue,
		progress,
		queue,
		rebalance,
		samplePlan,
		toggle
	} from '#lib/plan.js';

	interface LivePlan {
		id: string;
		planType: 'canonical' | 'chronological' | 'balanced';
		startDate: string;
		targetEndDate: string;
		dailyChapterTarget: number;
		completedCount: number;
		totalCount: number;
		overdueCount: number;
		otCompleted: number;
		ntCompleted: number;
		bookCounts: Record<string, number>;
		todayItems: Array<{
			bookAbbrev: string;
			chapter: number;
			scheduledDate: string;
			completed: boolean;
		}>;
	}

	const PLAN_LABELS: Record<LivePlan['planType'], string> = {
		canonical: 'Canonical plan',
		chronological: 'Chronological plan',
		balanced: 'Balanced OT + NT plan'
	};

	let tab = $state<'plan' | 'study'>('plan');
	let livePlan = $state<LivePlan | null>(null);
	let loadingLive = $state(false);
	let startingPlan = $state(false);

	let plan = $state(samplePlan());
	let justRebalanced = $state(false);

	async function loadActivePlan() {
		if (!page.data.user) {
			livePlan = null;
			return;
		}
		loadingLive = true;
		try {
			const res = await fetch('/api/plans/active');
			if (res.ok) {
				const data = (await res.json()) as { plan: LivePlan | null };
				livePlan = data.plan;
			}
		} finally {
			loadingLive = false;
		}
	}

	$effect(() => {
		void page.data.user?.id;
		void loadActivePlan();
	});

	async function startNewPlan(planType: LivePlan['planType']) {
		startingPlan = true;
		justRebalanced = false;
		try {
			const res = await fetch('/api/plans', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ planType })
			});
			if (res.ok) {
				await loadActivePlan();
			}
		} finally {
			startingPlan = false;
		}
	}

	async function toggleLiveChapter(bookAbbrev: string, chapter: number, currentCompleted: boolean) {
		const res = await fetch('/api/progress', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ book: bookAbbrev, chapter, read: !currentCompleted })
		});
		if (res.ok) {
			justRebalanced = false;
			await loadActivePlan();
		}
	}

	async function rebalanceLive() {
		const res = await fetch('/api/plans/rebalance', { method: 'POST' });
		if (res.ok) {
			justRebalanced = true;
			await loadActivePlan();
		}
	}

	const stats = $derived(progress(plan));
	const late = $derived(overdue(plan).length);
	const items = $derived(queue(plan));
	const finish = $derived(formatDay(finishDay(plan, late > 0 ? 'actual' : 'schedule')));
	const groups = $derived(
		divisions.map((name) => ({ name, books: books.filter((b) => b.division === name) }))
	);

	function done(chapters: number[]): boolean {
		return chapters.every((index) => plan.read.has(index));
	}

	function mark(chapters: number[]) {
		plan = toggle(plan, chapters, !done(chapters));
		justRebalanced = false;
	}

	function shift() {
		plan = rebalance(plan);
		justRebalanced = true;
	}

	// Roughly four minutes a chapter; the full product measures real word counts.
	function minutes(count: number): string {
		return `about ${count * 4} min`;
	}

	function pct(part: number, whole: number): number {
		return whole === 0 ? 0 : Math.round((part / whole) * 100);
	}
</script>

<section class="plan" aria-label="Reading plan">
	{#if page.data.user}
		<div class="subtabs" role="tablist" aria-label="Plan and study views">
			<button type="button" role="tab" aria-selected={tab === 'plan'} onclick={() => (tab = 'plan')}>
				Reading plan
			</button>
			<button type="button" role="tab" aria-selected={tab === 'study'} onclick={() => (tab = 'study')}>
				Study queue &amp; notes
			</button>
		</div>
	{:else}
		<div class="preview-banner">
			<SignInPrompt message="Previewing sample plan. Sign in to save your own reading plan and progress." />
		</div>
	{/if}

	{#if page.data.user && tab === 'study'}
		<StudyQueue />
	{:else if page.data.user && loadingLive && !livePlan}
		<p class="loading">Loading your reading plan…</p>
	{:else if page.data.user && !livePlan}
		<div class="starter">
			<h2>Start a reading plan</h2>
			<p>Choose a schedule to read through Scripture at your own pace. You can rebalance anytime without losing history.</p>
			<div class="tracks-grid">
				<button type="button" class="track-card" disabled={startingPlan} onclick={() => startNewPlan('canonical')}>
					<strong>Canonical</strong>
					<span>Genesis to Revelation in order (1 year)</span>
				</button>
				<button type="button" class="track-card" disabled={startingPlan} onclick={() => startNewPlan('chronological')}>
					<strong>Chronological</strong>
					<span>Books ordered by historical era (1 year)</span>
				</button>
				<button type="button" class="track-card" disabled={startingPlan} onclick={() => startNewPlan('balanced')}>
					<strong>Balanced OT + NT</strong>
					<span>Old and New Testaments woven together (1 year)</span>
				</button>
			</div>
		</div>
	{:else if page.data.user && livePlan}
		{@const livePct = livePlan.totalCount > 0 ? (livePlan.completedCount / livePlan.totalCount) * 100 : 0}
		<header class="hero">
			<div class="figure">
				<p class="big">{livePct.toFixed(1)}<span>%</span></p>
				<p class="sub">
					<b>{PLAN_LABELS[livePlan.planType]}</b> · {livePlan.completedCount.toLocaleString('en-US')} of
					{livePlan.totalCount.toLocaleString('en-US')} chapters read
				</p>
			</div>
			<dl class="tracks">
				<div>
					<dt>Old Testament <b>{livePlan.otCompleted}/{OT_CHAPTERS}</b></dt>
					<dd><progress max={OT_CHAPTERS} value={livePlan.otCompleted}>{pct(livePlan.otCompleted, OT_CHAPTERS)}%</progress></dd>
				</div>
				<div>
					<dt>New Testament <b>{livePlan.ntCompleted}/{NT_CHAPTERS}</b></dt>
					<dd><progress max={NT_CHAPTERS} value={livePlan.ntCompleted}>{pct(livePlan.ntCompleted, NT_CHAPTERS)}%</progress></dd>
				</div>
				<p class="finish">Target finish <b>{livePlan.targetEndDate}</b> at {livePlan.dailyChapterTarget} chapters a day.</p>
			</dl>
		</header>

		<div class="notice" aria-live="polite">
			{#if livePlan.overdueCount > 0}
				<p>Behind by {livePlan.overdueCount} {livePlan.overdueCount === 1 ? 'chapter' : 'chapters'}.</p>
				<button type="button" class="action" onclick={rebalanceLive}>Rebalance plan</button>
			{:else if justRebalanced}
				<p class="calm">Plan rebalanced. Nothing is late, and your reading history is untouched.</p>
			{:else}
				<p class="calm">You are on schedule.</p>
			{/if}
		</div>

		<div class="body">
			<div class="today">
				<h3>Today</h3>
				<ul>
					{#each livePlan.todayItems as item (`${item.bookAbbrev}-${item.chapter}`)}
						{@const b = bookByAbbrev(item.bookAbbrev)}
						<li class:done={item.completed}>
							<button
								type="button"
								role="checkbox"
								aria-checked={item.completed}
								aria-label="Mark {b ? b.name : item.bookAbbrev} {item.chapter} as read"
								onclick={() => toggleLiveChapter(item.bookAbbrev, item.chapter, item.completed)}
							>
								<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
									<path
										d="m4.500 8.250 2.250 2.250 4.750-5"
										stroke="currentColor"
										stroke-width="1.75"
										stroke-linecap="round"
										stroke-linejoin="round"
									/>
								</svg>
							</button>
							<span class="what">{b ? b.name : item.bookAbbrev} {item.chapter}</span>
							<span class="meta">{item.scheduledDate}</span>
						</li>
					{/each}
				</ul>
			</div>

			<div class="matrix">
				<h3>All 66 books</h3>
				{#each groups as group (group.name)}
					<div class="division">
						<p>{group.name}</p>
						<ul>
							{#each group.books as book (book.name)}
								{@const abbrev = books.indexOf(book)}
								{@const bObj = abbrev >= 0 ? bible[abbrev] : undefined}
								{@const read = (bObj && livePlan.bookCounts[bObj.abbrev]) || 0}
								<li
									class:full={read === book.chapters}
									class:some={read > 0 && read < book.chapters}
									title="{book.name}: {read} of {book.chapters} chapters"
								>
									<span>{book.short}</span>
									<progress max={book.chapters} value={read}>{read} of {book.chapters}</progress>
								</li>
							{/each}
						</ul>
					</div>
				{/each}
			</div>
		</div>
	{:else}
		<header class="hero">
		<div class="figure">
			<p class="big">{stats.percent.toFixed(1)}<span>%</span></p>
			<p class="sub"><b>Sample plan</b> · {stats.total.toLocaleString('en-US')} of 1,189 chapters read</p>
		</div>
		<dl class="tracks">
			<div>
				<dt>Old Testament <b>{stats.ot}/{OT_CHAPTERS}</b></dt>
				<dd><progress max={OT_CHAPTERS} value={stats.ot}>{pct(stats.ot, OT_CHAPTERS)}%</progress></dd>
			</div>
			<div>
				<dt>New Testament <b>{stats.nt}/{NT_CHAPTERS}</b></dt>
				<dd><progress max={NT_CHAPTERS} value={stats.nt}>{pct(stats.nt, NT_CHAPTERS)}%</progress></dd>
			</div>
			<p class="finish">On course to finish <b>{finish}</b> at 4 chapters a day.</p>
		</dl>
	</header>

	<div class="notice" aria-live="polite">
		{#if late > 0}
			<p>Behind by {late} {late === 1 ? 'chapter' : 'chapters'}.</p>
			<button type="button" class="action" onclick={shift}>Rebalance plan</button>
		{:else if justRebalanced}
			<p class="calm">Plan rebalanced. Nothing is late, and your reading history is untouched.</p>
		{:else}
			<p class="calm">You are on schedule.</p>
		{/if}
	</div>

	<div class="body">
		<div class="today">
			<h3>Today</h3>
			<ul>
				{#each items as item (item.id)}
					<li class:done={done(item.chapters)}>
						<button
							type="button"
							role="checkbox"
							aria-checked={done(item.chapters)}
							aria-label="Mark {item.label} as read"
							onclick={() => mark(item.chapters)}
						>
							<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
								<path
									d="m4.500 8.250 2.250 2.250 4.750-5"
									stroke="currentColor"
									stroke-width="1.75"
									stroke-linecap="round"
									stroke-linejoin="round"
								/>
							</svg>
						</button>
						<span class="what">{item.label}</span>
						<span class="meta">
							{item.chapters.length}
							{item.chapters.length === 1 ? 'chapter' : 'chapters'} · {minutes(
								item.chapters.length
							)}{#if item.overdue}<i> · carried over</i>{/if}
						</span>
					</li>
				{/each}
			</ul>
		</div>

		<div class="matrix">
			<h3>All 66 books</h3>
			{#each groups as group (group.name)}
				<div class="division">
					<p>{group.name}</p>
					<ul>
						{#each group.books as book (book.name)}
							{@const read = bookProgress(plan, book)}
							<li
								class:full={read === book.chapters}
								class:some={read > 0 && read < book.chapters}
								title="{book.name}: {read} of {book.chapters} chapters"
							>
								<span>{book.short}</span>
								<progress max={book.chapters} value={read}>{read} of {book.chapters}</progress>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	</div>
	{/if}
</section>

<style>
	.subtabs {
		display: flex;
		gap: 0.25rem;
		padding: 0.75rem 1.5rem 0;
		border-bottom: 1px solid var(--border-subtle);
	}
	.subtabs button {
		padding: 0.5rem 0.875rem;
		border: 0;
		border-bottom: 2px solid transparent;
		background: none;
		color: var(--text-secondary);
		font-family: var(--sans);
		font-size: 0.8125rem;
		cursor: pointer;
	}
	.subtabs button[aria-selected='true'] {
		color: var(--text-primary);
		border-bottom-color: var(--accent-gold);
	}
	.preview-banner,
	.loading {
		padding: 0.75rem 1.5rem 0;
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-secondary);
	}
	.starter {
		padding: 2rem 1.5rem;
		display: grid;
		gap: 1rem;
		max-width: 48rem;
	}
	.starter h2 {
		margin: 0;
		font-family: var(--serif);
		font-weight: 400;
		font-size: 1.5rem;
		color: var(--text-primary);
	}
	.starter p {
		margin: 0;
		font-size: 0.9375rem;
		color: var(--text-secondary);
	}
	.tracks-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(12rem, 1fr));
		gap: 0.75rem;
	}
	.track-card {
		display: grid;
		gap: 0.375rem;
		padding: 1rem;
		border: 1px solid var(--border-strong);
		border-radius: 8px;
		background: var(--bg-surface);
		color: var(--text-primary);
		text-align: left;
		cursor: pointer;
	}
	.track-card:hover {
		border-color: var(--gold-line);
	}
	.track-card strong {
		font-size: 0.9375rem;
		color: var(--gold-pale);
	}
	.track-card span {
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.plan {
		display: flex;
		flex-direction: column;
		min-width: 0;
		height: 100%;
		overflow: auto;
		container: plan / inline-size;
	}
	h3 {
		margin: 0 0 0.625rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.hero {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
		gap: 1.5rem 2.5rem;
		align-items: end;
		padding: 1.5rem 1.5rem 1.25rem;
	}
	.big {
		margin: 0;
		font-family: var(--serif);
		font-size: clamp(2.75rem, 6cqi, 4rem);
		font-weight: 400;
		line-height: 1;
		letter-spacing: -0.02em;
		color: var(--text-primary);
		font-variant-numeric: lining-nums tabular-nums;
	}
	.big span {
		font-size: 0.5em;
		color: var(--accent-gold);
		margin-inline-start: 0.1em;
	}
	.sub {
		margin: 0.5rem 0 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}
	.sub b {
		font-weight: 500;
		color: var(--accent-gold);
	}
	.tracks {
		display: grid;
		gap: 0.625rem;
		margin: 0;
	}
	dt {
		display: flex;
		justify-content: space-between;
		font-size: 0.8125rem;
		color: var(--text-body);
	}
	dt b {
		font-weight: 500;
		color: var(--text-primary);
		font-variant-numeric: tabular-nums;
	}
	dd {
		margin: 0.25rem 0 0;
	}
	progress {
		display: block;
		width: 100%;
		height: 6px;
		appearance: none;
		border: 0;
		border-radius: 3px;
		background: var(--bg-hover);
		overflow: hidden;
	}
	progress::-webkit-progress-bar {
		background: var(--bg-hover);
		border-radius: 3px;
	}
	progress::-webkit-progress-value {
		background: var(--accent-gold);
		border-radius: 3px;
		transition: width 0.5s var(--ease-out);
	}
	progress::-moz-progress-bar {
		background: var(--accent-gold);
		border-radius: 3px;
	}
	.finish {
		margin: 0.25rem 0 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.finish b {
		font-weight: 500;
		color: var(--text-primary);
	}

	.notice {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		min-height: 3.25rem;
		padding: 0.5rem 1.5rem;
		border-top: 1px solid var(--border-subtle);
		border-bottom: 1px solid var(--border-subtle);
		background: var(--gold-dim);
	}
	.notice p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-primary);
	}
	.notice:has(.calm) {
		background: none;
	}
	.notice .calm {
		color: var(--text-body);
	}
	.action {
		min-height: 2rem;
		padding: 0 0.875rem;
		border-radius: 6px;
		background: var(--accent-gold);
		color: var(--bg-canvas);
		font-size: 0.8125rem;
		font-weight: 600;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.35),
			0 1px 2px rgba(0, 0, 0, 0.6);
		transition:
			background-color 0.15s var(--ease-out),
			transform 0.15s var(--ease-out);
	}
	.action:hover {
		background: var(--gold-pale);
	}
	.action:active {
		transform: translateY(1px);
	}

	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr);
		gap: 1.75rem 2rem;
		padding: 1.5rem;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.today li {
		display: grid;
		grid-template-columns: 1.5rem minmax(0, 1fr);
		column-gap: 0.625rem;
		align-items: center;
		padding: 0.5rem 0;
		border-top: 1px solid var(--border-subtle);
	}
	.today li:first-child {
		border-top: 0;
		padding-top: 0;
	}
	.today button {
		grid-row: span 2;
		display: grid;
		place-items: center;
		width: 1.375rem;
		height: 1.375rem;
		border: 1.5px solid var(--control);
		border-radius: 50%;
		color: transparent;
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out);
	}
	.today button:hover {
		border-color: var(--status-done);
	}
	.today button[aria-checked='true'] {
		background: var(--status-done);
		border-color: var(--status-done);
		color: var(--bg-canvas);
	}
	.today svg {
		width: 0.875rem;
		height: 0.875rem;
	}
	.what {
		font-family: var(--serif);
		font-size: 1.0625rem;
		line-height: 1.3;
		color: var(--text-primary);
	}
	.meta {
		grid-column: 2;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.meta i {
		font-style: normal;
		color: var(--accent-gold);
	}
	.done .what {
		color: var(--text-secondary);
		text-decoration: line-through;
		text-decoration-color: var(--metadata);
	}

	.division {
		display: grid;
		grid-template-columns: 6.5rem minmax(0, 1fr);
		gap: 0.5rem;
		align-items: start;
		padding: 0.3125rem 0;
	}
	.division p {
		margin: 0;
		font-size: 0.75rem;
		line-height: 1.75rem;
		color: var(--text-secondary);
	}
	.division ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(3.25rem, 1fr));
		gap: 0.25rem;
	}
	.division li {
		padding: 0.25rem 0.375rem 0.3125rem;
		border-radius: 5px;
		background: color-mix(in srgb, var(--text-primary) 5%, transparent);
		font-size: 0.75rem;
		color: var(--text-secondary);
		white-space: nowrap;
		overflow: hidden;
	}
	.division li.some,
	.division li.full {
		color: var(--text-primary);
	}
	.division li.full {
		background: var(--gold-dim);
	}
	.division progress {
		height: 3px;
		margin-top: 0.25rem;
	}

	@container plan (max-width: 46rem) {
		.hero,
		.body {
			grid-template-columns: minmax(0, 1fr);
		}
		.division {
			grid-template-columns: minmax(0, 1fr);
			gap: 0;
		}
	}
	@media (pointer: coarse) {
		.today li {
			grid-template-columns: 2.75rem minmax(0, 1fr);
		}
		.today button {
			width: 2.75rem;
			height: 2.75rem;
		}
		.action {
			min-height: 2.75rem;
		}
	}
</style>
