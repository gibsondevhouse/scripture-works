<script lang="ts">
	import { MIN_PASSPHRASE_LENGTH } from '#lib/crypto/keys.js';
	import { vault } from '#lib/stores/vault.svelte.js';

	let { oncomplete }: { oncomplete?: () => void } = $props();

	let passphrase = $state('');
	let confirm = $state('');
	let busy = $state(false);
	let errorMsg = $state('');
	let recoveryCode = $state<string | null>(null);
	let acknowledged = $state(false);

	async function onsubmit(e: SubmitEvent) {
		e.preventDefault();
		errorMsg = '';
		if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
			errorMsg = `Use at least ${MIN_PASSPHRASE_LENGTH} characters.`;
			return;
		}
		if (passphrase !== confirm) {
			errorMsg = 'The two passphrases do not match.';
			return;
		}
		busy = true;
		try {
			recoveryCode = await vault.setup(passphrase);
			passphrase = '';
			confirm = '';
		} catch (err) {
			errorMsg = err instanceof Error ? err.message : 'Could not set up encryption.';
		} finally {
			busy = false;
		}
	}

	function finish() {
		if (!acknowledged) return;
		recoveryCode = null;
		oncomplete?.();
	}
</script>

<div class="vault-panel">
	{#if recoveryCode === null}
		<h3>Set a notes passphrase</h3>
		<p class="warn">
			Everything you write is encrypted in your browser before it is saved.
			<strong>There is no reset or recovery by us:</strong> if you forget your passphrase and lose your recovery
			code, your encrypted notes cannot be recovered by anyone.
		</p>

		<form {onsubmit} class="stack">
			<label class="field">
				<span>Passphrase (at least {MIN_PASSPHRASE_LENGTH} characters)</span>
				<input
					type="password"
					bind:value={passphrase}
					minlength={MIN_PASSPHRASE_LENGTH}
					required
					autocomplete="new-password"
				/>
			</label>
			<label class="field">
				<span>Confirm passphrase</span>
				<input
					type="password"
					bind:value={confirm}
					minlength={MIN_PASSPHRASE_LENGTH}
					required
					autocomplete="new-password"
				/>
			</label>
			{#if errorMsg}
				<p class="error" role="alert">{errorMsg}</p>
			{/if}
			<button class="btn primary" type="submit" disabled={busy}>
				{busy ? 'Generating key…' : 'Create encryption key'}
			</button>
		</form>
	{:else}
		<h3>Save your recovery code</h3>
		<p class="warn">
			This code is shown <strong>once</strong>. Keep it somewhere safe—it is the only way to regain access to
			your notes if you forget your passphrase.
		</p>
		<pre class="code">{recoveryCode}</pre>
		<label class="check">
			<input type="checkbox" bind:checked={acknowledged} />
			<span>I have saved this recovery code in a safe place.</span>
		</label>
		<button class="btn primary" type="button" disabled={!acknowledged} onclick={finish}>Continue</button>
	{/if}
</div>

<style>
	.vault-panel {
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
	.warn {
		margin: 0;
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--text-secondary);
	}
	.warn strong {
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
	.code {
		margin: 0;
		padding: 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
		color: var(--gold-pale);
		font-family: var(--mono);
		font-size: 0.8125rem;
		white-space: pre-wrap;
		word-break: break-all;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		font-size: 0.8125rem;
		color: var(--text-primary);
		cursor: pointer;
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
	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
</style>
