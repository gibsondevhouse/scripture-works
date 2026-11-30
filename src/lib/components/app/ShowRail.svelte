<script lang="ts">
	import { workspace } from '#lib/stores/workspace.svelte.js';

	// Brings the folded sidebar back. It sits at the start of the workspace's top bar, which is shown
	// only while the sidebar is folded; on narrow screens, where the sidebar has no room, it is hidden.
</script>

<button
	type="button"
	class="show-rail"
	data-rail-expand
	onclick={() => workspace.setRail(true)}
	aria-label="Show sidebar"
	title="Show sidebar ([)"
>
	<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
		<rect x="2" y="2.5" width="12" height="11" rx="1.75" stroke="currentColor" stroke-width="1.25" />
		<path d="M6 2.5v11" stroke="currentColor" stroke-width="1.25" />
	</svg>
</button>

<style>
	/* Quiet until touched, like the sidebar's own collapse key. */
	.show-rail {
		flex: none;
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border: 1px solid transparent;
		border-radius: 7px;
		background: transparent;
		color: var(--text-secondary);
		cursor: pointer;
		transition:
			background-color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out),
			box-shadow 0.12s var(--ease-out);
	}
	.show-rail svg {
		width: 1rem;
		height: 1rem;
	}
	.show-rail:hover {
		background: var(--bg-hover);
		border-color: var(--border-subtle);
		color: var(--text-primary);
	}
	.show-rail:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.5);
	}
	@media (pointer: coarse) {
		.show-rail {
			width: 2.75rem;
			height: 2.75rem;
		}
	}
	@container workspace (max-width: 62rem) {
		.show-rail {
			display: none;
		}
	}
</style>
