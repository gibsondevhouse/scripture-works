<script lang="ts">
	import { page } from '$app/state';
	import SignInPrompt from '#lib/components/account/SignInPrompt.svelte';
	import { templateById } from '#lib/plans/catalog.js';
	import { plansHref } from '#lib/plans/nav.js';
	import { formatPlanDate, localToday } from '#lib/plans/schedule.js';
	import type { PlanSummary } from '#lib/plans/types.js';
	import { plansNav } from '#lib/stores/plans.svelte.js';
	import PlanCover from './PlanCover.svelte';
	import ReadingList from './ReadingList.svelte';

	// Your plans: today's reading from every active plan, then the paused and finished ones.

	const today = localToday();
	const todayLong = new Intl.DateTimeFormat('en-US', {
		weekday: 'long',
		month: 'long',
		day: 'numeric',
		timeZone: 'UTC'
	}).format(new Date(`${today}T00:00:00Z`));

	const finished = $derived(
		plansNav.plans.filter((p) => p.totalCount > 0 && p.completedCount === p.totalCount)
	);
	const paused = $derived(
		plansNav.plans.filter((p) => p.status === 'paused' && p.completedCount < p.totalCount)
	);
	const active = $derived(plansNav.active);

	// One plain line under the date: how much of today's reading is left, across every plan.
	const due = $derived(active.reduce((n, p) => n + p.today.length, 0));
	const left = $derived(active.reduce((n, p) => n + p.today.filter((i) => !i.completed).length, 0));
	const summary = $derived.by(() => {
		if (active.length === 0) return '';
		if (due === 0) return 'No reading due today';
		if (left === 0) return `Today's reading is done`;
		return `${left.toLocaleString('en-US')} of ${due.toLocaleString('en-US')} ${due === 1 ? 'chapter' : 'chapters'} left today`;
	});

	const href = (plan: PlanSummary) => plansHref({ kind: 'plan', id: plan.id });

	function coverText(plan: PlanSummary): string {
		return templateById(plan.templateId)?.cover ?? plansNav.name(plan);
	}

	function pct(plan: PlanSummary): number {
		return plan.totalCount === 0 ? 0 : Math.round((plan.completedCount / plan.totalCount) * 100);
	}

	// The last change that failed, said next to the list it came from.
	let failure = $state('');
	// The paused plan whose resume choice is showing (only plans with chapters come due since).
	let choosing = $state<string | null>(null);
	let busy = $state(false);

	async function resume(plan: PlanSummary, catchUp: boolean) {
		busy = true;
		failure = (await plansNav.resume(plan.id, catchUp)) ?? '';
		busy = false;
		if (!failure) choosing = null;
	}
</script>

<div class="yours">
	{#if !page.data.user}
		<div class="empty">
			<h1>Your plans</h1>
			<p>Plans you start are kept with your account, with each day's reading waiting here.</p>
			<SignInPrompt message="Sign in to start a plan and keep your place." next="/app/plans" />
			<a class="pbtn ghost" href={plansHref({ kind: 'discover', shelf: 'all' })}>Browse plans</a>
		</div>
	{:else if !plansNav.loaded}
		<header class="head">
			<h1>Today</h1>
			<p>{todayLong}</p>
		</header>
		<div class="cards" aria-busy="true">
			<span class="sr-only" role="status">Loading your plans</span>
			{#each [5, 3] as rows, i (i)}
				<div class="card ghost" aria-hidden="true">
					<span class="ghost-head"><i class="ghost-cover"></i><i class="ghost-lines"><i></i><i></i></i></span>
					<i class="track"></i>
					{#each { length: rows } as _, r (r)}<i class="ghost-row"></i>{/each}
				</div>
			{/each}
		</div>
	{:else if plansNav.failed && plansNav.plans.length === 0}
		<div class="empty">
			<h1>Your plans</h1>
			<p>Your plans couldn't be loaded. Check your connection, then try again.</p>
			<button type="button" class="pbtn ghost" onclick={() => plansNav.refresh()}>Try again</button>
		</div>
	{:else if plansNav.plans.length === 0}
		<div class="empty">
			<h1>Start your first plan</h1>
			<p>Choose one from the library, or make your own from any books, in any order, at your own pace.</p>
			<div class="row">
				<a class="pbtn primary" href={plansHref({ kind: 'discover', shelf: 'all' })}>Browse plans</a>
				<a class="pbtn ghost" href={plansHref({ kind: 'create' })}>Create a plan</a>
			</div>
		</div>
	{:else}
		<header class="head">
			<h1>Today</h1>
			<p>
				<span>{todayLong}</span>{#if summary}<span class="sep" aria-hidden="true"></span><span>
						{summary}
					</span>{/if}
			</p>
		</header>
		{#if failure}
			<p class="failure" role="alert">{failure}</p>
		{/if}

		{#if active.length === 0}
			<div class="none">
				{#if paused.length > 0}
					<p>Nothing to read today. Resume a paused plan below, or start a new one.</p>
				{:else}
					<p>Nothing to read today. Every plan you started is finished.</p>
				{/if}
				<a class="pbtn ghost small" href={plansHref({ kind: 'discover', shelf: 'all' })}>Browse plans</a>
			</div>
		{:else}
			<div class="cards">
				{#each active as plan (plan.id)}
					{@const items = plan.today}
					{@const remaining = items.filter((i) => !i.completed).length}
					<article class="card" aria-label={plansNav.name(plan)}>
						<a class="card-head" href={href(plan)}>
							<PlanCover text={coverText(plan)} order={plan.order} size="sm" />
							<span class="title">
								<strong>{plansNav.name(plan)}</strong>
								<small>
									Day {Math.max(1, Math.min(plan.daysElapsed, plan.totalDays))} of {plan.totalDays} ·
									{pct(plan)}% read
								</small>
							</span>
						</a>
						<progress
							max={plan.totalCount}
							value={plan.completedCount}
							aria-label="{pct(plan)}% of {plansNav.name(plan)} read"
						></progress>

						{#if items.length > 0}
							<ReadingList {items} {today} more={plan.todayMore} />
						{:else if plan.nextDate}
							<p class="quiet">No reading today. Next on {formatPlanDate(plan.nextDate, false)}.</p>
						{/if}

						<footer>
							{#if plan.overdueCount > 0}
								<span class="behind">
									{plan.overdueCount.toLocaleString('en-US')}
									{plan.overdueCount === 1 ? 'chapter' : 'chapters'} behind
								</span>
							{:else if items.length > 0 && remaining === 0}
								<span class="calm">Done for today</span>
							{:else}
								<span class="calm">On schedule</span>
							{/if}
							<a class="plink" href={href(plan)}>Open plan</a>
						</footer>
					</article>
				{/each}
			</div>
		{/if}

		{#if paused.length > 0}
			<section class="list" aria-labelledby="paused-plans">
				<h2 id="paused-plans">Paused</h2>
				<ul>
					{#each paused as plan (plan.id)}
						<li>
							<a class="name" href={href(plan)}>{plansNav.name(plan)}</a>
							<span class="meta">{pct(plan)}% read</span>
							{#if choosing === plan.id}
								<span class="choice">
									<span class="meta">
										{plan.overdueCount.toLocaleString('en-US')}
										{plan.overdueCount === 1 ? 'chapter' : 'chapters'} came due while paused.
									</span>
									<button
										type="button"
										class="pbtn primary small"
										disabled={busy}
										onclick={() => resume(plan, true)}
									>
										Resume from today
									</button>
									<button
										type="button"
										class="pbtn ghost small"
										disabled={busy}
										onclick={() => resume(plan, false)}
									>
										As it was
									</button>
								</span>
							{:else}
								<button
									type="button"
									class="pbtn ghost small"
									disabled={busy}
									onclick={() => (plan.overdueCount > 0 ? (choosing = plan.id) : resume(plan, false))}
								>
									Resume
								</button>
							{/if}
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		{#if finished.length > 0}
			<section class="list" aria-labelledby="finished-plans">
				<h2 id="finished-plans">Finished</h2>
				<ul>
					{#each finished as plan (plan.id)}
						<li>
							<a class="name" href={href(plan)}>{plansNav.name(plan)}</a>
							<span class="meta">{plan.totalCount.toLocaleString('en-US')} chapters</span>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}
</div>

<style>
	.yours {
		display: grid;
		gap: 1.5rem;
		padding: 1.75rem 1.5rem 3rem;
		max-width: 64rem;
	}
	.head {
		display: grid;
		gap: 0.375rem;
	}
	h1 {
		margin: 0;
		font-family: var(--serif);
		font-size: 2rem;
		font-weight: 400;
		line-height: 1.1;
		letter-spacing: -0.015em;
		color: var(--text-primary);
	}
	.head p {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.25rem 0.625rem;
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}
	.sep {
		width: 3px;
		height: 3px;
		border-radius: 50%;
		background: var(--metadata);
	}
	/* Too narrow for one line: date above the summary, with no dot left hanging at a line's end. */
	@container workspace (max-width: 30rem) {
		.head p {
			flex-direction: column;
			align-items: flex-start;
		}
		.sep {
			display: none;
		}
	}
	.quiet {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-secondary);
	}

	/* ---------- today's cards ---------- */
	.cards {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(100%, 19rem), 1fr));
		gap: 1rem;
	}
	.card {
		display: flex;
		flex-direction: column;
		gap: 0.875rem;
		padding: 1rem 1rem 0.875rem;
		border: 1px solid var(--border-subtle);
		border-radius: 10px;
		background: var(--bg-raised);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	.card-head {
		display: grid;
		grid-template-columns: 5.5rem minmax(0, 1fr);
		gap: 0.875rem;
		align-items: center;
		margin: -0.375rem;
		padding: 0.375rem;
		border-radius: 8px;
		color: inherit;
		text-decoration: none;
	}
	.card-head :global(.cover) {
		transition: border-color 0.15s var(--ease-out);
	}
	.card-head:hover :global(.cover) {
		border-color: var(--gold-line);
	}
	.title {
		display: grid;
		gap: 0.3125rem;
	}
	.title strong {
		font-family: var(--serif);
		font-size: 1.1875rem;
		font-weight: 400;
		line-height: 1.2;
		color: var(--text-primary);
		text-wrap: balance;
		transition: color 0.15s var(--ease-out);
	}
	.card-head:hover .title strong {
		color: var(--gold-pale);
	}
	.title small {
		font-size: 0.75rem;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}

	/* A sunken well, so the track reads even when only a sliver of it is lit. */
	progress,
	.track {
		display: block;
		width: 100%;
		height: 6px;
		appearance: none;
		border: 0;
		border-radius: 3px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
		overflow: hidden;
	}
	progress::-webkit-progress-bar {
		background: transparent;
	}
	progress::-webkit-progress-value {
		border-radius: 3px;
		background: var(--accent-gold);
		transition: width 0.5s var(--ease-out);
	}
	progress::-moz-progress-bar {
		border-radius: 3px;
		background: var(--accent-gold);
	}
	footer {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		margin-top: auto;
		padding-top: 0.75rem;
		border-top: 1px solid var(--border-subtle);
		font-size: 0.8125rem;
	}
	footer .plink {
		text-decoration: none;
	}
	.behind {
		color: var(--accent-gold);
		font-variant-numeric: tabular-nums;
	}
	.calm {
		color: var(--text-secondary);
	}

	/* ---------- while the plans arrive: the cards' shape, quiet ---------- */
	.ghost i {
		display: block;
	}
	.ghost-head {
		display: grid;
		grid-template-columns: 5.5rem minmax(0, 1fr);
		gap: 0.875rem;
		align-items: center;
	}
	.ghost-cover {
		aspect-ratio: 4 / 3;
		border-radius: 8px;
		background: var(--bg-hover);
	}
	.ghost-lines {
		display: grid;
		gap: 0.5rem;
	}
	.ghost-lines i,
	.ghost-row {
		height: 0.625rem;
		border-radius: 3px;
		background: var(--bg-hover);
	}
	.ghost-lines i:first-child {
		width: 75%;
		height: 0.875rem;
	}
	.ghost-lines i:last-child {
		width: 45%;
	}
	.ghost-row {
		width: 40%;
		margin-block: 0.5rem;
	}
	.ghost {
		animation: settle 1.6s var(--ease-out) infinite alternate;
	}
	@keyframes settle {
		from {
			opacity: 0.55;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ghost {
			animation: none;
		}
	}

	/* ---------- first visit, signed out, nothing today ---------- */
	.empty {
		display: grid;
		justify-items: start;
		gap: 1rem;
		max-width: 34rem;
		padding: 1rem 0;
	}
	.empty p,
	.none p {
		margin: 0;
		font-size: 0.9375rem;
		line-height: 1.55;
		color: var(--text-body);
	}
	.none {
		display: grid;
		justify-items: start;
		gap: 0.875rem;
		max-width: 34rem;
		padding: 1rem 1.125rem;
		border: 1px solid var(--border-subtle);
		border-radius: 10px;
	}
	.row {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	/* ---------- paused and finished ---------- */
	.list {
		margin-top: 0.75rem;
	}
	.list h2 {
		margin: 0 0 0.625rem;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.list ul {
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--border-subtle);
	}
	.list li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1rem;
		min-height: 3rem;
		padding: 0.375rem 0;
		border-bottom: 1px solid var(--border-subtle);
	}
	.name {
		font-family: var(--serif);
		font-size: 1.0625rem;
		color: var(--text-primary);
		text-decoration: none;
		transition: color 0.15s var(--ease-out);
	}
	.name:hover {
		color: var(--gold-pale);
	}
	.meta {
		margin-inline-start: auto;
		font-size: 0.8125rem;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}
	.choice {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem;
		flex: 1 1 100%;
	}
	.choice .meta {
		margin-inline-start: 0;
		margin-inline-end: auto;
	}
	.failure {
		margin: 0;
		padding: 0.625rem 1rem;
		border: 1px solid color-mix(in srgb, var(--status-revisit) 45%, transparent);
		border-radius: 8px;
		font-size: 0.875rem;
		color: var(--text-primary);
	}
	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}
	@media (pointer: coarse) {
		.name {
			display: inline-flex;
			align-items: center;
			min-height: 2.75rem;
		}
		footer .plink {
			display: inline-flex;
			align-items: center;
			min-height: 2.75rem;
		}
	}
</style>
