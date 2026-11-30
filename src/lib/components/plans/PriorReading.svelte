<script lang="ts">
	import { page } from '$app/state';
	import { plansNav } from '#lib/stores/plans.svelte.js';

	// Says how much of a new plan the reader has already marked read, and lets them choose whether
	// those chapters count in it (the default) or the plan starts with every chapter unread.
	let {
		books,
		total,
		fresh = $bindable(false)
	}: { books: Iterable<string>; total: number; fresh?: boolean } = $props();

	// Loaded on first show, and again whenever a chapter marked elsewhere clears the counts.
	$effect(() => {
		if (plansNav.readCounts === null && page.data.user) void plansNav.loadReadCounts();
	});

	const read = $derived(plansNav.alreadyRead(books));
</script>

{#if read !== null && read > 0}
	<div class="prior">
		<p>
			You've already read {read === total ? 'all' : read.toLocaleString('en-US')} of
			{read === total ? 'these' : 'its'}
			{total.toLocaleString('en-US')} chapters.
		</p>
		<label>
			<input type="checkbox" checked={!fresh} onchange={(e) => (fresh = !e.currentTarget.checked)} />
			<span>Count them as read in this plan</span>
		</label>
		{#if fresh}
			<p class="hint">Every chapter starts unread. Your reading history stays as it is.</p>
		{/if}
	</div>
{/if}

<style>
	.prior {
		display: grid;
		gap: 0.5rem;
		padding: 0.75rem 0.875rem;
		border: 1px solid var(--border-subtle);
		border-radius: 8px;
	}
	p {
		margin: 0;
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--text-body);
		font-variant-numeric: tabular-nums;
	}
	.hint {
		color: var(--text-secondary);
	}
	label {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
		color: var(--text-primary);
		cursor: pointer;
	}
	input {
		width: 1rem;
		height: 1rem;
		margin: 0;
		accent-color: var(--accent-gold);
		cursor: pointer;
	}
	@media (pointer: coarse) {
		label {
			min-height: 2.75rem;
		}
	}
</style>
