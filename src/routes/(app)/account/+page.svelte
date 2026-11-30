<script lang="ts">
	import Mark from '#lib/components/Mark.svelte';
	import SetPassphrasePanel from '#lib/components/vault/SetPassphrasePanel.svelte';
	import UnlockPanel from '#lib/components/vault/UnlockPanel.svelte';
	import { clearDeviceKey } from '#lib/crypto/key-store.js';
	import { MIN_PASSPHRASE_LENGTH } from '#lib/crypto/keys.js';
	import { vault } from '#lib/stores/vault.svelte.js';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();
	let confirmingDelete = $state(false);
	let confirmingErase = $state(false);
	let eraseChecked = $state(false);

	let currentPass = $state('');
	let newPass = $state('');
	let confirmNewPass = $state('');
	let passMsg = $state('');
	let passErr = $state('');
	let passBusy = $state(false);

	async function onChangePassphrase(e: SubmitEvent) {
		e.preventDefault();
		passMsg = '';
		passErr = '';
		if (newPass.length < MIN_PASSPHRASE_LENGTH) {
			passErr = `New passphrase must be at least ${MIN_PASSPHRASE_LENGTH} characters.`;
			return;
		}
		if (newPass !== confirmNewPass) {
			passErr = 'The new passphrases do not match.';
			return;
		}
		passBusy = true;
		try {
			await vault.changePassphrase(currentPass, newPass);
			currentPass = '';
			newPass = '';
			confirmNewPass = '';
			passMsg = 'Passphrase updated.';
		} catch {
			passErr = 'Could not verify your current passphrase.';
		} finally {
			passBusy = false;
		}
	}

	async function onEraseVault() {
		if (!eraseChecked) return;
		await vault.eraseAll();
		confirmingErase = false;
		eraseChecked = false;
	}
</script>

<svelte:head>
	<title>Account — scripture.works</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="account-page">
	<header class="top">
		<a class="brand" href="/app">
			<Mark size={20} />
			<span>scripture<b>.works</b></span>
		</a>
		<a class="back" href="/app">← Back to reader</a>
	</header>

	<section class="panel">
		<h1>Account</h1>
		<dl class="details">
			<div>
				<dt>Signed in as</dt>
				<dd>{data.user.email}</dd>
			</div>
			{#if data.user.name}
				<div>
					<dt>Name</dt>
					<dd>{data.user.name}</dd>
				</div>
			{/if}
		</dl>

		<div class="actions">
			<form method="POST" action="?/signOut" onsubmit={() => void clearDeviceKey()}>
				<button class="btn" type="submit">Sign out</button>
			</form>
		</div>
	</section>

	<section class="panel">
		<h2>Notes encryption</h2>
		{#if vault.status === 'loading'}
			<p>Checking encryption status…</p>
		{:else if vault.status === 'no-key'}
			<p>You have not set a notes passphrase yet. Set one now or the first time you save a note.</p>
			<SetPassphrasePanel />
		{:else if vault.status === 'locked'}
			<p>Your notes are locked on this device.</p>
			<UnlockPanel />
		{:else}
			<p>Your notes are unlocked on this device.</p>
			<div class="actions">
				<button class="btn" type="button" onclick={() => vault.lock()}>Lock this device</button>
			</div>

			<form onsubmit={onChangePassphrase} class="change-form">
				<h3>Change passphrase</h3>
				<label class="field">
					<span>Current passphrase</span>
					<input type="password" bind:value={currentPass} required autocomplete="current-password" />
				</label>
				<label class="field">
					<span>New passphrase (at least {MIN_PASSPHRASE_LENGTH} characters)</span>
					<input
						type="password"
						bind:value={newPass}
						minlength={MIN_PASSPHRASE_LENGTH}
						required
						autocomplete="new-password"
					/>
				</label>
				<label class="field">
					<span>Confirm new passphrase</span>
					<input
						type="password"
						bind:value={confirmNewPass}
						minlength={MIN_PASSPHRASE_LENGTH}
						required
						autocomplete="new-password"
					/>
				</label>
				{#if passErr}
					<p class="error" role="alert">{passErr}</p>
				{/if}
				{#if passMsg}
					<p class="ok" role="status">{passMsg}</p>
				{/if}
				<button class="btn" type="submit" disabled={passBusy}>
					{passBusy ? 'Updating…' : 'Update passphrase'}
				</button>
			</form>
		{/if}

		{#if vault.status !== 'no-key' && vault.status !== 'loading'}
			<div class="erase-box">
				{#if !confirmingErase}
					<button class="btn danger-btn" type="button" onclick={() => (confirmingErase = true)}>
						Erase encrypted data and start over
					</button>
				{:else}
					<p>
						This permanently deletes all encrypted notes, tags, and custom plan titles so you can set a new
						passphrase. Reading progress and schedules are kept.
					</p>
					<label class="check">
						<input type="checkbox" bind:checked={eraseChecked} />
						<span>I understand my encrypted writing will be permanently erased.</span>
					</label>
					<div class="confirm-actions">
						<button class="btn danger-btn" type="button" disabled={!eraseChecked} onclick={onEraseVault}>
							Confirm erase
						</button>
						<button class="btn" type="button" onclick={() => (confirmingErase = false)}>Cancel</button>
					</div>
				{/if}
			</div>
		{/if}
	</section>

	<section class="panel danger">
		<h2>Delete my account</h2>
		<p>
			Deleting your account permanently removes your sign-in record, active sessions, reading plans, reading
			progress, and encrypted notes. This cannot be undone.
		</p>

		{#if !confirmingDelete}
			<button class="btn danger-btn" type="button" onclick={() => (confirmingDelete = true)}>
				Delete my account
			</button>
		{:else}
			<form method="POST" action="?/deleteAccount" class="confirm-box" onsubmit={() => void clearDeviceKey()}>
				<label class="check">
					<input type="checkbox" name="confirm" value="yes" required />
					<span>I understand this permanently deletes my account and all saved data.</span>
				</label>
				{#if form?.deleteError}
					<p class="error" role="alert">{form.deleteError}</p>
				{/if}
				<div class="confirm-actions">
					<button class="btn danger-btn" type="submit">Confirm permanent deletion</button>
					<button class="btn" type="button" onclick={() => (confirmingDelete = false)}>Cancel</button>
				</div>
			</form>
		{/if}
	</section>

	<p class="privacy-note">
		<a href="/privacy" data-sveltekit-reload>Read the plain-English privacy page</a>
	</p>
</main>

<style>
	.account-page {
		max-width: 36rem;
		margin: 0 auto;
		padding: 2.5rem 1.25rem 4rem;
		display: grid;
		gap: 1.5rem;
		color: var(--text-primary);
	}
	.top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		color: var(--text-primary);
		text-decoration: none;
		font-weight: 500;
		font-size: 0.9375rem;
	}
	.brand b {
		font-weight: inherit;
		color: var(--accent-gold);
	}
	.back {
		font-size: 0.875rem;
		color: var(--text-secondary);
		text-decoration: none;
	}
	.back:hover {
		color: var(--text-primary);
	}

	.panel {
		display: grid;
		gap: 1rem;
		padding: 1.5rem;
		border: 1px solid var(--border-subtle);
		border-radius: 10px;
		background: var(--bg-surface);
	}
	h1,
	h2,
	h3 {
		margin: 0;
		font-family: var(--serif);
		font-weight: 400;
		color: var(--text-primary);
	}
	h1 {
		font-size: 1.75rem;
	}
	h2 {
		font-size: 1.25rem;
	}
	h3 {
		font-size: 1.0625rem;
	}
	.panel p {
		margin: 0;
		font-size: 0.9375rem;
		line-height: 1.55;
		color: var(--text-secondary);
	}

	.details {
		display: grid;
		gap: 0.75rem;
		margin: 0;
	}
	.details dt {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.details dd {
		margin: 0.125rem 0 0;
		font-size: 0.9375rem;
		color: var(--text-primary);
	}

	.change-form,
	.erase-box {
		display: grid;
		gap: 0.625rem;
		padding-top: 0.75rem;
		border-top: 1px solid var(--border-subtle);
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

	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		padding: 0.5rem 0.875rem;
		border: 1px solid var(--border-strong);
		border-radius: 7px;
		background: var(--bg-hover);
		color: var(--text-primary);
		font-family: var(--sans);
		font-size: 0.875rem;
		cursor: pointer;
	}
	.btn:hover {
		border-color: var(--text-secondary);
	}
	.btn:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}
	.danger-btn {
		border-color: rgba(229, 139, 139, 0.45);
		color: #e58b8b;
		background: rgba(229, 139, 139, 0.08);
	}
	.danger-btn:hover {
		border-color: #e58b8b;
	}

	.confirm-box {
		display: grid;
		gap: 0.875rem;
	}
	.check {
		display: flex;
		align-items: flex-start;
		gap: 0.5rem;
		font-size: 0.875rem;
		color: var(--text-primary);
		cursor: pointer;
	}
	.confirm-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.625rem;
	}
	.error {
		color: #e58b8b !important;
		font-size: 0.8125rem !important;
	}
	.ok {
		color: var(--gold-pale) !important;
		font-size: 0.8125rem !important;
	}
	.privacy-note {
		margin: 0;
		font-size: 0.8125rem;
	}
	.privacy-note a {
		color: var(--text-secondary);
	}
	.privacy-note a:hover {
		color: var(--text-primary);
	}
</style>
