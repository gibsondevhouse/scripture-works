<script lang="ts">
	import { MIN_PASSPHRASE_LENGTH } from '#lib/crypto/keys.js';
	import { vault } from '#lib/stores/vault.svelte.js';

	let { onunlocked }: { onunlocked?: () => void } = $props();

	let mode = $state<'passphrase' | 'recovery'>('passphrase');
	let passphrase = $state('');
	let recoveryCode = $state('');
	let newPassphrase = $state('');
	let busy = $state(false);
	let errorMsg = $state('');

	async function onUnlock(e: SubmitEvent) {
		e.preventDefault();
		errorMsg = '';
		busy = true;
		try {
			await vault.unlock(passphrase);
			passphrase = '';
			onunlocked?.();
		} catch {
			errorMsg = 'That passphrase did not unlock your notes.';
		} finally {
			busy = false;
		}
	}

	async function onRecover(e: SubmitEvent) {
		e.preventDefault();
		errorMsg = '';
		if (newPassphrase.length < MIN_PASSPHRASE_LENGTH) {
			errorMsg = `New passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`;
			return;
		}
		busy = true;
		try {
			await vault.recover(recoveryCode, newPassphrase);
			recoveryCode = '';
			newPassphrase = '';
			onunlocked?.();
		} catch {
			errorMsg = 'That recovery code did not work.';
		} finally {
			busy = false;
		}
	}
</script>

<div class="unlock-panel">
	{#if mode === 'passphrase'}
		<h3>Unlock your notes</h3>
		<form onsubmit={onUnlock} class="stack">
			<label class="field">
				<span>Notes passphrase</span>
				<input type="password" bind:value={passphrase} required autocomplete="current-password" />
			</label>
			{#if errorMsg}
				<p class="error" role="alert">{errorMsg}</p>
			{/if}
			<div class="row">
				<button class="btn primary" type="submit" disabled={busy}>
					{busy ? 'Unlocking…' : 'Unlock'}
				</button>
				<button
					class="link-btn"
					type="button"
					onclick={() => {
						mode = 'recovery';
						errorMsg = '';
					}}
				>
					Use recovery code
				</button>
			</div>
		</form>
	{:else}
		<h3>Recover with recovery code</h3>
		<form onsubmit={onRecover} class="stack">
			<label class="field">
				<span>Recovery code</span>
				<input type="text" bind:value={recoveryCode} required autocomplete="off" />
			</label>
			<label class="field">
				<span>New passphrase (at least {MIN_PASSPHRASE_LENGTH} characters)</span>
				<input
					type="password"
					bind:value={newPassphrase}
					minlength={MIN_PASSPHRASE_LENGTH}
					required
					autocomplete="new-password"
				/>
			</label>
			{#if errorMsg}
				<p class="error" role="alert">{errorMsg}</p>
			{/if}
			<div class="row">
				<button class="btn primary" type="submit" disabled={busy}>
					{busy ? 'Restoring…' : 'Set new passphrase'}
				</button>
				<button
					class="link-btn"
					type="button"
					onclick={() => {
						mode = 'passphrase';
						errorMsg = '';
					}}
				>
					Back to passphrase
				</button>
			</div>
		</form>
	{/if}
</div>

<style>
	.unlock-panel {
		display: grid;
		gap: 0.75rem;
		padding: 1rem;
		border: 1px solid var(--border-subtle);
		border-radius: 8px;
		background: var(--bg-surface);
	}
	h3 {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.125rem;
		font-weight: 400;
		color: var(--text-primary);
	}
	.stack {
		display: grid;
		gap: 0.625rem;
	}
	.field {
		display: grid;
		gap: 0.25rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.field input {
		padding: 0.5rem 0.625rem;
		border: 1px solid var(--border-subtle);
		border-radius: 6px;
		background: var(--bg-input);
		color: var(--text-primary);
		font-family: var(--sans);
		font-size: 0.875rem;
	}
	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	.error {
		margin: 0;
		font-size: 0.8125rem;
		color: #e58b8b;
	}
	.btn {
		padding: 0.5rem 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-hover);
		color: var(--text-primary);
		font-family: var(--sans);
		font-size: 0.8125rem;
		cursor: pointer;
	}
	.btn.primary {
		background: var(--accent-gold);
		color: #14120e;
		border-color: var(--accent-gold);
		font-weight: 600;
	}
	.link-btn {
		background: none;
		border: 0;
		padding: 0;
		color: var(--text-secondary);
		font-size: 0.8125rem;
		text-decoration: underline;
		text-underline-offset: 2px;
		cursor: pointer;
	}
	.link-btn:hover {
		color: var(--text-primary);
	}
</style>
