<script lang="ts">
	import { page } from '$app/state';
	import SignInPrompt from '#lib/components/account/SignInPrompt.svelte';
	import { chapterCount, templateById } from '#lib/plans/catalog.js';
	import {
		EVERY_DAY,
		MAX_READING_DAYS,
		PLAN_ORDERS,
		buildSchedule,
		describeReadDays,
		formatPlanDate,
		localToday,
		orderedChapters,
		readingMinutes
	} from '#lib/plans/schedule.js';
	import { plansNav } from '#lib/stores/plans.svelte.js';
	import { vault } from '#lib/stores/vault.svelte.js';
	import PlanCover from './PlanCover.svelte';
	import PriorReading from './PriorReading.svelte';
	import ReadDaysPicker from './ReadDaysPicker.svelte';
	import SchedulePreview from './SchedulePreview.svelte';

	let { id }: { id: string } = $props();

	const template = $derived(templateById(id));
	const today = localToday();
	let startDate = $state(today);
	let readDays = $state(EVERY_DAY);
	// The plan's own length until the reader picks another; reset when another plan opens here.
	let days = $derived(template?.days ?? 30);
	let fresh = $state(false);
	let starting = $state(false);
	let message = $state('');

	const length = $derived(Math.min(MAX_READING_DAYS, Math.max(1, Math.round(days || 1))));
	const chapters = $derived(template ? orderedChapters(template.books, template.order) : []);
	const schedule = $derived(
		template ? buildSchedule({ chapters, startDate, pace: { kind: 'days', days: length }, readDays }) : null
	);
	const unfinished = $derived(
		plansNav.plans.find(
			(p) => p.templateId === id && p.completedCount < p.totalCount && p.status === 'active'
		) ?? plansNav.plans.find((p) => p.templateId === id && p.completedCount < p.totalCount)
	);
	const finishedBefore = $derived(
		plansNav.plans.some((p) => p.templateId === id && p.totalCount > 0 && p.completedCount === p.totalCount)
	);

	async function start() {
		if (!template) return;
		starting = true;
		message = '';
		const body: Record<string, unknown> = { templateId: template.id, startDate, readDays, fresh };
		if (length !== template.days) body.pace = { kind: 'days', days: length };
		const error = await plansNav.start(body, '', vault.key);
		starting = false;
		if (error) message = error;
	}
</script>

{#if !template}
	<div class="missing">
		<p>That plan isn't in the library.</p>
		<button type="button" class="plink" onclick={() => plansNav.open({ kind: 'discover', shelf: 'all' })}>
			Browse plans
		</button>
	</div>
{:else}
	<article class="detail">
		<button type="button" class="back" onclick={() => plansNav.open({ kind: 'discover', shelf: 'all' })}>
			<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
				<path
					d="m10 4-4 4 4 4"
					stroke="currentColor"
					stroke-width="1.5"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
			Reading plans
		</button>

		<div class="top">
			<PlanCover text={template.cover} order={template.order} size="lg" />
			<div class="intro">
				<h2>{template.title}</h2>
				<p class="blurb">{template.blurb}</p>
				<dl class="facts">
					<div>
						<dt>Length</dt>
						<dd>{template.days === 365 ? '1 year' : `${template.days} days`}</dd>
					</div>
					<div>
						<dt>Chapters</dt>
						<dd>{chapterCount(template.books).toLocaleString('en-US')}</dd>
					</div>
					<div>
						<dt>Each day</dt>
						<dd>about {Math.round(readingMinutes(chapters.length / template.days))} min</dd>
					</div>
					<div>
						<dt>Order</dt>
						<dd>{PLAN_ORDERS[template.order].label}</dd>
					</div>
				</dl>
			</div>
		</div>

		<div class="body">
			<div class="about">
				<p>{template.description}</p>
				{#if template.credit}
					<p class="credit">{template.credit}</p>
				{/if}
				{#if schedule}
					<h3>First days</h3>
					<SchedulePreview {schedule} />
				{/if}
			</div>

			<aside class="start" aria-label="Start this plan">
				{#if !page.data.user}
					<h3>Start this plan</h3>
					<SignInPrompt message="Sign in to start this plan and keep your place." />
				{:else if unfinished}
					<h3>{unfinished.status === 'paused' ? 'You paused this plan' : "You're reading this plan"}</h3>
					<p class="note">
						{Math.round((unfinished.completedCount / unfinished.totalCount) * 100)}% read so far.
					</p>
					<button
						type="button"
						class="pbtn primary"
						onclick={() => plansNav.open({ kind: 'plan', id: unfinished.id })}
					>
						Open plan
					</button>
				{:else}
					<h3>{finishedBefore ? 'Read it again' : 'Start this plan'}</h3>
					{#if finishedBefore}
						<p class="note">You've finished this plan before.</p>
					{/if}
					<label class="field">
						<span>Start on</span>
						<input type="date" bind:value={startDate} min={today} />
					</label>
					<div class="field">
						<span>Read on</span>
						<ReadDaysPicker bind:value={readDays} />
					</div>
					<div class="field">
						<span>Length</span>
						<span class="length">
							<input
								type="number"
								min="1"
								max={MAX_READING_DAYS}
								bind:value={days}
								aria-label="Length in reading days"
							/>
							reading days
							{#if length !== template.days}
								<button type="button" class="plink" onclick={() => (days = template.days)}>
									Use {template.days}
								</button>
							{/if}
						</span>
					</div>
					{#if schedule}
						<p class="note">
							{describeReadDays(readDays)}, up to {schedule.dailyTarget}
							{schedule.dailyTarget === 1 ? 'chapter' : 'chapters'} a day, finishing
							<b>{formatPlanDate(schedule.endDate)}</b>.
						</p>
					{/if}
					<PriorReading books={template.books} total={chapters.length} bind:fresh />
					<button type="button" class="pbtn primary" disabled={starting || !schedule} onclick={start}>
						{starting ? 'Starting…' : 'Start plan'}
					</button>
					{#if message}<p class="error" role="alert">{message}</p>{/if}
					<button
						type="button"
						class="plink"
						onclick={() => plansNav.open({ kind: 'create', from: template.id })}
					>
						Change its books or order
					</button>
				{/if}
			</aside>
		</div>
	</article>
{/if}

<style>
	.detail {
		display: grid;
		gap: 1.5rem;
		padding: 1.25rem 1.5rem 2rem;
		max-width: 64rem;
		container: detail / inline-size;
	}
	.missing {
		display: grid;
		justify-items: start;
		gap: 0.5rem;
		padding: 1.5rem;
		color: var(--text-secondary);
	}
	.back {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		justify-self: start;
		padding: 0;
		border: 0;
		background: none;
		color: var(--text-secondary);
		font-size: 0.8125rem;
		cursor: pointer;
	}
	.back:hover {
		color: var(--text-primary);
	}
	.back svg {
		width: 0.875rem;
		height: 0.875rem;
	}
	.top {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr);
		gap: 1.5rem 2rem;
		align-items: end;
	}
	h2 {
		margin: 0;
		font-family: var(--serif);
		font-size: clamp(1.75rem, 4cqi, 2.5rem);
		font-weight: 400;
		line-height: 1.1;
		color: var(--text-primary);
		text-wrap: balance;
	}
	.blurb {
		margin: 0.5rem 0 0;
		color: var(--text-body);
	}
	.facts {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem 1.5rem;
		margin: 1.25rem 0 0;
	}
	dt {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	dd {
		margin: 0.125rem 0 0;
		font-size: 0.9375rem;
		color: var(--text-primary);
		font-variant-numeric: tabular-nums;
	}
	.body {
		display: grid;
		grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
		gap: 2rem;
		align-items: start;
	}
	.about p {
		margin: 0 0 1rem;
		font-family: var(--serif);
		font-size: 1.125rem;
		line-height: 1.6;
		color: var(--text-body);
	}
	.about .credit {
		font-family: var(--sans);
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	h3 {
		margin: 0 0 0.5rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.start {
		display: grid;
		gap: 0.875rem;
		padding: 1.125rem;
		border: 1px solid var(--border-subtle);
		border-radius: 10px;
		background: var(--bg-raised);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	.start h3 {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.25rem;
		font-weight: 400;
		color: var(--text-primary);
	}
	.field {
		display: grid;
		gap: 0.375rem;
	}
	.field > span {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.start .plink {
		justify-self: start;
	}
	.field > .length {
		display: inline-flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.875rem;
		color: var(--text-body);
	}
	.field > .length input {
		width: 5.5rem;
	}
	.note {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-body);
	}
	.note b {
		font-weight: 500;
		color: var(--text-primary);
	}
	.error {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--status-revisit);
	}
	@container detail (max-width: 44rem) {
		.top,
		.body {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
