<script lang="ts">
	// The small Gemini pill in the workspace frame (Subphase 5.1): green when the reader's key is
	// verified, amber otherwise. It opens Settings.
	import { gemini } from '#lib/stores/gemini.svelte.js';

	let { compact = false }: { compact?: boolean } = $props();

	$effect(() => gemini.init());

	const label = $derived(
		!gemini.ready
			? 'Gemini'
			: gemini.status === 'verified'
				? 'Gemini active'
				: gemini.status === 'verifying'
					? 'Checking key…'
					: gemini.status === 'missing'
						? 'Gemini: no key'
						: 'Gemini: key not verified'
	);
</script>

<button
	type="button"
	class="pill"
	class:compact
	class:on={gemini.ready && gemini.status === 'verified'}
	onclick={() => (gemini.settingsOpen = true)}
	title="Settings (⌘,)"
>
	<i aria-hidden="true"></i>
	<span class:sr-only={compact}>{label}</span>
	<span class="sr-only">. Open settings</span>
</button>

<style>
	.pill {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		width: 100%;
		min-height: 2rem;
		padding: 0 0.625rem;
		border-radius: 6px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
		text-align: start;
	}
	.pill:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.pill.compact {
		justify-content: center;
		width: 2rem;
		padding: 0;
	}
	i {
		flex: none;
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: var(--status-revisit);
	}
	.on i {
		background: var(--status-done);
	}
	@media (pointer: coarse) {
		.pill {
			min-height: 2.75rem;
		}
		.pill.compact {
			width: 2.75rem;
		}
	}
</style>
