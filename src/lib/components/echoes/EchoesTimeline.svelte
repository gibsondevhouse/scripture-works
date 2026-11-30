<script lang="ts">
	import {
		echoBooks,
		echoes,
		origin,
		relationships,
		type Echo,
		type Relationship
	} from '#lib/data/echoes.js';
	import { echoVerses } from '#lib/data/passages.js';

	let shown = $state<Record<Relationship, boolean>>({
		quote: true,
		allusion: true,
		parallel: true,
		fulfillment: true
	});
	let selected = $state<Echo>(echoes.find((e) => e.ref === 'Matthew 3:3') ?? echoes[0]);

	const lanes = $derived(relationships.filter((r) => shown[r.id]));
	const visible = $derived(echoes.filter((e) => shown[e.relationship]));
	const label = (id: Relationship) => relationships.find((r) => r.id === id)?.label ?? '';

	function toggle(id: Relationship) {
		shown = { ...shown, [id]: !shown[id] };
		if (!shown[selected.relationship]) {
			const next = echoes.find((e) => shown[e.relationship]);
			if (next) selected = next;
		}
	}

	function at(book: string, relationship: Relationship): Echo | undefined {
		return echoes.find((e) => e.book === book && e.relationship === relationship);
	}
</script>

<section class="echoes" aria-label="Scripture Echoes">
	<header class="bar">
		<div class="lead">
			<p class="root"><span>Origin</span> <b>{origin.ref}</b></p>
		</div>
		<div class="filters" role="group" aria-label="Show relationships">
			{#each relationships as r (r.id)}
				<button type="button" class="chip {r.id}" aria-pressed={shown[r.id]} onclick={() => toggle(r.id)}>
					<i aria-hidden="true"></i>{r.label}
				</button>
			{/each}
		</div>
	</header>

	<div class="chart" role="table" aria-label="Where {origin.ref} is echoed">
		<div class="row head" role="row">
			<span class="lane" role="columnheader"><span class="sr-only">Relationship</span></span>
			{#each echoBooks as book, i (book)}
				<span class="cell book" class:divide={i === 2} role="columnheader">{book}</span>
			{/each}
		</div>

		<div class="row" role="row">
			<span class="lane" role="rowheader">Origin</span>
			{#each echoBooks as book, i (book)}
				<span class="cell" class:divide={i === 2} role="cell">
					{#if book === origin.book}<span class="node origin">{origin.ref.replace('Isaiah ', '')}</span>{/if}
				</span>
			{/each}
		</div>

		{#each lanes as lane (lane.id)}
			<div class="row" role="row">
				<span class="lane" role="rowheader">{lane.label}</span>
				{#each echoBooks as book, i (book)}
					{@const echo = at(book, lane.id)}
					<span class="cell" class:divide={i === 2} role="cell">
						{#if echo}
							<button
								type="button"
								class="node {lane.id}"
								aria-pressed={selected === echo}
								aria-label="{echo.ref}, {lane.label}"
								onclick={() => (selected = echo)}
							>
								{echo.ref.replace(`${echo.book} `, '')}
							</button>
						{/if}
					</span>
				{/each}
			</div>
		{/each}
		<p class="axis" aria-hidden="true"><span>Old Testament</span><span>New Testament</span></p>
	</div>

	<ol class="list">
		<li class="origin">
			<i class="node origin" aria-hidden="true"></i><span>{origin.ref}</span><small>Origin</small>
		</li>
		{#each visible as echo (echo.ref)}
			<li>
				<button type="button" aria-pressed={selected === echo} onclick={() => (selected = echo)}>
					<i class="node {echo.relationship}" aria-hidden="true"></i><span>{echo.ref}</span><small>
						{label(echo.relationship)}
					</small>
				</button>
			</li>
		{/each}
	</ol>

	<div class="compare" aria-live="polite">
		<article>
			<header><b>{origin.ref}</b><span><i class="dot origin" aria-hidden="true"></i>Origin</span></header>
			<p>{echoVerses[origin.ref]}</p>
		</article>
		<article>
			<header>
				<b>{selected.ref}</b><span>
					<i class="dot {selected.relationship}" aria-hidden="true"></i>{label(selected.relationship)}
				</span>
			</header>
			<p>{echoVerses[selected.ref]}</p>
		</article>
	</div>
	<p class="note">
		One worked example, in the Berean Standard Bible. In the reader, every verse lists its cross-references.
	</p>
</section>

<style>
	.echoes {
		display: flex;
		flex-direction: column;
		min-width: 0;
		height: 100%;
		overflow: auto;
		padding: 0 1.5rem 1.25rem;
		container: echoes / inline-size;
		--c-quote: var(--accent-gold);
		--c-allusion: var(--status-study);
		--c-parallel: var(--text-secondary);
		--c-fulfillment: var(--status-done);
	}
	/* The page scrolls as a whole: no part of it is squeezed to fit the height (CC-002-11). */
	.echoes > * {
		flex: none;
	}
	.bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 0.625rem 1rem;
		min-height: 3rem;
		padding: 0.625rem 0;
	}
	.lead {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
	.root {
		margin: 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.root b {
		margin-inline-start: 0.25rem;
		font-family: var(--serif);
		font-size: 1.1875rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.filters {
		display: flex;
		flex-wrap: wrap;
		gap: 0.375rem;
	}
	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.4375rem;
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 999px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
		transition:
			color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.chip i {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 2px;
		border: 1.5px solid var(--c);
	}
	.chip[aria-pressed='true'] {
		color: var(--text-primary);
		background: var(--bg-hover);
		border-color: var(--border-active);
	}
	.chip[aria-pressed='true'] i {
		background: var(--c);
	}
	.quote {
		--c: var(--c-quote);
	}
	.allusion {
		--c: var(--c-allusion);
	}
	.parallel {
		--c: var(--c-parallel);
	}
	.fulfillment {
		--c: var(--c-fulfillment);
	}

	.chart {
		border-top: 1px solid var(--border-subtle);
		border-bottom: 1px solid var(--border-subtle);
	}
	.row {
		display: grid;
		grid-template-columns: 9.5rem repeat(6, minmax(0, 1fr));
		align-items: center;
		min-height: 3rem;
		border-top: 1px solid var(--border-subtle);
	}
	.row.head {
		min-height: 2.25rem;
		border-top: 0;
	}
	.lane {
		padding: 0 0.875rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.cell {
		display: grid;
		place-items: center;
		align-self: stretch;
		padding: 0.375rem 0.25rem;
	}
	.cell.divide {
		border-left: 1px dashed var(--border-strong);
	}
	.book {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-body);
	}
	.node {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 3.25rem;
		min-height: 1.75rem;
		padding: 0 0.5rem;
		border-radius: 6px;
		border: 1px solid color-mix(in srgb, var(--c) 55%, transparent);
		background: color-mix(in srgb, var(--c) 16%, var(--bg-surface));
		font-size: 0.75rem;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		color: var(--text-primary);
		box-shadow: inset 0 1px 0 var(--edge-light);
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			transform 0.15s var(--ease-out);
	}
	button.node:hover {
		background: color-mix(in srgb, var(--c) 28%, var(--bg-surface));
		transform: translateY(-1px);
	}
	button.node[aria-pressed='true'] {
		border-color: var(--c);
		background: color-mix(in srgb, var(--c) 34%, var(--bg-surface));
		box-shadow:
			0 0 0 3px color-mix(in srgb, var(--c) 22%, transparent),
			inset 0 1px 0 var(--edge-light);
	}
	.node.origin {
		--c: var(--accent-gold);
		background: var(--accent-gold);
		border-color: var(--accent-gold);
		color: var(--bg-canvas);
		font-weight: 600;
	}
	.axis {
		display: grid;
		grid-template-columns: 9.5rem 2fr 4fr;
		margin: 0;
		padding: 0.375rem 0;
		border-top: 1px solid var(--border-subtle);
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.axis span {
		text-align: center;
	}
	.axis span:first-child {
		grid-column: 2;
	}

	.list {
		display: none;
		margin: 0;
		padding: 0;
		list-style: none;
		border-top: 1px solid var(--border-subtle);
		border-bottom: 1px solid var(--border-subtle);
	}
	.list li + li {
		border-top: 1px solid var(--border-subtle);
	}
	.list li.origin,
	.list button {
		display: grid;
		grid-template-columns: 1.5rem minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.625rem;
		width: 100%;
		min-height: 2.75rem;
		padding: 0 0.875rem;
		font-size: 0.875rem;
		color: var(--text-primary);
		text-align: start;
	}
	.list small {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.list i.node {
		min-width: 0;
		width: 1.5rem;
		min-height: 0;
		height: 0.625rem;
		padding: 0;
		border-radius: 3px;
		background: var(--c);
		border: 0;
		box-shadow: none;
	}
	.list button[aria-pressed='true'] {
		background: var(--bg-hover);
	}

	.compare {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		margin-top: 1rem;
	}
	.compare article {
		padding: 0 1.25rem 0 0;
	}
	.compare article + article {
		padding: 0 0 0 1.25rem;
		border-left: 1px solid var(--border-subtle);
	}
	.dot {
		display: inline-block;
		width: 0.5rem;
		height: 0.5rem;
		margin-inline-end: 0.375rem;
		border-radius: 2px;
		background: var(--c);
	}
	.dot.origin {
		--c: var(--accent-gold);
	}
	.compare header {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
		margin-bottom: 0.375rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.compare b {
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.compare p {
		margin: 0;
		font-family: var(--serif);
		font-size: 1rem;
		line-height: 1.6;
		color: var(--text-primary);
	}
	.note {
		margin: 0.75rem 0 0;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}

	@container echoes (max-width: 44rem) {
		.chart {
			display: none;
		}
		.list {
			display: block;
		}
		.compare {
			grid-template-columns: minmax(0, 1fr);
			gap: 1rem;
		}
		.compare article,
		.compare article + article {
			padding: 0;
			border-left: 0;
		}
	}
	@media (pointer: coarse) {
		.chip {
			min-height: 2.75rem;
		}
		button.node {
			min-height: 2.75rem;
		}
	}
</style>
