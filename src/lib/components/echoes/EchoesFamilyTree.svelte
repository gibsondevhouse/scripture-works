<script lang="ts">
	import { untrack } from 'svelte';
	import { buildTree, CHILD_LIMIT, nodeLabel, type Branch, type Shown } from '#lib/echoes/model.js';
	import {
		centreOn,
		fitView,
		layoutTree,
		zoomAt,
		type Orientation,
		type TreeShape,
		type View
	} from '#lib/echoes/tree-layout.js';
	import type { Relationship } from '#lib/server/bible.js';
	import type { Lineage, LineageNode } from '#lib/server/echoes/lineage-service.js';
	import EchoNodeCard from './EchoNodeCard.svelte';

	let {
		lineage,
		shown,
		selectedId,
		onselect,
		onreroot,
		onread
	}: {
		lineage: Lineage;
		shown: Shown;
		selectedId: string | null;
		onselect: (id: string) => void;
		onreroot: (node: LineageNode) => void;
		onread: (node: LineageNode) => void;
	} = $props();

	let orientation = $state<Orientation>('top-down');
	let open = $state<Set<string>>(new Set());
	let all = $state(false);
	let view = $state<View>({ x: 0, y: 0, zoom: 1 });
	let width = $state(0);
	let height = $state(0);
	let viewportEl = $state<HTMLElement>();
	let said = $state('');

	// A new root starts folded.
	$effect(() => {
		void lineage.root;
		open = new Set();
		all = false;
	});

	const tree = $derived(buildTree(lineage, { shown, open, limit: CHILD_LIMIT, all }));
	const shape = (b: Branch): TreeShape => ({ id: b.node.id, children: b.children.map(shape) });
	const layout = $derived(
		tree
			? layoutTree(
					shape(tree.root),
					orientation,
					tree.origins.map((o) => o.node.id)
				)
			: null
	);

	interface Card {
		node: LineageNode;
		kind?: Relationship;
		role: 'root' | 'echo' | 'origin';
		canOpen: boolean;
		hidden: number;
	}
	const cards = $derived.by(() => {
		if (!tree) return new Map<string, Card>();
		const walk = (b: Branch, role: Card['role']): [string, Card][] => [
			[b.node.id, { node: b.node, kind: b.kind, role, canOpen: b.canOpen, hidden: b.hidden }],
			...b.children.flatMap((child) => walk(child, 'echo'))
		];
		const origins = tree.origins.map((o): [string, Card] => [
			o.node.id,
			{ node: o.node, kind: o.kind, role: 'origin', canOpen: false, hidden: 0 }
		]);
		return new Map([...walk(tree.root, 'root'), ...origins]);
	});
	const kindCss = (id: string) => {
		const kind = cards.get(id)?.kind;
		return kind === 'direct_quote'
			? 'quote'
			: kind === 'allusion'
				? 'allusion'
				: kind === 'fulfillment'
					? 'fulfillment'
					: 'parallel';
	};

	function fit() {
		if (layout && width && height) view = fitView(layout, { width, height });
	}
	/** A first view that can be read: the whole tree if it fits at a legible size, else the root and what is near it. */
	function home() {
		if (!layout || !width || !height) return;
		const whole = fitView(layout, { width, height });
		const root = layout.boxes.find((b) => b.id === lineage.root);
		if (whole.zoom >= 0.6 || !root) {
			view = whole;
			return;
		}
		const zoom = 0.6;
		const near = centreOn(root, { ...whole, zoom }, { width, height });
		// Along the axis the generations run on, show all of them when they fit.
		const fits = (size: number, room: number) => (size * zoom <= room ? (room - size * zoom) / 2 : null);
		view = {
			zoom,
			x: (orientation === 'left-to-right' ? fits(layout.width, width) : null) ?? near.x,
			y: (orientation === 'top-down' ? fits(layout.height, height) : null) ?? near.y
		};
	}
	// Fit when there is a new tree to show: a new root, a turn of the layout, or first sight of the canvas.
	$effect(() => {
		void lineage.root;
		void orientation;
		if (!width || !height) return;
		untrack(home);
	});

	// Opening a branch keeps the card that was opened where it is on screen.
	function toggle(id: string) {
		const before = layout?.boxes.find((b) => b.id === id);
		const next = new Set(open.has(id) ? [...open].filter((other) => other !== id) : [...open, id]);
		open = next;
		const after = layout?.boxes.find((b) => b.id === id);
		if (before && after) {
			view = {
				...view,
				x: view.x + (before.x - after.x) * view.zoom,
				y: view.y + (before.y - after.y) * view.zoom
			};
		}
		const label = nodeLabel(cards.get(id)!.node);
		said = next.has(id) ? `Echoes of ${label} shown.` : `Echoes of ${label} hidden.`;
	}

	function zoomBy(factor: number) {
		view = zoomAt(view, factor, { x: width / 2, y: height / 2 });
	}

	// Drag to pan. A drag that started on a card must not also count as a click on it.
	let drag: { id: number; x: number; y: number; moved: boolean } | null = null;
	let swallowClick = false;
	function down(event: PointerEvent) {
		if (event.button !== 0) return;
		drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
	}
	function moveBy(event: PointerEvent) {
		if (!drag || drag.id !== event.pointerId) return;
		const dx = event.clientX - drag.x;
		const dy = event.clientY - drag.y;
		if (!drag.moved) {
			if (Math.hypot(dx, dy) < 4) return;
			drag.moved = true;
			viewportEl?.setPointerCapture(event.pointerId);
		}
		drag.x = event.clientX;
		drag.y = event.clientY;
		view = { ...view, x: view.x + dx, y: view.y + dy };
	}
	function up(event: PointerEvent) {
		if (!drag || drag.id !== event.pointerId) return;
		swallowClick = drag.moved;
		drag = null;
		if (swallowClick) setTimeout(() => (swallowClick = false));
	}

	// The wheel zooms about the pointer. Registered by hand so the page behind does not scroll too.
	$effect(() => {
		const el = viewportEl;
		if (!el) return;
		const wheel = (event: WheelEvent) => {
			event.preventDefault();
			const rect = el.getBoundingClientRect();
			const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
			view = zoomAt(view, Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.0015)), point);
		};
		el.addEventListener('wheel', wheel, { passive: false });
		return () => el.removeEventListener('wheel', wheel);
	});

	function keys(event: KeyboardEvent) {
		if (event.target !== viewportEl || event.metaKey || event.ctrlKey || event.altKey) return;
		const step = 80;
		if (event.key === 'ArrowLeft') view = { ...view, x: view.x + step };
		else if (event.key === 'ArrowRight') view = { ...view, x: view.x - step };
		else if (event.key === 'ArrowUp') view = { ...view, y: view.y + step };
		else if (event.key === 'ArrowDown') view = { ...view, y: view.y - step };
		else if (event.key === '+' || event.key === '=') zoomBy(1.25);
		else if (event.key === '-') zoomBy(0.8);
		else if (event.key === '0') fit();
		else return;
		event.preventDefault();
	}

	// A card that takes focus off screen (by Tab) is brought into view.
	function reveal(event: FocusEvent) {
		const card = (event.target as HTMLElement).closest<HTMLElement>('[data-card]');
		const box = card && layout?.boxes.find((b) => b.id === card.dataset.card);
		if (!box) return;
		const left = view.x + box.x * view.zoom;
		const top = view.y + box.y * view.zoom;
		const inside =
			left >= 0 && top >= 0 && left + 260 * view.zoom <= width && top + 128 * view.zoom <= height;
		if (!inside) view = centreOn(box, view, { width, height });
	}

	const percent = $derived(Math.round(view.zoom * 100));
</script>

<div class="tree">
	<div class="tools">
		<div class="seg" role="group" aria-label="Layout">
			<button
				type="button"
				aria-pressed={orientation === 'top-down'}
				onclick={() => (orientation = 'top-down')}
			>
				Top down
			</button>
			<button
				type="button"
				aria-pressed={orientation === 'left-to-right'}
				onclick={() => (orientation = 'left-to-right')}
			>
				Left to right
			</button>
		</div>
		{#if tree && (tree.more > 0 || all)}
			<button type="button" class="plain" aria-pressed={all} onclick={() => (all = !all)}>
				{all
					? `Show the ${CHILD_LIMIT} strongest`
					: `Show all ${tree.root.children.length + tree.more} echoes`}
			</button>
		{/if}
		<div class="zoom" role="group" aria-label="Zoom">
			<button type="button" onclick={() => zoomBy(0.8)} aria-label="Zoom out">−</button>
			<span aria-hidden="true">{percent}%</span>
			<button type="button" onclick={() => zoomBy(1.25)} aria-label="Zoom in">+</button>
			<button type="button" class="fit" onclick={fit}>Fit to screen</button>
		</div>
	</div>

	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<div
		class="viewport"
		class:top-down={orientation === 'top-down'}
		bind:this={viewportEl}
		bind:clientWidth={width}
		bind:clientHeight={height}
		role="group"
		tabindex="0"
		aria-label="Family tree of {nodeLabel(
			lineage.nodes[0]
		)}. Arrow keys move the canvas, plus and minus zoom, zero fits it to the screen."
		style:background-position="{view.x}px {view.y}px"
		style:background-size="{24 * view.zoom}px {24 * view.zoom}px"
		onpointerdown={down}
		onpointermove={moveBy}
		onpointerup={up}
		onpointercancel={up}
		onclickcapture={(e) => {
			if (swallowClick) {
				e.stopPropagation();
				e.preventDefault();
			}
		}}
		onkeydown={keys}
		onfocusin={reveal}
	>
		{#if layout && tree}
			<div
				class="layer"
				style:width="{layout.width}px"
				style:height="{layout.height}px"
				style:transform="translate3d({view.x}px, {view.y}px, 0) scale({view.zoom})"
			>
				<svg width={layout.width} height={layout.height} aria-hidden="true">
					{#each layout.connectors as c (`${c.from}>${c.to}`)}
						<path
							d={c.path}
							class={c.to === lineage.root ? kindCss(c.from) : kindCss(c.to)}
							class:lit={selectedId === c.to || selectedId === c.from}
						/>
					{/each}
				</svg>
				{#each layout.boxes as box (box.id)}
					{@const card = cards.get(box.id)}
					{#if card}
						<EchoNodeCard
							node={card.node}
							kind={card.kind}
							role={card.role}
							x={box.x}
							y={box.y}
							selected={selectedId === box.id}
							open={open.has(box.id)}
							canOpen={card.canOpen}
							hidden={card.hidden}
							onselect={() => onselect(box.id)}
							onreroot={() => onreroot(card.node)}
							ontoggle={() => toggle(box.id)}
							onread={() => onread(card.node)}
						/>
					{/if}
				{/each}
			</div>
		{/if}
	</div>
	<p class="sr-only" role="status">{said}</p>
	<p class="legend">
		Drag to move, scroll to zoom. Open a passage's count to see its own echoes; re-root to follow it further.
		Double-click a card to read it.
	</p>
</div>

<style>
	.tree {
		display: flex;
		flex-direction: column;
		min-height: 0;
		border-top: 1px solid var(--border-subtle);
	}
	.tools {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem 1rem;
		padding: 0.5rem 0;
	}
	.seg,
	.zoom {
		display: inline-flex;
		align-items: center;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
	}
	.zoom {
		margin-inline-start: auto;
	}
	.seg button,
	.zoom button {
		min-width: 1.75rem;
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border-radius: 3px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.seg button:hover,
	.zoom button:hover {
		color: var(--text-primary);
		background: var(--bg-hover);
	}
	.seg button[aria-pressed='true'] {
		color: var(--text-primary);
		background: var(--bg-hover);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	.zoom span {
		min-width: 3rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		text-align: center;
		color: var(--text-secondary);
	}
	.zoom .fit {
		margin-inline-start: 0.25rem;
	}
	.plain {
		min-height: 1.75rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-body);
		text-decoration: underline;
		text-decoration-color: var(--border-active);
		text-underline-offset: 0.2em;
	}
	.plain:hover {
		color: var(--text-primary);
	}
	.viewport {
		position: relative;
		height: clamp(22rem, 62vh, 44rem);
		overflow: hidden;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background-color: var(--bg-canvas);
		background-image: radial-gradient(rgba(255, 255, 255, 0.08) 1px, transparent 1px);
		cursor: grab;
		touch-action: none;
		user-select: none;
	}
	.viewport:active {
		cursor: grabbing;
	}
	.layer {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: 0 0;
	}
	svg {
		position: absolute;
		inset: 0;
		overflow: visible;
		pointer-events: none;
	}
	path {
		fill: none;
		stroke: var(--c);
		stroke-width: 1.5;
		stroke-opacity: 0.4;
	}
	path.lit {
		stroke-opacity: 0.95;
		stroke-width: 2;
	}
	.legend {
		margin: 0;
		padding: 0.375rem 0;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	@media (pointer: coarse) {
		.seg button,
		.zoom button,
		.plain {
			min-height: 2.75rem;
			min-width: 2.75rem;
		}
	}
</style>
