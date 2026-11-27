<script lang="ts">
	let { label = 'Encrypted note (locked on this device)' }: { label?: string } = $props();
</script>

<span class="locked-placeholder" aria-label={label}>
	<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
		<rect x="3.5" y="7" width="9" height="6.5" rx="1.25" stroke="currentColor" stroke-width="1.2" />
		<path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" stroke-width="1.2" />
	</svg>
	<span>{label}</span>
</span>

<style>
	.locked-placeholder {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		font-size: 0.8125rem;
		color: var(--text-secondary);
		font-style: italic;
	}
	svg {
		width: 0.875rem;
		height: 0.875rem;
		flex: none;
	}
</style>
