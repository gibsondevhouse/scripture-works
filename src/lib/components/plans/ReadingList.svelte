<script lang="ts">
	import { bookByAbbrev, placeHref } from '#lib/bible.js';
	import { formatPlanDate } from '#lib/plans/schedule.js';
	import type { PlanItem } from '#lib/plans/types.js';

	// The chapters due, each opening in the reader. They're marked read there, at the end of the
	// chapter, never ticked off from this list: the check here only reports what has been read.
	// `more` counts unread chapters the list leaves out (a plan far behind), so none vanish unsaid.
	let {
		items,
		today,
		more = 0
	}: {
		items: PlanItem[];
		today: string;
		more?: number;
	} = $props();
</script>

<ul class="reading">
	{#each items as item (`${item.bookAbbrev}-${item.chapter}`)}
		{@const book = bookByAbbrev(item.bookAbbrev)}
		{@const name = book
			? book.chapters === 1
				? book.name
				: `${book.name} ${item.chapter}`
			: item.bookAbbrev}
		{@const late = item.scheduledDate < today && !item.completed}
		<li class:done={item.completed}>
			{#if book}
				<a class="row" href={placeHref({ book, chapter: item.chapter })}>
					{@render body(name, late, item)}
					<svg class="go" viewBox="0 0 16 16" fill="none" aria-hidden="true">
						<path
							d="M6 3.5 10.5 8 6 12.5"
							stroke="currentColor"
							stroke-width="1.25"
							stroke-linecap="round"
							stroke-linejoin="round"
						/>
					</svg>
				</a>
			{:else}
				<span class="row">{@render body(name, late, item)}</span>
			{/if}
		</li>
	{/each}
	{#if more > 0}
		<li class="more">
			And {more.toLocaleString('en-US')} more {more === 1 ? 'chapter' : 'chapters'} from earlier days, listed as
			these are read.
		</li>
	{/if}
</ul>

{#snippet body(name: string, late: boolean, item: PlanItem)}
	<span class="mark" aria-hidden="true">
		{#if item.completed}
			<svg viewBox="0 0 16 16" fill="none">
				<path
					d="m4.5 8.25 2.25 2.25 4.75-5"
					stroke="currentColor"
					stroke-width="1.75"
					stroke-linecap="round"
					stroke-linejoin="round"
				/>
			</svg>
		{:else}
			<span class="dot"></span>
		{/if}
	</span>
	<span class="what">
		{name}{#if item.completed}<span class="sr-only">, read</span>{/if}
	</span>
	{#if late}
		<span class="late">from {formatPlanDate(item.scheduledDate, false)}</span>
	{/if}
{/snippet}

<style>
	.reading {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	li {
		border-top: 1px solid var(--border-subtle);
	}
	li:first-child {
		border-top: 0;
	}
	.row {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		min-height: 2.5rem;
		padding-inline: 0.375rem;
		margin-inline: -0.375rem;
		border-radius: 6px;
		color: inherit;
		text-decoration: none;
		transition: background-color 0.15s var(--ease-out);
	}
	a.row:hover {
		background: var(--bg-hover);
	}
	a.row:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: -2px;
	}
	.mark {
		flex: none;
		display: grid;
		place-items: center;
		width: 1.125rem;
		height: 1.125rem;
		color: var(--status-done);
	}
	.mark svg {
		width: 1rem;
		height: 1rem;
	}
	.dot {
		width: 0.3125rem;
		height: 0.3125rem;
		border-radius: 50%;
		background: var(--border-strong);
	}
	.what {
		font-family: var(--serif);
		font-size: 1.0625rem;
		line-height: 1.3;
		color: var(--text-primary);
		transition: color 0.15s var(--ease-out);
	}
	a.row:hover .what {
		color: var(--gold-pale);
	}
	.done .what {
		color: var(--text-secondary);
	}
	.late {
		margin-inline-start: auto;
		font-size: 0.75rem;
		color: var(--accent-gold);
	}
	.go {
		flex: none;
		width: 0.875rem;
		height: 0.875rem;
		margin-inline-start: auto;
		color: var(--metadata);
		transition:
			color 0.15s var(--ease-out),
			transform 0.15s var(--ease-out);
	}
	.late + .go {
		margin-inline-start: 0;
	}
	a.row:hover .go {
		color: var(--gold-pale);
		transform: translateX(2px);
	}
	.more {
		padding: 0.5rem 0 0.25rem;
		font-size: 0.8125rem;
		color: var(--text-secondary);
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
		.row {
			min-height: 2.75rem;
		}
	}
</style>
