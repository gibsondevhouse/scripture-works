<script lang="ts">
	import { formatPlanDate, readingLabels, readingMinutes, type Schedule } from '#lib/plans/schedule.js';

	// The first few reading days of a schedule, as they would appear under Today.
	let { schedule, count = 3 }: { schedule: Schedule; count?: number } = $props();
</script>

<ol class="preview">
	{#each schedule.days.slice(0, count) as day, i (day.date)}
		<li>
			<span class="when">Day {i + 1} · {formatPlanDate(day.date, false)}</span>
			<span class="what">{readingLabels(day.chapters).join(' · ')}</span>
			<span class="time">about {readingMinutes(day.chapters.length)} min</span>
		</li>
	{/each}
</ol>

<style>
	.preview {
		display: grid;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 0.125rem 1rem;
		padding: 0.625rem 0;
		border-top: 1px solid var(--border-subtle);
	}
	li:first-child {
		border-top: 0;
	}
	.when {
		grid-column: 1 / -1;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.what {
		font-family: var(--serif);
		font-size: 1.0625rem;
		color: var(--text-primary);
	}
	.time {
		align-self: end;
		font-size: 0.75rem;
		color: var(--text-secondary);
		white-space: nowrap;
	}
</style>
