<script lang="ts">
	import { readingLabels } from '#lib/plans/schedule.js';
	import type { PlanSchedule } from '#lib/plans/types.js';

	// Every reading day of a plan, by month: what was read, today, and everything still to come.
	// Opens scrolled to today (or the next reading day), with the days before it a scroll away.
	let { planId, today, version = 0 }: { planId: string; today: string; version?: number } = $props();

	let schedule = $state<PlanSchedule | null>(null);
	let failed = $state(false);
	let well = $state<HTMLElement>();

	// The request in flight; a newer one (or leaving) cancels it, so an older answer never lands.
	let loading: AbortController | null = null;

	async function load() {
		loading?.abort();
		const controller = new AbortController();
		loading = controller;
		failed = false;
		const res = await fetch(`/api/plans/${planId}/schedule`, { signal: controller.signal }).catch(() => null);
		const data = res?.ok ? ((await res.json().catch(() => null)) as PlanSchedule | null) : null;
		if (controller.signal.aborted) return;
		loading = null;
		if (!data) failed = true;
		else schedule = data;
	}

	// Reloaded when the plan changes underneath (a chapter marked, a new schedule saved).
	$effect(() => {
		void version;
		void load();
		return () => loading?.abort();
	});

	const months = $derived.by(() => {
		const out: { key: string; label: string; days: PlanSchedule['days'] }[] = [];
		for (const day of schedule?.days ?? []) {
			const key = day.date.slice(0, 7);
			const last = out.at(-1);
			if (last && last.key === key) last.days.push(day);
			else out.push({ key, label: monthLabel(day.date), days: [day] });
		}
		return out;
	});
	const anchor = $derived(schedule?.days.find((d) => d.date >= today)?.date ?? null);

	// Once, when the list first arrives: bring today into view inside the well, not the page.
	let placed = false;
	$effect(() => {
		if (!schedule || !well || placed) return;
		placed = true;
		const row = well.querySelector<HTMLElement>('[data-anchor]');
		if (!row) return;
		const offset = row.getBoundingClientRect().top - well.getBoundingClientRect().top + well.scrollTop;
		well.scrollTop = Math.max(0, offset - well.clientHeight / 3);
	});

	// Another plan starts empty and opens at its own today, not the last plan's.
	let shownPlan = '';
	$effect.pre(() => {
		if (planId === shownPlan) return;
		shownPlan = planId;
		schedule = null;
		placed = false;
	});

	function asDate(iso: string): Date {
		return new Date(`${iso}T00:00:00Z`);
	}
	function monthLabel(iso: string): string {
		return asDate(iso).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
	}
	function dayLabel(iso: string): { weekday: string; day: number } {
		const d = asDate(iso);
		return {
			weekday: d.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
			day: d.getUTCDate()
		};
	}
</script>

{#if failed}
	<p class="quiet">
		The schedule couldn't be loaded.
		<button type="button" class="plink" onclick={load}>Try again</button>
	</p>
{:else if !schedule}
	<p class="quiet">Loading the schedule…</p>
{:else if schedule.days.length === 0}
	<p class="quiet">This plan has no reading days.</p>
{:else}
	<div class="well" bind:this={well} tabindex="-1">
		{#each months as month (month.key)}
			<section aria-label={month.label}>
				<h4>{month.label}</h4>
				<ol>
					{#each month.days as day (day.date)}
						{@const read = day.items.filter((i) => i.completed).length}
						{@const done = read === day.items.length}
						{@const label = dayLabel(day.date)}
						<li
							class:done
							class:today={day.date === today}
							class:past={day.date < today}
							data-anchor={day.date === anchor ? '' : undefined}
						>
							<span class="when">
								<span class="wd">{label.weekday}</span>
								<span class="d">{label.day}</span>
							</span>
							<span class="what">{readingLabels(day.items).join(' · ')}</span>
							<span class="state">
								{#if done}
									<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
										<path
											d="m4.5 8.25 2.25 2.25 4.75-5"
											stroke="currentColor"
											stroke-width="1.75"
											stroke-linecap="round"
											stroke-linejoin="round"
										/>
									</svg>
									<span class="sr-only">Read</span>
								{:else if day.date === today}
									Today
								{:else if read > 0}
									{read} of {day.items.length}
								{:else if day.date < today}
									Unread
								{/if}
							</span>
						</li>
					{/each}
				</ol>
			</section>
		{/each}
	</div>
{/if}

<style>
	.quiet {
		margin: 0;
		font-size: 0.875rem;
		color: var(--text-secondary);
	}
	.well {
		max-height: min(28rem, 60dvh);
		overflow: auto;
		overscroll-behavior: contain;
		padding: 0 0.875rem 0.5rem;
		border: 1px solid var(--border-subtle);
		border-radius: 8px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
		scrollbar-width: thin;
		scrollbar-color: var(--border-strong) transparent;
	}
	.well:focus {
		outline: none;
	}
	h4 {
		position: sticky;
		top: 0;
		z-index: 1;
		margin: 0;
		padding: 0.875rem 0 0.375rem;
		background: var(--bg-input);
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		grid-template-columns: 3.5rem minmax(0, 1fr) auto;
		gap: 0.75rem;
		align-items: baseline;
		padding: 0.4375rem 0.5rem;
		margin-inline: -0.5rem;
		border-top: 1px solid var(--border-subtle);
		border-radius: 0;
		font-size: 0.875rem;
	}
	li:first-child {
		border-top: 0;
	}
	li.today {
		border-top-color: transparent;
		border-radius: 5px;
		background: var(--gold-dim);
	}
	li.today + li {
		border-top-color: transparent;
	}
	.when {
		display: flex;
		gap: 0.375rem;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}
	.wd {
		width: 2rem;
	}
	.d {
		color: var(--text-body);
	}
	.what {
		color: var(--text-body);
	}
	li.done .what,
	li.done .d {
		color: var(--text-secondary);
	}
	li.today .what,
	li.today .d {
		color: var(--text-primary);
	}
	.state {
		display: inline-flex;
		align-items: center;
		font-size: 0.75rem;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	li.today .state {
		color: var(--gold-pale);
	}
	li.done .state {
		color: var(--status-done);
	}
	.state svg {
		width: 0.875rem;
		height: 0.875rem;
	}
</style>
