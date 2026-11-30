<script lang="ts">
	import type { Snippet } from 'svelte';
	import SetPassphrasePanel from '#lib/components/vault/SetPassphrasePanel.svelte';
	import UnlockPanel from '#lib/components/vault/UnlockPanel.svelte';
	import { vault } from '#lib/stores/vault.svelte.js';

	// Plan names are encrypted with the notes key, so naming one needs the vault open. Instead of
	// sending the reader to the notes panel, unlock (or set it up) right here, then show `children`.
	// `oncancel` gives the reader a way back out of whatever opened the gate (renaming, say).
	let { children, locked, oncancel }: { children: Snippet; locked: Snippet; oncancel?: () => void } =
		$props();

	function notNow() {
		open = false;
		oncancel?.();
	}

	let open = $state(false);
</script>

{#if vault.status === 'unlocked'}
	{@render children()}
{:else if vault.status === 'error'}
	<div class="gate">
		<p role="alert">
			Your notes key could not be checked right now.
			<button type="button" class="plink" onclick={() => vault.retry()}>Try again</button>
		</p>
	</div>
{:else if vault.status === 'locked' || vault.status === 'no-key'}
	<div class="gate">
		<p>
			{@render locked()}
			{#if !open}
				<button type="button" class="plink" onclick={() => (open = true)}>
					{vault.status === 'locked' ? 'Unlock your notes' : 'Set up private notes'}
				</button>
			{/if}
		</p>
		{#if open}
			{#if vault.status === 'locked'}
				<UnlockPanel onunlocked={() => (open = false)} />
			{:else}
				<SetPassphrasePanel oncomplete={() => (open = false)} />
			{/if}
		{/if}
		{#if open || oncancel}
			<button type="button" class="plink cancel" onclick={notNow}>Not now</button>
		{/if}
	</div>
{/if}

<style>
	.gate {
		display: grid;
		gap: 0.625rem;
		justify-items: stretch;
	}
	p {
		margin: 0;
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--text-secondary);
	}
	p :global(b) {
		font-weight: 500;
		color: var(--text-primary);
	}
	.cancel {
		justify-self: start;
		color: var(--text-secondary);
	}
</style>
