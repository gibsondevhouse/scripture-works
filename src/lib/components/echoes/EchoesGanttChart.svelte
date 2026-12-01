<script lang="ts">
	import {
		buildAxis,
		buildLanes,
		kindOf,
		nodeLabel,
		xOf,
		type AxisOrder,
		type Link,
		type Mark,
		type Shown
	} from '#lib/echoes/model.js';
	import type { LineageNode } from '#lib/server/echoes/lineage-service.js';

	let {
		origin,
		links,
		order,
		shown,
		selectedId,
		onselect
	}: {
		origin: LineageNode;
		links: Link[];
		order: AxisOrder;
		shown: Shown;
		selectedId: string | null;
		onselect: (id: string) => void;
	} = $props();

	// Heights in CSS pixels; the arcs are drawn in the same units.
	const ORIGIN_H = 44;
	const ROW_H = 26;
	const LANE_PAD = 11;
	const MARK = 14;

	const axis = $derived(buildAxis(order));
	const lanes = $derived(buildLanes(links, axis, shown));
	const originX = $derived(xOf(axis, origin));

	const laid = $derived.by(() => {
		let top = ORIGIN_H;
		return lanes.map((lane) => {
			const height = lane.rows * ROW_H + LANE_PAD * 2;
			const out = { ...lane, top, height };
			top += height;
			return out;
		});
	});
	const height = $derived(laid.reduce((sum, l) => sum + l.height, ORIGIN_H));
	const markY = (laneTop: number, row: number) => laneTop + LANE_PAD + row * ROW_H + ROW_H / 2;
	const allMarks = $derived(laid.flatMap((lane) => lane.marks.map((mark) => ({ mark, lane }))));

	// One name under the axis for each book that holds a mark, skipping any that would collide.
	const ticks = $derived.by(() => {
		const abbrevs = [origin.book, ...allMarks.map((m) => m.mark.node.book)];
		const named = abbrevs
			.filter((abbrev, i) => abbrevs.indexOf(abbrev) === i)
			.flatMap((abbrev, i) => {
				const slot = axis.books.find((b) => b.book.abbrev === abbrev);
				return slot ? [{ x: slot.start + slot.width / 2, name: slot.book.short, root: i === 0 }] : [];
			})
			// The origin's book first, so it is never the one skipped.
			.sort((a, b) => Number(b.root) - Number(a.root) || a.x - b.x);
		const kept: typeof named = [];
		for (const tick of named) if (kept.every((k) => Math.abs(k.x - tick.x) >= 0.034)) kept.push(tick);
		return kept.sort((a, b) => a.x - b.x);
	});

	// The mark under the pointer or holding focus shows its verse.
	let hovered = $state<string | null>(null);
	let focused = $state<string | null>(null);
	const previewId = $derived(focused ?? hovered);
	const preview = $derived(allMarks.find((m) => m.mark.node.id === previewId) ?? null);

	// One tab stop for the chart; the arrow keys move between marks.
	const tabId = $derived(
		allMarks.some((m) => m.mark.node.id === selectedId) ? selectedId : (allMarks[0]?.mark.node.id ?? null)
	);
	let plotEl = $state<HTMLElement>();

	function move(event: KeyboardEvent, laneIndex: number, mark: Mark) {
		const lane = laid[laneIndex];
		const at = lane.marks.indexOf(mark);
		let next: Mark | undefined;
		if (event.key === 'ArrowRight') next = lane.marks[at + 1];
		else if (event.key === 'ArrowLeft') next = lane.marks[at - 1];
		else if (event.key === 'Home') next = lane.marks[0];
		else if (event.key === 'End') next = lane.marks[lane.marks.length - 1];
		else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			const step = event.key === 'ArrowDown' ? 1 : -1;
			for (let i = laneIndex + step; i >= 0 && i < laid.length && !next; i += step) {
				// The nearest mark along the axis in the next lane that has any.
				next = [...laid[i].marks].sort((a, b) => Math.abs(a.x - mark.x) - Math.abs(b.x - mark.x))[0];
			}
		} else return;
		event.preventDefault();
		if (!next) return;
		plotEl?.querySelector<HTMLElement>(`[data-mark="${next.node.id}"]`)?.focus();
	}

	const direction = (link: Link) => (link.direction === 'earlier' ? 'earlier passage' : 'echo');
	const percent = (x: number) => `${(x * 100).toFixed(3)}%`;
	const arc = (x: number, y: number) => {
		const x0 = originX * 1000;
		const y0 = ORIGIN_H / 2 + MARK / 2;
		const x1 = x * 1000;
		const mid = (y0 + y) / 2;
		return `M ${x0.toFixed(1)} ${y0} C ${x0.toFixed(1)} ${mid}, ${x1.toFixed(1)} ${mid}, ${x1.toFixed(1)} ${y}`;
	};
</script>

<div class="chart">
	<div class="scroll">
		<div class="inner">
			<div class="groups" aria-hidden="true">
				<span class="corner"></span>
				<div class="track">
					{#each axis.groups as group (group.label)}
						<span style:left={percent(group.start)} style:width={percent(group.width)} title={group.label}>
							{group.label}
						</span>
					{/each}
				</div>
			</div>

			<div class="body">
				<div class="labels" aria-hidden="true">
					<span style:height="{ORIGIN_H}px">Origin</span>
					{#each laid as lane (lane.kind.id)}
						<span style:height="{lane.height}px" class={lane.kind.css}>
							<i></i>{lane.kind.label}<small>{lane.marks.length}</small>
						</span>
					{/each}
				</div>

				<div class="plot" bind:this={plotEl} style:height="{height}px">
					<div class="books" aria-hidden="true">
						{#each axis.books as slot, i (slot.book.abbrev)}
							{#if i > 0}<i style:left={percent(slot.start)}></i>{/if}
						{/each}
						{#each axis.groups as group, i (group.label)}
							{#if i > 0}<i class="group" style:left={percent(group.start)}></i>{/if}
						{/each}
						{#each laid as lane (lane.kind.id)}
							<b style:top="{lane.top}px"></b>
						{/each}
					</div>

					<svg viewBox="0 0 1000 {height}" preserveAspectRatio="none" aria-hidden="true">
						{#each allMarks as { mark, lane } (mark.node.id)}
							<path
								d={arc(mark.x, markY(lane.top, mark.row))}
								class={lane.kind.css}
								class:lit={mark.node.id === previewId || mark.node.id === selectedId}
							/>
						{/each}
					</svg>

					<span
						class="node origin"
						style:left={percent(originX)}
						style:top="{ORIGIN_H / 2}px"
						title={nodeLabel(origin)}
					></span>

					{#each laid as lane, laneIndex (lane.kind.id)}
						<ul aria-label="{lane.kind.label}: {lane.marks.length}">
							{#each lane.marks as mark (mark.node.id)}
								<li>
									<button
										type="button"
										class="node {lane.kind.css}"
										data-mark={mark.node.id}
										style:left={percent(mark.x)}
										style:top="{markY(lane.top, mark.row)}px"
										tabindex={mark.node.id === tabId ? 0 : -1}
										aria-pressed={mark.node.id === selectedId}
										aria-label="{nodeLabel(mark.node)} — {lane.kind.label}, {direction(mark)}"
										onclick={() => onselect(mark.node.id)}
										onkeydown={(e) => move(e, laneIndex, mark)}
										onpointerenter={() => (hovered = mark.node.id)}
										onpointerleave={() => (hovered = hovered === mark.node.id ? null : hovered)}
										onfocus={() => (focused = mark.node.id)}
										onblur={() => (focused = focused === mark.node.id ? null : focused)}
									></button>
								</li>
							{/each}
						</ul>
					{/each}

					{#if preview}
						{@const kind = kindOf(preview.mark.kind)}
						<div
							class="preview {kind.css}"
							class:left={preview.mark.x > 0.62}
							class:above={preview.lane.top + preview.lane.height > height - 40 && laid.length > 2}
							style:left={percent(preview.mark.x)}
							style:top="{markY(preview.lane.top, preview.mark.row)}px"
						>
							<p class="head">
								<b>{nodeLabel(preview.mark.node)}</b><span><i></i>{kind.label}</span>
							</p>
							<p class="text">{preview.mark.node.text}</p>
						</div>
					{/if}
				</div>
			</div>

			<div class="ticks" aria-hidden="true">
				<span class="corner"></span>
				<div class="track">
					{#each ticks as tick (tick.name)}
						<span class:root={tick.root} style:left={percent(tick.x)}>{tick.name}</span>
					{/each}
				</div>
			</div>
		</div>
	</div>

	{#if order === 'canonical'}
		<p class="legend">Old Testament to the left, New Testament to the right. Each column is one book.</p>
	{:else}
		<p class="legend">Each column is one book, in the order of the era it is set in.</p>
	{/if}
</div>

<style>
	.chart {
		border-top: 1px solid var(--border-subtle);
		border-bottom: 1px solid var(--border-subtle);
		--labels: 10.5rem;
	}
	.scroll {
		overflow-x: auto;
	}
	.inner {
		min-width: 46rem;
	}
	.groups,
	.ticks,
	.body {
		display: grid;
		grid-template-columns: var(--labels) minmax(0, 1fr);
	}
	.track {
		position: relative;
		height: 1.75rem;
	}
	.groups .track span {
		position: absolute;
		top: 0;
		bottom: 0;
		display: flex;
		align-items: center;
		padding: 0 0.375rem;
		border-left: 1px solid var(--border-strong);
		overflow: hidden;
		font-size: 0.75rem;
		font-weight: 500;
		white-space: nowrap;
		text-overflow: ellipsis;
		color: var(--text-body);
	}
	.groups .track span:first-child {
		border-left: 0;
	}
	.ticks {
		border-top: 1px solid var(--border-subtle);
	}
	.ticks .track span {
		position: absolute;
		top: 0;
		bottom: 0;
		display: flex;
		align-items: center;
		transform: translateX(-50%);
		font-size: 0.75rem;
		white-space: nowrap;
		color: var(--text-secondary);
	}
	.ticks .track span.root {
		font-weight: 500;
		color: var(--accent-gold);
	}
	.body {
		border-top: 1px solid var(--border-subtle);
	}
	.labels span {
		display: flex;
		align-items: center;
		gap: 0.4375rem;
		padding: 0 0.875rem 0 0;
		border-top: 1px solid var(--border-subtle);
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.labels span:first-child {
		border-top: 0;
	}
	.labels i {
		flex: none;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 2px;
		background: var(--c);
	}
	.labels small {
		margin-inline-start: auto;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
	}
	.plot {
		position: relative;
		border-left: 1px solid var(--border-strong);
	}
	.books i {
		position: absolute;
		top: 0;
		bottom: 0;
		width: 1px;
		background: var(--border-subtle);
	}
	.books i.group {
		background: var(--border-strong);
	}
	.books b {
		position: absolute;
		left: 0;
		right: 0;
		height: 1px;
		background: var(--border-subtle);
	}
	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		pointer-events: none;
	}
	path {
		fill: none;
		stroke: var(--c);
		stroke-width: 1.25;
		stroke-opacity: 0.35;
		vector-effect: non-scaling-stroke;
		transition: stroke-opacity 0.15s var(--ease-out);
	}
	path.lit {
		stroke-opacity: 0.9;
		stroke-width: 1.75;
	}
	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.node {
		position: absolute;
		width: 0.875rem;
		height: 0.875rem;
		transform: translate(-50%, -50%);
		border-radius: 3px;
		border: 1px solid var(--c);
		background: color-mix(in srgb, var(--c) 62%, var(--bg-surface));
		box-shadow: inset 0 1px 0 var(--edge-light);
		transition:
			transform 0.15s var(--ease-out),
			box-shadow 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	/* A larger target than the mark itself, without changing how it looks. */
	button.node::after {
		content: '';
		position: absolute;
		inset: -0.375rem;
	}
	button.node:hover,
	button.node:focus-visible {
		background: var(--c);
		transform: translate(-50%, -50%) scale(1.2);
		z-index: 1;
	}
	button.node[aria-pressed='true'] {
		background: var(--c);
		box-shadow:
			0 0 0 3px color-mix(in srgb, var(--c) 28%, transparent),
			inset 0 1px 0 var(--edge-light);
		z-index: 1;
	}
	.node.origin {
		--c: var(--accent-gold);
		width: 1rem;
		height: 1rem;
		background: var(--accent-gold);
		box-shadow: 0 0 0 3px var(--gold-dim);
	}
	.preview {
		position: absolute;
		z-index: 3;
		width: 18rem;
		margin: 0.875rem 0 0 -0.75rem;
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--border-active);
		border-radius: 6px;
		background: var(--bg-raised);
		box-shadow: var(--shadow-ink, 0 8px 24px rgba(0, 0, 0, 0.5));
		pointer-events: none;
	}
	.preview.left {
		transform: translateX(-100%);
		margin-left: 0.75rem;
	}
	.preview.above {
		transform: translateY(-100%);
		margin-top: -0.875rem;
	}
	.preview.left.above {
		transform: translate(-100%, -100%);
	}
	.preview p {
		margin: 0;
	}
	.preview .head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.preview b {
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.preview i {
		display: inline-block;
		width: 0.5rem;
		height: 0.5rem;
		margin-inline-end: 0.375rem;
		border-radius: 2px;
		background: var(--c);
	}
	.preview .text {
		display: -webkit-box;
		margin-top: 0.25rem;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		font-family: var(--serif);
		font-size: 0.875rem;
		line-height: 1.5;
		color: var(--text-body);
	}
	.legend {
		margin: 0;
		padding: 0.375rem 0;
		border-top: 1px solid var(--border-subtle);
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	@media (prefers-reduced-motion: reduce) {
		.node,
		path {
			transition: none;
		}
	}
</style>
