<script lang="ts">
	import { onMount, untrack } from 'svelte';
	import {
		MAX_PER_DAY,
		addDays,
		formatPlanDate,
		readingDates,
		readingMinutes,
		spread
	} from '#lib/plans/schedule.js';
	import type { PlanDetail } from '#lib/plans/types.js';
	import ReadDaysPicker from './ReadDaysPicker.svelte';

	// Change a running plan's reading days and finish date. What is left is laid out again from
	// today; chapters already read stay read. The preview is worked out here with the same rules the
	// server uses (readingDates + spread), so what it says is what Save does.
	let {
		plan,
		today,
		onsaved,
		oncancel
	}: {
		plan: PlanDetail;
		today: string;
		onsaved: () => void | Promise<void>;
		oncancel: () => void;
	} = $props();

	const from = $derived(plan.startDate > today ? plan.startDate : today);
	const left = $derived(plan.totalCount - plan.completedCount);

	// Seeded from the plan once; the reader edits freely from there.
	const seed = untrack(() => ({
		readDays: plan.readDays,
		end: plan.targetEndDate >= today ? plan.targetEndDate : addDays(today, 30)
	}));
	let readDays = $state(seed.readDays);
	let endDate = $state(seed.end);
	let saving = $state(false);
	let message = $state('');
	let form = $state<HTMLFormElement>();

	// Opened from the actions at the foot of the plan, it appears near the top: bring it into view
	// and put focus on it so keyboard and screen-reader users land in it too.
	onMount(() => {
		const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
		form?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' });
		form?.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true });
	});

	const changed = $derived(readDays !== plan.readDays || endDate !== plan.targetEndDate);
	const preview = $derived.by(() => {
		if (!endDate || endDate < from) return { kind: 'early' as const };
		const days = readingDates(from, readDays, { end: endDate });
		if (days.length === 0) return { kind: 'none' as const };
		const perDay = Math.ceil(left / days.length);
		if (perDay > MAX_PER_DAY) return { kind: 'heavy' as const, perDay };
		const when = spread(left, days);
		return {
			kind: 'ok' as const,
			perDay,
			days: new Set(when).size,
			last: when.at(-1) ?? endDate
		};
	});

	// Cancel (or Esc) closes the editor; the plan view returns focus to the button that opened it.
	function cancel() {
		oncancel();
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Escape' || saving) return;
		event.preventDefault();
		cancel();
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		if (saving || preview.kind !== 'ok') return;
		saving = true;
		message = '';
		const res = await fetch(`/api/plans/${plan.id}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ schedule: { readDays, endDate }, today })
		}).catch(() => null);
		saving = false;
		if (!res) {
			message = "Couldn't reach the server. Your schedule is unchanged; try again.";
			return;
		}
		if (!res.ok) {
			const data = (await res.json().catch(() => null)) as { message?: string } | null;
			message = data?.message ?? "That schedule couldn't be saved. Your plan is unchanged.";
			return;
		}
		await onsaved();
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (Esc closes the editor from any of its fields) -->
<form class="editor" aria-labelledby="schedule-editor-title" onsubmit={save} {onkeydown} bind:this={form}>
	<h3 id="schedule-editor-title" tabindex="-1">Change schedule</h3>

	<div class="field">
		<span class="label">Reading days</span>
		<ReadDaysPicker bind:value={readDays} />
	</div>

	<label class="field">
		<span class="label">Finish by</span>
		<input type="date" min={from} bind:value={endDate} />
	</label>

	<p class="preview" aria-live="polite">
		{#if preview.kind === 'ok'}
			{left.toLocaleString('en-US')}
			{left === 1 ? 'chapter' : 'chapters'} left over {preview.days} reading {preview.days === 1
				? 'day'
				: 'days'}, up to {preview.perDay} a day (about {readingMinutes(preview.perDay)} min). Last reading {formatPlanDate(
				preview.last
			)}.
		{:else if preview.kind === 'heavy'}
			<span class="warn">
				That asks for {preview.perDay} chapters a reading day. Choose a later date or more days.
			</span>
		{:else if preview.kind === 'none'}
			<span class="warn">No reading day falls between {formatPlanDate(from, false)} and that date.</span>
		{:else}
			<span class="warn">Choose a finish date from {formatPlanDate(from, false)} on.</span>
		{/if}
	</p>
	<p class="note">
		Unread chapters are spread again from {from === today ? 'today' : formatPlanDate(from, false)}. Chapters
		you've read stay read.
	</p>

	{#if message}<p class="error" role="alert">{message}</p>{/if}

	<div class="buttons">
		<button type="submit" class="pbtn primary small" disabled={!changed || saving || preview.kind !== 'ok'}>
			{saving ? 'Saving…' : 'Save schedule'}
		</button>
		<button type="button" class="plink" onclick={cancel}>Cancel</button>
	</div>
</form>

<style>
	.editor {
		display: grid;
		gap: 1rem;
		padding: 1rem 1.125rem 1.125rem;
		border: 1px solid var(--border-subtle);
		border-radius: 8px;
		background: var(--bg-raised);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	h3 {
		margin: 0;
		outline: none;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.field {
		display: grid;
		gap: 0.5rem;
		justify-items: start;
	}
	.label {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.preview,
	.note,
	.error {
		margin: 0;
		font-size: 0.8125rem;
		line-height: 1.5;
		max-width: 62ch;
	}
	.preview {
		color: var(--text-body);
		font-variant-numeric: tabular-nums;
	}
	.warn {
		color: var(--gold-pale);
	}
	.note {
		color: var(--text-secondary);
	}
	.error {
		color: var(--status-revisit);
	}
	.buttons {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
</style>
