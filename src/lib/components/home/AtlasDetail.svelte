<script lang="ts">
	import { bible } from '#lib/bible.js';

	export interface AtlasRow {
		key: string;
		a: string;
		b: string | null;
		links: number;
		pair: [number, number];
		href: string;
		at: string;
	}

	export interface AtlasView {
		name: string;
		sub: string;
		figures: [string, string][];
		heading: string;
		rows: AtlasRow[];
		href: string;
		read: string;
	}

	let {
		view,
		corner,
		rowMax,
		focusKey,
		pairKey,
		chosen,
		modeMany,
		noun,
		fmt,
		onrowenter,
		onrowleave,
		onchoosebook
	}: {
		view: AtlasView;
		corner: string;
		rowMax: number;
		focusKey: string | null;
		pairKey: (x: number, y: number) => string;
		chosen: number | null;
		modeMany: string;
		noun: (n: number) => string;
		fmt: (n: number) => string;
		onrowenter: (row: AtlasRow) => void;
		onrowleave: () => void;
		onchoosebook: (book: number | null) => void;
	} = $props();
</script>

<div class="detail" aria-live="polite">
	<div class="who">
		<h2>{view.name}</h2>
		<p>{view.sub}</p>
	</div>
	<dl class="figures">
		{#each view.figures as [term, value] (term)}
			<div>
				<dt>{term}</dt>
				<dd>{value}</dd>
			</div>
		{/each}
	</dl>
	<div class="links">
		<p class="sub">{view.heading} <span>{corner}</span></p>
		<ol>
			{#each view.rows as r (r.key)}
				{@const hot = focusKey === pairKey(r.pair[0], r.pair[1])}
				<li>
					<a
						class="row"
						class:hot
						href={r.href}
						data-sveltekit-reload
						onpointerenter={(e) => {
							if (e.pointerType === 'mouse') onrowenter(r);
						}}
						onpointerleave={onrowleave}
						onfocus={() => onrowenter(r)}
						onblur={onrowleave}
						aria-label="{r.b ? `${r.a} and ${r.b}` : r.a}: {noun(
							r.links
						)}. Read {r.at}, where they meet most."
					>
						<span class="name">
							{r.a}{#if r.b}<span class="amp">{' & '}</span>{r.b}{/if}
						</span>
						<svg viewBox="0 0 100 4" preserveAspectRatio="none" aria-hidden="true">
							<rect class="track" width="100" height="4" /><rect
								class="fill"
								width={(100 * r.links) / rowMax}
								height="4"
							/>
						</svg>
						<span class="n">{fmt(r.links)}</span>
					</a>
				</li>
			{:else}
				<li class="none">No {modeMany} join {view.name} to another book.</li>
			{/each}
		</ol>
	</div>
	<div class="doors">
		<a class="read" href={view.href} data-sveltekit-reload>{view.read} <span aria-hidden="true">→</span></a>
		<!-- Always laid out, so the card keeps its shape; seen and reachable only once a book is chosen. -->
		<button type="button" class="clear" class:off={chosen === null} onclick={() => onchoosebook(null)}>
			Show the whole Bible
		</button>
	</div>
	<label class="pick">
		<span class="sr-only">Choose a book</span>
		<select
			value={chosen ?? ''}
			onchange={(e) => {
				const v = e.currentTarget.value;
				onchoosebook(v === '' ? null : Number(v));
			}}
		>
			<option value="">The whole Bible</option>
			{#each bible as b, i (b.slug)}<option value={i}>{b.name}</option>{/each}
		</select>
	</label>
</div>

<style>
	.detail {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 15rem) minmax(0, 1fr) minmax(0, 18.5rem);
		gap: 1.25rem 2.5rem;
		align-items: start;
		padding: 1.25rem 1.5rem 1.375rem;
		border: 1px solid var(--border-strong);
		border-radius: 14px;
		background: linear-gradient(180deg, #16191e 0, var(--bg-surface) 8rem);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.08),
			0 0 0 1px rgba(0, 0, 0, 0.6),
			0 18px 40px -18px rgba(0, 0, 0, 0.8);
	}
	.who {
		grid-column: 1;
		grid-row: 1 / span 2;
	}
	.who h2 {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.5rem;
		font-weight: 500;
		line-height: 1.15;
		letter-spacing: -0.015em;
		color: var(--text-primary);
	}
	.who p {
		margin: 0.375rem 0 0;
		font-size: 0.8125rem;
		color: var(--text-secondary);
		text-wrap: pretty;
	}
	.figures {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.875rem 1.25rem;
		margin: 0;
	}
	.figures dt {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.figures dd {
		margin: 0.125rem 0 0;
		font-family: var(--serif);
		font-size: 1.375rem;
		line-height: 1.2;
		color: var(--text-primary);
		font-variant-numeric: lining-nums tabular-nums;
	}
	.links {
		grid-column: 3;
		grid-row: 1 / span 2;
	}
	.sub {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 1rem;
		margin: 0 0 0.375rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-primary);
		white-space: nowrap;
	}
	.sub span {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		font-weight: 400;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}
	ol {
		--row: 1.875rem;
		min-height: calc(5 * var(--row));
		margin: 0;
		padding: 0;
		list-style: none;
	}
	ol .row {
		all: unset;
		box-sizing: border-box;
		display: grid;
		grid-template-columns: minmax(0, 1fr) 4rem 3rem;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
		min-height: var(--row);
		padding: 0 0.375rem;
		margin-inline: -0.375rem;
		border-radius: 6px;
		cursor: pointer;
		font-size: 0.8125rem;
		color: var(--text-body);
		transition:
			background-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	ol .row:hover,
	ol .row.hot {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	ol .row.hot .name {
		color: var(--gold-pale);
	}
	ol .none {
		padding-top: 0.375rem;
		font-family: var(--serif);
		font-size: 0.9375rem;
		line-height: 1.5;
		color: var(--text-secondary);
	}
	ol .row:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: 0;
	}
	ol .name {
		font-family: var(--serif);
		font-size: 0.9375rem;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
	ol .amp {
		font-style: italic;
		color: var(--text-secondary);
	}
	ol svg {
		width: 100%;
		height: 4px;
		border-radius: 2px;
	}
	.track {
		fill: var(--bg-hover);
	}
	.fill {
		fill: var(--gold-line);
	}
	ol .n {
		text-align: right;
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
	}
	.doors {
		grid-column: 2;
		grid-row: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem 1.5rem;
		align-self: end;
		margin-bottom: -0.1875rem;
	}
	.read {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 2.25rem;
		font-size: 0.875rem;
		font-weight: 500;
		color: var(--gold-pale);
		text-decoration: none;
	}
	.read:hover {
		color: #fff;
	}
	.clear {
		all: unset;
		cursor: pointer;
		min-height: 2.25rem;
		display: inline-flex;
		align-items: center;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.clear:hover {
		color: var(--text-primary);
	}
	.clear.off {
		visibility: hidden;
	}
	.clear:focus-visible {
		outline: 2px solid var(--accent-gold);
		outline-offset: 2px;
		border-radius: 4px;
	}
	.pick {
		position: absolute;
		top: 1.125rem;
		right: 1.25rem;
	}
	.pick select {
		appearance: none;
		min-height: 2rem;
		padding: 0 1.75rem 0 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background:
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='m4.5 6.5 3.5 3.5 3.5-3.5' fill='none' stroke='%238a909e' stroke-width='1.25' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")
				no-repeat right 0.375rem center / 1rem,
			var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
		font: inherit;
		font-size: 0.8125rem;
		color: var(--text-body);
		cursor: pointer;
	}
	.pick select:hover {
		border-color: var(--border-active);
	}
	@media (min-width: 52.01rem) {
		.pick {
			display: none;
		}
	}
	@media (max-width: 64rem) {
		.detail {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
		.who {
			grid-column: 1 / -1;
			grid-row: 1;
		}
		.doors {
			margin-bottom: 0;
		}
		.who p {
			min-height: calc(2 * 1.45em);
			line-height: 1.45;
		}
		.figures {
			grid-column: 1;
		}
		.links {
			grid-column: 2;
			grid-row: 2;
		}
		.doors {
			grid-column: 1 / -1;
			grid-row: 3;
		}
	}
	@media (max-width: 52rem) {
		.detail {
			grid-template-columns: minmax(0, 1fr);
			padding: 1.125rem 1.125rem 1.25rem;
		}
		.who {
			grid-row: auto;
			padding-right: 9rem;
		}
		.figures,
		.links,
		.doors {
			grid-column: 1;
			grid-row: auto;
		}
	}
	@media (max-width: 30rem) {
		.who {
			padding-right: 0;
		}
		.pick {
			position: static;
			grid-row: 1;
		}
		.pick select {
			width: 100%;
			min-height: 2.75rem;
		}
		.clear {
			display: none;
		}
		.figures {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
	@media (pointer: coarse) {
		ol {
			--row: 2.75rem;
		}
		.read,
		.clear {
			min-height: 2.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		ol .row {
			transition: none;
		}
	}
</style>
