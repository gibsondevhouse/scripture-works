<script lang="ts">
	import { KINDS, type AxisOrder, type Shown } from '#lib/echoes/model.js';
	import type { Relationship } from '#lib/server/bible.js';

	export type EchoView = 'timeline' | 'tree';

	let {
		view,
		order,
		shown,
		label,
		counts,
		onview,
		onorder,
		ontoggle,
		onroot
	}: {
		view: EchoView;
		order: AxisOrder;
		shown: Shown;
		/** The chosen verse, e.g. "Isaiah 40:3". */
		label: string;
		/** How many direct links of each kind the chosen verse has. */
		counts: Record<Relationship, number>;
		onview: (view: EchoView) => void;
		onorder: (order: AxisOrder) => void;
		ontoggle: (kind: Relationship) => void;
		/** Asked to move to the verse typed; answers false when it is not a verse. */
		onroot: (reference: string) => boolean;
	} = $props();

	let editing = $state(false);
	let draft = $state('');
	let refused = $state(false);
	let inputEl = $state<HTMLInputElement>();
	let pillEl = $state<HTMLButtonElement>();

	function edit() {
		draft = '';
		refused = false;
		editing = true;
		queueMicrotask(() => inputEl?.focus());
	}
	function close(refocus: boolean) {
		editing = false;
		if (refocus) queueMicrotask(() => pillEl?.focus());
	}
	function submit(event: SubmitEvent) {
		event.preventDefault();
		if (!draft.trim()) return close(true);
		if (onroot(draft)) close(true);
		else refused = true;
	}
</script>

<header class="bar">
	<div class="views" role="group" aria-label="View">
		<button type="button" aria-pressed={view === 'timeline'} onclick={() => onview('timeline')}>
			Timeline
		</button>
		<button type="button" aria-pressed={view === 'tree'} onclick={() => onview('tree')}>Family tree</button>
	</div>

	<div class="origin">
		{#if editing}
			<form onsubmit={submit}>
				<label class="sr-only" for="echo-origin">Trace another verse</label>
				<input
					id="echo-origin"
					bind:this={inputEl}
					bind:value={draft}
					type="text"
					autocomplete="off"
					spellcheck="false"
					placeholder="John 3:16"
					aria-invalid={refused}
					aria-describedby={refused ? 'echo-origin-error' : undefined}
					oninput={() => (refused = false)}
					onkeydown={(e) => {
						if (e.key === 'Escape') {
							e.stopPropagation();
							close(true);
						}
					}}
					onblur={() => {
						if (!refused) close(false);
					}}
				/>
				{#if refused}<p id="echo-origin-error" class="error" role="alert">
						Type a verse, such as John 3:16.
					</p>{/if}
			</form>
		{:else}
			<button type="button" class="pill" bind:this={pillEl} onclick={edit} title="Trace another verse">
				<span>Origin</span><b>{label}</b>
			</button>
		{/if}
	</div>

	{#if view === 'timeline'}
		<div class="views order" role="group" aria-label="Order of the books">
			<button type="button" aria-pressed={order === 'canonical'} onclick={() => onorder('canonical')}>
				Canonical
			</button>
			<button type="button" aria-pressed={order === 'chronological'} onclick={() => onorder('chronological')}>
				Chronological
			</button>
		</div>
	{/if}

	<div class="filters" role="group" aria-label="Show relationships">
		{#each KINDS as kind (kind.id)}
			<button
				type="button"
				class="chip {kind.css}"
				aria-pressed={shown[kind.id]}
				onclick={() => ontoggle(kind.id)}
			>
				<i aria-hidden="true"></i>{kind.label}<span class="count">{counts[kind.id]}</span>
			</button>
		{/each}
	</div>
</header>

<style>
	.bar {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.625rem 1rem;
		min-height: 3rem;
		padding: 0.625rem 0;
	}
	.views {
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
	}
	.views button {
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border-radius: 3px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	.views button:hover {
		color: var(--text-primary);
	}
	.views button[aria-pressed='true'] {
		color: var(--text-primary);
		background: var(--bg-hover);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	.origin {
		position: relative;
		margin-inline-end: auto;
	}
	.pill {
		display: inline-flex;
		align-items: baseline;
		gap: 0.375rem;
		min-height: 1.75rem;
		padding: 0 0.375rem;
		border-radius: 6px;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.pill:hover {
		background: var(--bg-hover);
	}
	.pill b {
		font-family: var(--serif);
		font-size: 1.1875rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	input {
		width: 12rem;
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border: 1px solid var(--border-active);
		border-radius: 6px;
		background: var(--bg-input);
		font-size: 0.875rem;
		color: var(--text-primary);
	}
	input[aria-invalid='true'] {
		border-color: var(--status-error);
	}
	.error {
		position: absolute;
		top: 100%;
		left: 0;
		z-index: 2;
		margin: 0.25rem 0 0;
		padding: 0.25rem 0.5rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-raised);
		font-size: 0.75rem;
		white-space: nowrap;
		color: var(--status-error);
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
	.chip .count {
		font-variant-numeric: tabular-nums;
		color: var(--text-secondary);
	}
	.chip[aria-pressed='true'] {
		color: var(--text-primary);
		background: var(--bg-hover);
		border-color: var(--border-active);
	}
	.chip[aria-pressed='true'] i {
		background: var(--c);
	}
	@media (pointer: coarse) {
		.chip,
		.views button,
		.pill,
		input {
			min-height: 2.75rem;
		}
	}
</style>
