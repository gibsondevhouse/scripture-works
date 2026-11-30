<script lang="ts">
	import { onMount } from 'svelte';

	// The one way into Go to, wherever it is offered (CC-002-05): a sunken field with its shortcut when
	// there is room for it, or a raised search key when there is not.
	let { onopen, compact = false }: { onopen: () => void; compact?: boolean } = $props();

	// The shortcut's modifier is known only in the browser; the server draws Ctrl.
	let mac = $state(false);
	onMount(() => {
		mac = /Mac|iPhone|iPad/.test(navigator.platform);
	});
</script>

<button
	type="button"
	class={compact ? 'key' : 'field'}
	onclick={onopen}
	aria-keyshortcuts={mac ? 'Meta+K' : 'Control+K'}
>
	<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
		<circle cx="7" cy="7" r="4.25" stroke="currentColor" stroke-width="1.25" /><path
			d="m10.25 10.25 3 3"
			stroke="currentColor"
			stroke-width="1.25"
			stroke-linecap="round"
		/>
	</svg>
	{#if compact}
		<span class="sr-only">Go to a passage or search</span>
	{:else}
		<span class="label">Go to<span class="sr-only"> a passage or search</span></span>
		<kbd aria-hidden="true">{mac ? '⌘' : 'Ctrl'} K</kbd>
	{/if}
</button>

<style>
	svg {
		flex: none;
		width: 1rem;
		height: 1rem;
	}
	/* Sunken, like everything you type into. */
	.field {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		min-height: 2rem;
		padding: 0 0.3125rem 0 0.5rem;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-input);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.45);
		font-size: 0.8125rem;
		color: var(--text-secondary);
		cursor: text;
		transition:
			border-color 0.15s var(--ease-out),
			color 0.15s var(--ease-out);
	}
	.field:hover {
		border-color: var(--border-active);
		color: var(--text-primary);
	}
	.field:active {
		box-shadow: inset 0 2px 3px rgba(0, 0, 0, 0.55);
	}
	.label {
		flex: 1;
		text-align: start;
	}
	kbd {
		padding: 0.0625rem 0.3125rem;
		border: 1px solid var(--border-strong);
		border-radius: 4px;
		background: var(--bg-raised);
		box-shadow: 0 1px 0 rgba(0, 0, 0, 0.6);
		font-family: var(--mono);
		font-size: 0.6875rem;
		line-height: 1.4;
		color: var(--text-secondary);
	}
	/* Raised, and set down when pressed. */
	.key {
		display: grid;
		place-items: center;
		width: 2.25rem;
		height: 2.25rem;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-raised);
		color: var(--text-body);
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 var(--edge-light);
		transition:
			color 0.15s var(--ease-out),
			border-color 0.15s var(--ease-out),
			transform 0.12s var(--ease-out),
			box-shadow 0.12s var(--ease-out);
	}
	.key:hover {
		color: var(--text-primary);
		border-color: var(--border-active);
	}
	.key:active {
		transform: translateY(1px);
		box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.5);
	}
	@media (pointer: coarse) {
		.field {
			min-height: 2.75rem;
		}
		.key {
			width: 2.75rem;
			height: 2.75rem;
		}
	}
</style>
