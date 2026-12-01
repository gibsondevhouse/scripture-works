<script lang="ts">
	import { bookByAbbrev, placeHref } from '#lib/bible.js';
	import { kindOf, nodeLabel } from '#lib/echoes/model.js';
	import type { Relationship } from '#lib/server/bible.js';
	import type { LineageNode } from '#lib/server/echoes/lineage-service.js';
	import { CARD_HEIGHT, CARD_WIDTH } from '#lib/echoes/tree-layout.js';

	let {
		node,
		kind,
		role,
		x,
		y,
		selected,
		open = false,
		canOpen = false,
		hidden = 0,
		onselect,
		onreroot,
		ontoggle,
		onread
	}: {
		node: LineageNode;
		/** How this passage uses the one it hangs from. */
		kind?: Relationship;
		role: 'root' | 'echo' | 'origin';
		x: number;
		y: number;
		selected: boolean;
		/** Whether this passage's own echoes are drawn below it. */
		open?: boolean;
		canOpen?: boolean;
		/** Echoes of this passage that are not drawn. */
		hidden?: number;
		onselect: () => void;
		onreroot: () => void;
		ontoggle: () => void;
		/** Double-click: go to the verse in the reader. */
		onread: () => void;
	} = $props();

	const label = $derived(nodeLabel(node));
	const badge = $derived(
		role === 'root' ? null : role === 'origin' ? { ...kindOf(kind!), badge: 'Earlier' } : kindOf(kind!)
	);
	const href = $derived.by(() => {
		const book = bookByAbbrev(node.book);
		return book ? placeHref({ book, chapter: node.chapter, verse: node.verse }) : '/app';
	});
	const script = $derived(
		node.textId === 'wlc' ? { lang: 'he', dir: 'rtl' as const } : node.textId === 'tr' ? { lang: 'grc' } : {}
	);
	const echoes = $derived(
		node.childCount === 0 ? 'No echoes' : node.childCount === 1 ? '1 echo' : `${node.childCount} echoes`
	);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div
	class="card {badge?.css ?? ''} {node.textId}"
	class:root={role === 'root'}
	class:selected
	data-card={node.id}
	style:width="{CARD_WIDTH}px"
	style:height="{CARD_HEIGHT}px"
	style:transform="translate3d({x}px, {y}px, 0)"
	onclick={onselect}
	ondblclick={onread}
>
	<p class="head">
		<button
			type="button"
			class="ref"
			aria-pressed={selected}
			aria-label="{label}{badge ? `, ${badge.badge}` : ', origin'}. Compare"
			onclick={(e) => {
				e.stopPropagation();
				onselect();
			}}
		>
			{label}
		</button>
		{#if badge}<span class="badge"><i aria-hidden="true"></i>{badge.badge}</span>{:else}<span
				class="badge origin"
			>
				Origin
			</span>{/if}
	</p>
	<p class="text" {...script}>{node.text}</p>
	<p class="foot">
		{#if canOpen}
			<button
				type="button"
				class="count"
				aria-expanded={open}
				aria-label="{open ? 'Hide' : 'Show'} the echoes of {label}"
				onclick={(e) => {
					e.stopPropagation();
					ontoggle();
				}}
			>
				<span class="caret" aria-hidden="true">{open ? '−' : '+'}</span>{echoes}
			</button>
		{:else}
			<span class="count">
				{echoes}{#if hidden > 0 && role === 'root'}, {hidden} not drawn{/if}
			</span>
		{/if}
		<span class="acts">
			{#if role !== 'root'}
				<button
					type="button"
					onclick={(e) => {
						e.stopPropagation();
						onreroot();
					}}
					aria-label="Re-root the tree on {label}"
				>
					Re-root
				</button>
			{/if}
			<a {href} onclick={(e) => e.stopPropagation()} aria-label="Read {label}">Read</a>
		</span>
	</p>
</div>

<style>
	.card {
		position: absolute;
		top: 0;
		left: 0;
		display: flex;
		flex-direction: column;
		gap: 0.375rem;
		padding: 0.625rem 0.75rem 0.5rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-surface);
		box-shadow: inset 0 1px 0 var(--edge-light);
		cursor: default;
		transition:
			transform 0.35s var(--ease-out),
			border-color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.card:hover {
		border-color: var(--border-active);
	}
	.card.selected {
		border-color: var(--c, var(--accent-gold));
		background: var(--bg-raised);
	}
	.card.root {
		--c: var(--accent-gold);
		/* The gold bar is drawn inside the card, so it follows the rounded corners. */
		box-shadow:
			inset 0 2px 0 var(--accent-gold),
			inset 0 1px 0 var(--edge-light);
	}
	p {
		margin: 0;
	}
	.head,
	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		min-width: 0;
	}
	.ref {
		min-width: 0;
		overflow: hidden;
		font-size: 0.8125rem;
		font-weight: 500;
		white-space: nowrap;
		text-overflow: ellipsis;
		color: var(--text-primary);
	}
	.badge {
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.badge.origin {
		color: var(--accent-gold);
	}
	.badge i {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 2px;
		background: var(--c);
	}
	.text {
		display: -webkit-box;
		flex: 1;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-family: var(--serif);
		font-size: 0.875rem;
		line-height: 1.45;
		color: var(--text-body);
	}
	.wlc .text {
		font-family: var(--hebrew);
	}
	.tr .text {
		font-family: var(--greek);
	}
	.foot {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.count {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 1.5rem;
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
	}
	button.count:hover {
		color: var(--text-primary);
	}
	.caret {
		display: inline-grid;
		place-items: center;
		width: 1rem;
		height: 1rem;
		border: 1px solid var(--border-strong);
		border-radius: 3px;
		line-height: 1;
	}
	.acts {
		display: inline-flex;
		gap: 0.75rem;
	}
	.acts button,
	.acts a {
		display: inline-flex;
		align-items: center;
		min-height: 1.5rem;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-body);
	}
	.acts button:hover,
	.acts a:hover {
		color: var(--gold-pale);
	}
	@media (prefers-reduced-motion: reduce) {
		.card {
			transition: none;
		}
	}
</style>
