<script lang="ts">
	import type { PlanOrder } from '#lib/plans/schedule.js';

	// A typographic cover: the plan's few words in the serif, on a quiet field with a motif for
	// its order (rules for book order, steps for chronological, two strands for Old and New).
	let {
		text,
		order,
		caption = '',
		size = 'md'
	}: { text: string; order: PlanOrder; caption?: string; size?: 'sm' | 'md' | 'lg' } = $props();
</script>

<div class="cover {size}" data-order={order} aria-hidden="true">
	<svg class="motif" viewBox="0 0 60 40" fill="none" preserveAspectRatio="xMaxYMin meet">
		{#if order === 'chronological'}
			<path d="M4 34h10v-7h10v-7h10v-7h10v-7h12" stroke="currentColor" stroke-width="1" />
		{:else if order === 'balanced'}
			<path d="M4 10c14 0 14 20 28 20s14-20 26-20" stroke="currentColor" stroke-width="1" />
			<path d="M4 30c14 0 14-20 28-20s14 20 26 20" stroke="currentColor" stroke-width="1" opacity="0.55" />
		{:else}
			<path d="M4 8h52M4 16h52M4 24h52M4 32h34" stroke="currentColor" stroke-width="1" />
		{/if}
	</svg>
	{#if caption}<span class="caption">{caption}</span>{/if}
	<span class="text">{text}</span>
</div>

<style>
	.cover {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		aspect-ratio: 4 / 3;
		padding: 0.875rem;
		border: 1px solid var(--border-subtle);
		border-radius: 8px;
		background:
			linear-gradient(160deg, color-mix(in srgb, var(--accent-gold) 9%, transparent), transparent 60%),
			var(--bg-surface);
		box-shadow: inset 0 1px 0 var(--edge-light);
		overflow: hidden;
		transition:
			border-color 0.2s var(--ease-out),
			transform 0.2s var(--ease-out);
	}
	.cover[data-order='chronological'] {
		background:
			linear-gradient(200deg, color-mix(in srgb, var(--status-study) 12%, transparent), transparent 60%),
			var(--bg-surface);
	}
	.cover[data-order='balanced'] {
		background:
			linear-gradient(200deg, color-mix(in srgb, var(--status-done) 10%, transparent), transparent 60%),
			var(--bg-surface);
	}
	.motif {
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		width: 38%;
		color: var(--gold-line);
	}
	.caption {
		position: absolute;
		top: 0.75rem;
		left: 0.875rem;
		font-size: 0.6875rem;
		letter-spacing: 0.04em;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}
	.text {
		font-family: var(--serif);
		font-size: 1.125rem;
		line-height: 1.15;
		color: var(--gold-pale);
		text-wrap: balance;
	}
	.sm {
		padding: 0.5rem 0.625rem;
	}
	.sm .text {
		font-size: 0.875rem;
	}
	.sm .caption {
		display: none;
	}
	.lg .text {
		font-size: clamp(1.5rem, 4cqi, 2.25rem);
	}
</style>
