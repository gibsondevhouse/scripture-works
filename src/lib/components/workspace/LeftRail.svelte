<script lang="ts">
	import Mark from '#lib/components/Mark.svelte';
	import { passages } from '#lib/data/passages.js';

	type View = 'reader' | 'plan' | 'echoes';

	let {
		view,
		passageId,
		onview,
		onpassage
	}: {
		view: View;
		passageId: string;
		onview: (view: View) => void;
		onpassage: (id: string) => void;
	} = $props();
</script>

<nav class="rail" aria-label="Workspace">
	<div class="brand">
		<Mark size={22} />
		<span>scripture<b>.works</b></span>
	</div>

	<ul class="views">
		<li>
			<button type="button" aria-current={view === 'reader' ? 'page' : undefined} onclick={() => onview('reader')}>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M2.5 3.5 8 5l5.500-1.500v8.500L8 13.500 2.500 12Z M8 5v8.500" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round" /></svg>
				Reader
			</button>
		</li>
		<li>
			<button type="button" aria-current={view === 'plan' ? 'page' : undefined} onclick={() => onview('plan')}>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><rect x="2.5" y="3.5" width="11" height="10" rx="1.5" stroke="currentColor" stroke-width="1.25" /><path d="M2.5 6.5h11M5.500 2v3M10.500 2v3" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" /></svg>
				Reading plan
			</button>
		</li>
		<li>
			<button type="button" aria-current={view === 'echoes' ? 'page' : undefined} onclick={() => onview('echoes')}>
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><circle cx="3.500" cy="8" r="1.500" stroke="currentColor" stroke-width="1.25" /><circle cx="12.500" cy="4" r="1.500" stroke="currentColor" stroke-width="1.25" /><circle cx="12.500" cy="12" r="1.500" stroke="currentColor" stroke-width="1.25" /><path d="M5 8c3 0 3-4 6-4M5 8c3 0 3 4 6 4" stroke="currentColor" stroke-width="1.25" /></svg>
				Echoes
			</button>
		</li>
	</ul>

	<p class="label">Sample passages</p>
	<ul class="passages">
		{#each passages as p (p.id)}
			<li>
				<button type="button" aria-current={view === 'reader' && passageId === p.id ? 'true' : undefined} onclick={() => onpassage(p.id)}>
					<span>{p.book} {p.chapter}</span>
					<small>{p.testament === 'OT' ? 'Hebrew' : 'Greek'}</small>
				</button>
			</li>
		{/each}
	</ul>

	<p class="foot">Four sample passages here. <a href="/app" data-sveltekit-reload>The reader</a> has all 66 books.</p>
</nav>

<style>
	.rail {
		display: flex;
		flex-direction: column;
		min-height: 0;
		padding: 0.875rem 0.625rem 0.875rem;
		background: var(--bg-surface);
		border-right: 1px solid var(--border-subtle);
	}
	.brand {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.125rem 0.5rem 0.875rem;
		font-size: 0.875rem;
		font-weight: 500;
		letter-spacing: -0.02em;
		color: var(--text-primary);
	}
	.brand b {
		font-weight: inherit;
		color: var(--accent-gold);
	}
	ul {
		display: grid;
		gap: 1px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	button {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		min-height: 2rem;
		padding: 0 0.5rem;
		border-radius: 6px;
		font-size: 0.8125rem;
		font-weight: 500;
		letter-spacing: -0.005em;
		color: var(--text-secondary);
		text-align: start;
		transition:
			color 0.15s var(--ease-out),
			background-color 0.15s var(--ease-out);
	}
	button:hover {
		color: var(--text-primary);
		background: var(--bg-hover);
	}
	button[aria-current] {
		color: var(--text-primary);
		background: var(--bg-hover);
		box-shadow: inset 0 1px 0 var(--edge-light);
	}
	svg {
		flex: none;
		width: 1rem;
		height: 1rem;
	}
	.views button[aria-current] svg {
		color: var(--accent-gold);
	}
	.label {
		margin: 1.125rem 0 0.375rem;
		padding: 0 0.5rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.passages button {
		justify-content: space-between;
		font-weight: 400;
	}
	.passages small {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.foot a {
		color: var(--gold-pale);
		text-underline-offset: 3px;
		text-decoration-color: var(--gold-line);
	}
	.foot a:hover {
		text-decoration-color: currentColor;
	}
	.foot {
		margin: auto 0 0;
		padding: 0.875rem 0.5rem 0;
		font-size: 0.75rem;
		line-height: 1.45;
		color: var(--text-secondary);
	}
	@media (pointer: coarse) {
		button {
			min-height: 2.75rem;
		}
	}
</style>
