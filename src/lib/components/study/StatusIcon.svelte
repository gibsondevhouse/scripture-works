<script lang="ts">
	// The five study statuses, drawn (Subphase 3.4): a dashed ring for Unread, a half-filled ring
	// for Reading, a solid dot for Studying, a loop for Revisit, a check for Completed. Each takes
	// its status colour; the label always travels with it in text or an accessible name.
	import { statusOption, type TrackingStatus } from '#lib/study/taxonomy.js';

	let { status, size = 14 }: { status: TrackingStatus; size?: number } = $props();

	const tone = $derived(statusOption(status).tone);
</script>

<svg class="status tone-{tone}" width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
	{#if status === 'unread'}
		<circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.4" stroke-dasharray="2.2 2" />
	{:else if status === 'reading'}
		<circle cx="8" cy="8" r="5.5" stroke="currentColor" stroke-width="1.4" />
		<path d="M8 2.5a5.5 5.5 0 0 1 0 11Z" fill="currentColor" />
	{:else if status === 'studying'}
		<circle cx="8" cy="8" r="4.75" fill="currentColor" />
	{:else if status === 'revisit'}
		<path
			d="M12.9 6.6A5.25 5.25 0 1 0 13 9.6M13.25 3.25v3.5h-3.5"
			stroke="currentColor"
			stroke-width="1.5"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{:else}
		<path
			d="m3.5 8.5 3 3 6-7"
			stroke="currentColor"
			stroke-width="1.6"
			stroke-linecap="round"
			stroke-linejoin="round"
		/>
	{/if}
</svg>

<style>
	.status {
		flex-shrink: 0;
	}
	.tone-muted {
		color: var(--text-secondary);
	}
	.tone-gold {
		color: var(--accent-gold);
	}
	.tone-study {
		color: var(--status-study);
	}
	.tone-revisit {
		color: var(--status-revisit);
	}
	.tone-done {
		color: var(--status-done);
	}
</style>
