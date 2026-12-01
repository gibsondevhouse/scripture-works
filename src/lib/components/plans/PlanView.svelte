<script lang="ts">
	import { tick } from 'svelte';
	import { page } from '$app/state';
	import { bible, placeHref } from '#lib/bible.js';
	import { encryptField } from '#lib/crypto/envelope.js';
	import { templateById } from '#lib/plans/catalog.js';
	import {
		PLAN_ORDERS,
		describeReadDays,
		formatPlanDate,
		localToday,
		readingLabels
	} from '#lib/plans/schedule.js';
	import type { PlanDetail, PlanItem } from '#lib/plans/types.js';
	import { plansNav } from '#lib/stores/plans.svelte.js';
	import { vault } from '#lib/stores/vault.svelte.js';
	import FullSchedule from './FullSchedule.svelte';
	import PlanCover from './PlanCover.svelte';
	import ReadingList from './ReadingList.svelte';
	import ScheduleEditor from './ScheduleEditor.svelte';
	import VaultGate from './VaultGate.svelte';

	let { id }: { id: string } = $props();

	const today = localToday();
	let plan = $state<PlanDetail | null>(null);
	let missing = $state(false);
	// Why the plan could not be shown, if it could not: signed out, or the request failed (CC-001-12).
	let loadFailure = $state<'' | 'signin' | 'failed'>('');
	let justRebalanced = $state(false);
	let confirmDelete = $state(false);
	let renaming = $state(false);
	// The last change that failed, said plainly next to the controls; cleared by the next attempt.
	let failure = $state('');
	let draftTitle = $state('');
	let busy = $state(false);
	let editing = $state(false);
	let showSchedule = $state(false);
	let justRescheduled = $state(false);
	// Bumped whenever the plan's items change, so the full schedule reloads with them.
	let version = $state(0);

	// Each load is numbered so an answer for a plan the reader has already left is dropped.
	let loads = 0;
	async function load() {
		const n = ++loads;
		const res = await fetch(`/api/plans/${id}?today=${today}`).catch(() => null);
		if (n !== loads) return;
		if (res?.status === 404) {
			missing = true;
			return;
		}
		if (!res?.ok) {
			loadFailure = res?.status === 401 ? 'signin' : 'failed';
			return;
		}
		const body = (await res.json().catch(() => null)) as { plan: PlanDetail } | null;
		if (n !== loads) return;
		if (!body?.plan) {
			loadFailure = 'failed';
			return;
		}
		plan = body.plan;
		missing = false;
		loadFailure = '';
		version += 1;
	}

	function retryLoad() {
		loadFailure = '';
		void load();
	}

	$effect(() => {
		void id;
		plan = null;
		missing = false;
		loadFailure = '';
		justRebalanced = false;
		justRescheduled = false;
		confirmDelete = false;
		renaming = false;
		failure = '';
		editing = false;
		showSchedule = false;
		void load();
	});

	const template = $derived(plan ? templateById(plan.templateId) : undefined);
	const name = $derived(plan ? plansNav.name(plan) : '');
	const percent = $derived(plan && plan.totalCount > 0 ? (plan.completedCount / plan.totalCount) * 100 : 0);
	const finished = $derived(plan !== null && plan.totalCount > 0 && plan.completedCount === plan.totalCount);
	const upcomingDays = $derived.by(() => {
		const days: { date: string; items: PlanItem[] }[] = [];
		for (const item of plan?.upcoming ?? []) {
			const last = days.at(-1);
			if (last && last.date === item.scheduledDate) last.items.push(item);
			else days.push({ date: item.scheduledDate, items: [item] });
		}
		return days;
	});
	const planBooks = $derived(bible.filter((b) => plan?.bookCounts[b.abbrev]));

	async function rebalance() {
		busy = true;
		failure =
			(await plansNav.send(
				`/api/plans/${id}/rebalance?today=${today}`,
				{ method: 'POST' },
				"The plan couldn't be rebalanced. Nothing was changed."
			)) ?? '';
		busy = false;
		if (!failure) {
			justRebalanced = true;
			await Promise.all([load(), plansNav.refresh()]);
		}
	}

	async function pause() {
		busy = true;
		failure =
			(await plansNav.send(
				`/api/plans/${id}`,
				{ method: 'PATCH', body: JSON.stringify({ status: 'paused' }) },
				"The plan couldn't be paused. It is still running."
			)) ?? '';
		busy = false;
		if (!failure) await Promise.all([load(), plansNav.refresh()]);
	}

	async function resume(catchUp: boolean) {
		busy = true;
		failure = (await plansNav.resume(id, catchUp)) ?? '';
		busy = false;
		if (!failure) {
			justRebalanced = catchUp;
			await load();
		}
	}

	async function remove() {
		busy = true;
		failure =
			(await plansNav.send(
				`/api/plans/${id}`,
				{ method: 'DELETE' },
				"The plan couldn't be deleted. It is still here."
			)) ?? '';
		busy = false;
		if (!failure) {
			await plansNav.refresh();
			// Replaced, so Back does not return to a plan that is gone.
			await plansNav.open({ kind: 'yours' }, { replace: true });
		}
	}

	// The private name goes into the box once it can be read (the vault may open while renaming),
	// so saving without typing never wipes it.
	let seeded = false;
	$effect(() => {
		if (!renaming) {
			seeded = false;
			return;
		}
		const known = plansNav.titles[id];
		if (!seeded && vault.status === 'unlocked' && (known !== undefined || !plan?.titleEnc)) {
			draftTitle = known ?? '';
			seeded = true;
		}
	});

	let renameButton = $state<HTMLButtonElement | null>(null);
	let renameInput = $state<HTMLInputElement | null>(null);
	let scheduleButton = $state<HTMLButtonElement | null>(null);

	// Focus follows the rename box open, and returns to the button that opened it (CC-001-30).
	$effect(() => {
		if (renaming && renameInput) renameInput.focus();
	});

	async function closeRename() {
		renaming = false;
		await tick();
		renameButton?.focus();
	}

	async function closeEditor() {
		editing = false;
		await tick();
		scheduleButton?.focus();
	}

	async function saveTitle(e: SubmitEvent) {
		e.preventDefault();
		const user = page.data.user;
		if (busy || !user || !vault.key || !plan) return;
		busy = true;
		failure = '';
		const clean = draftTitle.trim().slice(0, 120);
		try {
			const titleEnc = clean
				? await encryptField(vault.key, clean, {
						userId: user.id,
						table: 'reading_plans',
						rowId: id,
						field: 'title_enc'
					})
				: null;
			failure =
				(await plansNav.send(
					`/api/plans/${id}`,
					{ method: 'PATCH', body: JSON.stringify({ titleEnc }) },
					"The name couldn't be saved. The plan keeps its old one."
				)) ?? '';
		} catch {
			failure = "The name couldn't be encrypted on this device. The plan keeps its old one.";
		} finally {
			busy = false;
		}
		if (!failure) {
			const titles = { ...plansNav.titles };
			if (clean) titles[id] = clean;
			else delete titles[id];
			plansNav.titles = titles;
			await closeRename();
			await plansNav.refresh();
		}
	}

	async function rescheduled() {
		void closeEditor();
		justRebalanced = false;
		justRescheduled = true;
		await Promise.all([load(), plansNav.refresh()]);
	}

	function pct(part: number, whole: number): number {
		return whole === 0 ? 0 : Math.round((part / whole) * 100);
	}
</script>

<div class="view">
	<button type="button" class="back" onclick={() => plansNav.open({ kind: 'yours' })}>
		<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
			<path
				d="m10 4-4 4 4 4"
				stroke="currentColor"
				stroke-width="1.5"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
		Your plans
	</button>

	{#if missing}
		<p class="quiet">This plan no longer exists.</p>
	{:else if loadFailure === 'signin'}
		<p class="quiet">
			Your sign-in has ended.
			<a class="plink" href="/login?next={encodeURIComponent(page.url.pathname)}" data-sveltekit-reload>
				Sign in again
			</a>
			to see this plan.
		</p>
	{:else if loadFailure}
		<p class="failure" role="alert">
			This plan couldn't be loaded. Check your connection and try again.
			<button type="button" class="plink" onclick={retryLoad}>Try again</button>
		</p>
	{:else if !plan}
		<p class="quiet">Loading plan…</p>
	{:else}
		<header class="head" class:open={renaming}>
			<PlanCover text={template?.cover ?? name} order={plan.order} size="sm" />
			<div>
				<h2>{name}</h2>
				{#if renaming}
					<div class="rename-area">
						<VaultGate oncancel={closeRename}>
							<form class="rename" onsubmit={saveTitle}>
								<input
									bind:this={renameInput}
									type="text"
									bind:value={draftTitle}
									maxlength="120"
									aria-label="Plan name"
									placeholder={template?.title ?? name}
								/>
								<button type="submit" class="pbtn primary small" disabled={busy}>Save</button>
								<button type="button" class="plink" onclick={closeRename}>Cancel</button>
							</form>
							{#snippet locked()}
								Plan names are private, encrypted with your notes passphrase.
							{/snippet}
						</VaultGate>
					</div>
				{/if}
				<p class="meta">
					{template?.orderLabel ?? PLAN_ORDERS[plan.order].label} · {describeReadDays(plan.readDays)} · {formatPlanDate(
						plan.startDate,
						false
					)} – {formatPlanDate(plan.targetEndDate)}
					{#if plan.status === 'paused'}<span class="tag">Paused</span>{/if}
				</p>
			</div>
		</header>

		<section class="hero" aria-label="Progress">
			<p class="big">{percent.toFixed(1)}<span>%</span></p>
			<div class="bars">
				<p class="sub">
					{plan.completedCount.toLocaleString('en-US')} of {plan.totalCount.toLocaleString('en-US')} chapters ·
					day {Math.max(1, Math.min(plan.daysElapsed, plan.totalDays))} of {plan.totalDays}
				</p>
				<progress max={plan.totalCount} value={plan.completedCount}>
					{pct(plan.completedCount, plan.totalCount)}%
				</progress>
			</div>
		</section>

		<div class="notice" class:behind={plan.overdueCount > 0 && plan.status === 'active'} aria-live="polite">
			{#if finished}
				<p>Plan finished. Every chapter is read.</p>
			{:else if plan.status === 'paused' && plan.overdueCount > 0}
				<p>
					Paused. {plan.overdueCount.toLocaleString('en-US')}
					{plan.overdueCount === 1 ? 'chapter has' : 'chapters have'} come due since.
				</p>
				<span class="choices">
					<button type="button" class="pbtn primary small" disabled={busy} onclick={() => resume(true)}>
						Resume from today
					</button>
					<button type="button" class="pbtn ghost small" disabled={busy} onclick={() => resume(false)}>
						Resume as it was
					</button>
				</span>
			{:else if plan.status === 'paused'}
				<p>This plan is paused and stays out of Today.</p>
				<button type="button" class="pbtn primary small" disabled={busy} onclick={() => resume(false)}>
					Resume
				</button>
			{:else if plan.overdueCount > 0}
				<p>Behind by {plan.overdueCount} {plan.overdueCount === 1 ? 'chapter' : 'chapters'}.</p>
				<button type="button" class="pbtn primary small" disabled={busy} onclick={rebalance}>
					Rebalance plan
				</button>
			{:else if justRescheduled}
				<p class="calm">
					Schedule saved. Your unread chapters follow the new days, and your reading history is untouched.
				</p>
			{:else if justRebalanced}
				<p class="calm">Plan rebalanced. Nothing is late, and your reading history is untouched.</p>
			{:else}
				<p class="calm">You are on schedule.</p>
			{/if}
		</div>

		{#if failure}
			<p class="failure" role="alert">{failure}</p>
		{/if}

		{#if editing}
			<ScheduleEditor {plan} {today} onsaved={rescheduled} oncancel={closeEditor} />
		{/if}

		<div class="body">
			<div class="col">
				<section>
					<h3>Today</h3>
					{#if plan.today.length > 0}
						<ReadingList items={plan.today} {today} more={plan.todayMore} />
					{:else if plan.status === 'paused'}
						<p class="quiet">Resume the plan to see today's reading.</p>
					{:else if plan.nextDate}
						<p class="quiet">No reading today. Next on {formatPlanDate(plan.nextDate, false)}.</p>
					{:else}
						<p class="quiet">Nothing left to read.</p>
					{/if}
				</section>

				{#if upcomingDays.length > 0}
					<section>
						<h3>Coming up</h3>
						<ol class="upcoming">
							{#each upcomingDays as day (day.date)}
								<li>
									<span class="when">{formatPlanDate(day.date, false)}</span>
									<span class="what">{readingLabels(day.items).join(' · ')}</span>
								</li>
							{/each}
						</ol>
					</section>
				{/if}
			</div>

			<section class="matrix">
				<h3>
					{planBooks.length === 66
						? 'All 66 books'
						: `${planBooks.length} ${planBooks.length === 1 ? 'book' : 'books'}`}
				</h3>
				<ul>
					{#each planBooks as b (b.abbrev)}
						{@const c = plan.bookCounts[b.abbrev]}
						{@const next = c.firstUnread ?? 1}
						<li class:full={c.read === c.total} class:some={c.read > 0 && c.read < c.total}>
							<!-- Opens the book where this plan has it next unread, or at its start once read through. -->
							<a
								href={placeHref({ book: b, chapter: next })}
								title="{b.name}: {c.read} of {c.total} chapters read"
								aria-label="{b.name}, {c.read} of {c.total} chapters read. {c.firstUnread === null
									? 'Open at chapter 1'
									: `Open ${b.chapters === 1 ? b.name : `chapter ${next}`}`}"
							>
								<span>{b.short}</span>
								<progress max={c.total} value={c.read} aria-hidden="true"></progress>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		</div>

		<section class="schedule" aria-labelledby="full-schedule-title">
			<div class="schedule-head">
				<h3 id="full-schedule-title">Every reading day</h3>
				<button
					type="button"
					class="plink"
					aria-expanded={showSchedule}
					aria-controls="full-schedule"
					onclick={() => (showSchedule = !showSchedule)}
				>
					{showSchedule ? 'Hide' : `Show all ${plan.totalDays}`}
				</button>
			</div>
			<div id="full-schedule" hidden={!showSchedule}>
				{#if showSchedule}
					<FullSchedule planId={plan.id} {today} {version} />
				{/if}
			</div>
		</section>

		<footer class="actions">
			{#if !finished && !editing}
				<button
					type="button"
					class="pbtn ghost small"
					bind:this={scheduleButton}
					onclick={() => (editing = true)}
				>
					Change schedule
				</button>
			{/if}
			{#if plan.status === 'active' && !finished}
				<button type="button" class="pbtn ghost small" disabled={busy} onclick={pause}> Pause plan </button>
			{/if}
			{#if !renaming}
				<button
					type="button"
					class="pbtn ghost small"
					bind:this={renameButton}
					onclick={() => (renaming = true)}
				>
					Rename
				</button>
			{/if}
			{#if confirmDelete}
				<span class="confirm" role="alert">
					Delete this plan? Chapters you've read stay marked read.
					<button type="button" class="pbtn danger small" disabled={busy} onclick={remove}>
						Delete plan
					</button>
					<button type="button" class="plink" onclick={() => (confirmDelete = false)}>Keep it</button>
				</span>
			{:else}
				<button type="button" class="plink quiet-link" onclick={() => (confirmDelete = true)}>
					Delete plan
				</button>
			{/if}
		</footer>
		{#if template?.credit}
			<p class="credit">{template.credit}</p>
		{/if}
	{/if}
</div>

<style>
	.view {
		display: grid;
		gap: 1.25rem;
		padding: 1.25rem 1.5rem 2rem;
		max-width: 72rem;
		container: planview / inline-size;
	}
	.quiet {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-secondary);
	}
	.head {
		display: grid;
		grid-template-columns: 6rem minmax(0, 1fr);
		gap: 1rem;
		align-items: center;
	}
	h2 {
		margin: 0;
		font-family: var(--serif);
		font-size: clamp(1.5rem, 4cqi, 2.25rem);
		font-weight: 400;
		line-height: 1.1;
		color: var(--text-primary);
	}
	.meta {
		margin: 0.375rem 0 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.tag {
		margin-inline-start: 0.5rem;
		padding: 0.0625rem 0.5rem;
		border-radius: 999px;
		background: var(--bg-hover);
		color: var(--text-body);
		font-size: 0.75rem;
	}
	.head.open {
		align-items: start;
	}
	.rename-area {
		margin-top: 0.625rem;
		max-width: 32rem;
	}
	.choices {
		display: inline-flex;
		flex-wrap: wrap;
		gap: 0.5rem;
	}
	.rename {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}
	.rename input {
		flex: 1 1 14rem;
	}
	.hero {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 1.5rem;
		align-items: end;
	}
	.big {
		margin: 0;
		font-family: var(--serif);
		font-size: clamp(2.75rem, 7cqi, 4rem);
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
	.bars {
		display: grid;
		gap: 0.5rem;
		padding-bottom: 0.375rem;
	}
	.sub {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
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
	}
	progress::-webkit-progress-value {
		background: var(--accent-gold);
		transition: width 0.5s var(--ease-out);
	}
	progress::-moz-progress-bar {
		background: var(--accent-gold);
	}
	.notice {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		min-height: 3rem;
		padding: 0.5rem 1rem;
		border: 1px solid var(--border-subtle);
		border-radius: 8px;
	}
	.notice.behind {
		border-color: var(--gold-line);
		background: var(--gold-dim);
	}
	.notice p {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-primary);
	}
	.notice .calm {
		color: var(--text-body);
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.4fr);
		gap: 2rem;
		align-items: start;
	}
	.col {
		display: grid;
		gap: 1.5rem;
	}
	h3 {
		margin: 0 0 0.625rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.upcoming {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.upcoming li {
		display: grid;
		grid-template-columns: 4rem minmax(0, 1fr);
		gap: 0.75rem;
		padding: 0.4375rem 0;
		border-top: 1px solid var(--border-subtle);
		font-size: 0.875rem;
	}
	.upcoming li:first-child {
		border-top: 0;
	}
	.when {
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}
	.upcoming .what {
		color: var(--text-body);
	}
	.matrix ul {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(3.25rem, 1fr));
		gap: 0.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.matrix a {
		display: block;
		padding: 0.25rem 0.375rem 0.3125rem;
		border: 1px solid transparent;
		border-radius: 5px;
		background: color-mix(in srgb, var(--text-primary) 5%, transparent);
		font-size: 0.75rem;
		color: var(--text-secondary);
		text-decoration: none;
		white-space: nowrap;
		overflow: hidden;
		transition:
			border-color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out),
			transform 0.15s var(--ease-out);
	}
	.matrix a:hover {
		border-color: var(--gold-line);
		color: var(--text-primary);
	}
	.matrix a:active {
		transform: translateY(1px);
	}
	.matrix a:focus-visible {
		outline: none;
		border-color: var(--gold-line);
		box-shadow: 0 0 0 3px var(--gold-dim);
	}
	.matrix li.some a,
	.matrix li.full a {
		color: var(--text-primary);
	}
	.matrix li.full a {
		background: var(--gold-dim);
	}
	.schedule {
		display: grid;
		gap: 0.625rem;
	}
	.schedule-head {
		display: flex;
		align-items: baseline;
		gap: 1rem;
	}
	.schedule-head h3 {
		margin: 0;
	}
	.matrix progress {
		height: 3px;
		margin-top: 0.25rem;
	}
	.actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		padding-top: 1rem;
		border-top: 1px solid var(--border-subtle);
	}
	.confirm {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 0.75rem;
		font-size: 0.8125rem;
		color: var(--text-body);
	}
	.quiet-link {
		margin-inline-start: auto;
		color: var(--text-secondary);
	}
	.credit {
		margin: 0;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	@container planview (max-width: 46rem) {
		.body,
		.hero {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
