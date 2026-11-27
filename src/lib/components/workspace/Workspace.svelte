<script lang="ts">
	import LeftRail from './LeftRail.svelte';
	import Reader from '#lib/components/reader/Reader.svelte';
	import CompareStack from '#lib/components/reader/CompareStack.svelte';
	import PlanDashboard from '#lib/components/plans/PlanDashboard.svelte';
	import EchoesTimeline from '#lib/components/echoes/EchoesTimeline.svelte';
	import { passages, type TextId } from '#lib/data/passages.js';
	import { englishTexts, originalFor } from '#lib/data/texts.js';

	type View = 'reader' | 'plan' | 'echoes';

	let { embedded = false }: { embedded?: boolean } = $props();

	let view = $state<View>('reader');
	let passageId = $state('isa-40');
	let panes = $state<TextId[]>(['bsb', 'wlc']);
	let selected = $state(3);

	const passage = $derived(passages.find((p) => p.id === passageId) ?? passages[0]);
	const base = $derived(panes.find((id) => englishTexts.includes(id)) ?? 'bsb');
	const views: { id: View; label: string }[] = [
		{ id: 'reader', label: 'Reader' },
		{ id: 'plan', label: 'Reading plan' },
		{ id: 'echoes', label: 'Echoes' }
	];

	function openPassage(id: string) {
		const next = passages.find((p) => p.id === id);
		if (!next) return;
		const original = originalFor(next.testament);
		// Keep the reader's columns, swapping Hebrew for Greek (or back) when the testament changes.
		panes = panes.map((text) => (text === 'wlc' || text === 'tr' ? original : text));
		passageId = id;
		selected = next.from;
		view = 'reader';
	}
</script>

<div class="frame" class:embedded>
	<div class="ws" class:with-drawer={view === 'reader'}>
		<div class="rail">
			<LeftRail {view} {passageId} onview={(v) => (view = v)} onpassage={openPassage} />
		</div>

		<!-- Shown in place of the rail when there is no room for it. -->
		<div class="compact">
			<div class="switch" role="group" aria-label="View">
				{#each views as v (v.id)}
					<button type="button" aria-pressed={view === v.id} onclick={() => (view = v.id)}>{v.label}</button>
				{/each}
			</div>
			{#if view === 'reader'}
				<label>
					<span class="sr-only">Passage</span>
					<select value={passageId} onchange={(e) => openPassage(e.currentTarget.value)}>
						{#each passages as p (p.id)}
							<option value={p.id}>{p.book} {p.chapter}</option>
						{/each}
					</select>
				</label>
			{/if}
		</div>

		<div class="canvas">
			{#if view === 'reader'}
				<Reader {passage} bind:panes bind:selected>
					{#snippet detail()}
						<CompareStack {passage} verse={selected} {base} omit={panes} />
					{/snippet}
				</Reader>
			{:else if view === 'plan'}
				<PlanDashboard />
			{:else}
				<EchoesTimeline />
			{/if}
		</div>

		{#if view === 'reader'}
			<aside class="drawer" aria-labelledby="compare-title">
				<h2 class="title" id="compare-title">Compare</h2>
				<div class="panel">
					<CompareStack {passage} verse={selected} {base} />
				</div>
			</aside>
		{/if}
	</div>
</div>

<style>
	.frame {
		height: 100dvh;
		min-height: 30rem;
		container: workspace / inline-size;
	}
	.frame.embedded {
		height: 35rem;
		min-height: 0;
	}
	.ws {
		display: grid;
		grid-template-columns: 13.5rem minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
		height: 100%;
		background: var(--bg-canvas);
	}
	.ws.with-drawer {
		grid-template-columns: 13.5rem minmax(0, 1fr) 20rem;
	}
	.rail,
	.canvas,
	.drawer {
		min-width: 0;
		min-height: 0;
	}
	.rail {
		display: grid;
	}
	.compact {
		display: none;
	}
	.canvas {
		overflow: hidden;
	}
	.drawer {
		display: flex;
		flex-direction: column;
		background: var(--bg-surface);
		border-left: 1px solid var(--border-subtle);
	}
	.title {
		display: flex;
		align-items: center;
		min-height: 3rem;
		margin: 0;
		padding: 0 0.875rem;
		border-bottom: 1px solid var(--border-subtle);
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	.panel {
		flex: 1;
		min-height: 0;
		overflow: auto;
		padding: 0.875rem 0.875rem 2.25rem;
		/* Text fades out at the lower edge instead of being cut mid-line. */
		mask-image: linear-gradient(to bottom, #000 calc(100% - 2.25rem), transparent);
	}

	.switch {
		display: inline-flex;
		padding: 2px;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
	}
	.switch button {
		min-height: 1.75rem;
		padding: 0 0.625rem;
		border-radius: 5px;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-secondary);
		white-space: nowrap;
	}
	.switch button[aria-pressed='true'] {
		background: var(--bg-hover);
		color: var(--text-primary);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
	}
	.compact select {
		min-height: 1.75rem;
		padding: 0 0.5rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
		font-size: 0.8125rem;
		color: var(--text-primary);
	}

	/* Narrower containers: the rail folds into a compact switcher. */
	@container workspace (max-width: 62rem) {
		.ws,
		.ws.with-drawer {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr);
		}
		.ws.with-drawer {
			grid-template-columns: minmax(0, 1fr) 18rem;
		}
		.rail {
			display: none;
		}
		.compact {
			grid-column: 1 / -1;
			display: flex;
			align-items: center;
			justify-content: space-between;
			flex-wrap: wrap;
			gap: 0.5rem;
			padding: 0.5rem 0.75rem;
			background: var(--bg-surface);
			border-bottom: 1px solid var(--border-subtle);
		}
	}
	/* Narrowest: the side panel goes, and Compare opens under the chosen verse inside the reader. */
	@container workspace (max-width: 44rem) {
		.ws.with-drawer {
			grid-template-columns: minmax(0, 1fr);
			grid-template-rows: auto minmax(0, 1fr);
		}
		.drawer {
			display: none;
		}
	}
	/* On a phone the embedded workspace is one bounded scroller: reader first, Compare beneath it. */
	@media (max-width: 44rem) {
		.frame.embedded {
			height: 42rem;
			--reader-overflow: visible;
			--reader-mask: none;
		}
		.frame.embedded .ws,
		.frame.embedded .ws.with-drawer {
			display: block;
			height: 100%;
			overflow: auto;
			mask-image: linear-gradient(to bottom, #000 calc(100% - 2.5rem), transparent);
		}
		.frame.embedded .compact {
			position: sticky;
			top: 0;
			z-index: 2;
		}
		.frame.embedded .canvas {
			overflow: visible;
			padding-bottom: 2rem;
		}
	}
	@media (pointer: coarse) {
		.switch button,
		.compact select {
			min-height: 2.75rem;
		}
	}
</style>
