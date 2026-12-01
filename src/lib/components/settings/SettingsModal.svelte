<script lang="ts">
	// Settings (⌘,): the reader's own Gemini API key (Subphase 5.1). The key is kept in this
	// browser only and is checked by asking Google directly (PS-18).
	import { tick } from 'svelte';
	import { gemini } from '#lib/stores/gemini.svelte.js';

	let dialogEl = $state<HTMLDialogElement>();
	let inputEl = $state<HTMLInputElement>();
	let draft = $state('');
	let reveal = $state(false);
	let message = $state<{ kind: 'error' | 'ok'; text: string } | null>(null);
	let opener: Element | null = null;

	$effect(() => {
		const dialog = dialogEl;
		if (!dialog) return;
		if (gemini.settingsOpen && !dialog.open) {
			opener = document.activeElement;
			draft = '';
			reveal = false;
			message = null;
			dialog.showModal();
			void tick().then(() => inputEl?.focus());
		} else if (!gemini.settingsOpen && dialog.open) {
			dialog.close();
		}
	});

	function closed() {
		gemini.settingsOpen = false;
		// The key typed but not kept does not stay in the page.
		draft = '';
		if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
		opener = null;
	}

	async function verify(event: SubmitEvent) {
		event.preventDefault();
		const candidate = draft.trim() || gemini.key;
		if (!candidate) {
			message = { kind: 'error', text: 'Paste your API key first.' };
			inputEl?.focus();
			return;
		}
		message = null;
		const failure = await gemini.verify(candidate);
		if (failure) {
			message = { kind: 'error', text: failure };
			inputEl?.focus();
		} else {
			draft = '';
			message = { kind: 'ok', text: 'Verified. Gemini is active in this browser.' };
		}
	}

	function remove() {
		gemini.remove();
		draft = '';
		message = { kind: 'ok', text: 'The key was removed from this browser.' };
		inputEl?.focus();
	}

	const masked = $derived(gemini.key ? `${gemini.key.slice(0, 6)}…${gemini.key.slice(-4)}` : '');
	const pill = $derived(
		gemini.status === 'verified'
			? { text: 'Gemini active', tone: 'on' }
			: gemini.status === 'verifying'
				? { text: 'Checking with Google…', tone: 'wait' }
				: gemini.status === 'invalid'
					? { text: 'Key not accepted', tone: 'off' }
					: gemini.status === 'unverified'
						? { text: 'Key not verified', tone: 'off' }
						: { text: 'No key', tone: 'off' }
	);
</script>

<dialog
	bind:this={dialogEl}
	aria-labelledby="settings-title"
	onclose={closed}
	onclick={(e) => {
		if (e.target === dialogEl) dialogEl?.close();
	}}
>
	<div class="sheet">
		<header>
			<h2 id="settings-title">Settings</h2>
			<button type="button" class="close" onclick={() => dialogEl?.close()} aria-label="Close settings">
				<svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
					<path d="m4.5 4.5 7 7m0-7-7 7" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" />
				</svg>
			</button>
		</header>

		<section aria-labelledby="settings-gemini">
			<div class="title">
				<h3 id="settings-gemini">Google Gemini API key</h3>
				<p class="state {pill.tone}" role="status"><i aria-hidden="true"></i>{pill.text}</p>
			</div>
			<p class="lead">
				Optional. Add your own key to ask Gemini about the passage you are reading. Reading, plans, notes and
				Echoes all work without it.
			</p>

			<form onsubmit={verify}>
				<label for="gemini-key">API key</label>
				<div class="field">
					<input
						id="gemini-key"
						bind:this={inputEl}
						bind:value={draft}
						type={reveal ? 'text' : 'password'}
						autocomplete="off"
						autocapitalize="off"
						spellcheck="false"
						placeholder={masked || 'AIzaSy…'}
						aria-invalid={message?.kind === 'error'}
						aria-describedby="gemini-key-help{message ? ' gemini-key-message' : ''}"
						oninput={() => (message = null)}
					/>
					<button type="button" class="eye" aria-pressed={reveal} onclick={() => (reveal = !reveal)}>
						{reveal ? 'Hide' : 'Show'}
					</button>
				</div>
				<p id="gemini-key-help" class="help">
					{#if masked}A key is kept in this browser ({masked}). Paste another to replace it.{/if}
					<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">
						Get an API key from Google AI Studio<span aria-hidden="true"> ↗</span><span class="sr-only">
							(opens in a new tab)
						</span>
					</a>
				</p>
				{#if message}
					<p
						id="gemini-key-message"
						class="message {message.kind}"
						role={message.kind === 'error' ? 'alert' : 'status'}
					>
						{message.text}
					</p>
				{/if}
				<div class="buttons">
					<button type="submit" class="primary" disabled={gemini.status === 'verifying'}>
						{gemini.status === 'verifying' ? 'Verifying…' : 'Verify key'}
					</button>
					{#if gemini.key}<button type="button" class="plain" onclick={remove}>Remove key</button>{/if}
				</div>
			</form>

			<p class="notice">
				Your Gemini API key is stored only in this browser. Requests go directly from your browser to Google’s
				Gemini API. The key is never sent to scripture.works. The passage and question you send — and any note
				you choose to include — go to Google under Google’s terms.
			</p>
		</section>
	</div>
</dialog>

<style>
	dialog {
		margin: auto;
		width: min(34rem, calc(100vw - 2rem));
		max-height: calc(100dvh - 2rem);
		padding: 0;
		border: 1px solid var(--border-active);
		border-radius: 12px;
		background: var(--bg-raised);
		color: var(--text-body);
		box-shadow: var(--shadow-ink, 0 24px 64px rgba(0, 0, 0, 0.6));
	}
	dialog::backdrop {
		background: rgba(0, 0, 0, 0.6);
	}
	.sheet {
		display: grid;
		gap: 1rem;
		padding: 1.25rem;
	}
	header,
	.title {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}
	h2,
	h3,
	p {
		margin: 0;
	}
	h2 {
		font-family: var(--serif);
		font-size: 1.1875rem;
		font-weight: 500;
		color: var(--text-primary);
	}
	h3 {
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--text-primary);
	}
	.close {
		display: grid;
		place-items: center;
		width: 2rem;
		height: 2rem;
		border-radius: 6px;
		color: var(--text-secondary);
	}
	.close:hover {
		background: var(--bg-hover);
		color: var(--text-primary);
	}
	.close svg {
		width: 1rem;
		height: 1rem;
	}
	section {
		display: grid;
		gap: 0.75rem;
	}
	.state {
		display: inline-flex;
		align-items: center;
		gap: 0.375rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.state i {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 999px;
		background: var(--status-revisit);
	}
	.state.on i {
		background: var(--status-done);
	}
	.lead,
	.help,
	.notice {
		font-size: 0.8125rem;
		line-height: 1.5;
	}
	form {
		display: grid;
		gap: 0.5rem;
	}
	label {
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-secondary);
	}
	.field {
		display: flex;
		gap: 0.5rem;
	}
	input {
		flex: 1;
		min-width: 0;
		min-height: 2.25rem;
		padding: 0 0.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		background: var(--bg-input);
		font-family: var(--mono);
		font-size: 0.8125rem;
		color: var(--text-primary);
	}
	input[aria-invalid='true'] {
		border-color: var(--status-error);
	}
	.eye {
		min-width: 3.5rem;
		padding: 0 0.625rem;
		border: 1px solid var(--border-strong);
		border-radius: 6px;
		font-size: 0.75rem;
		font-weight: 500;
		color: var(--text-body);
	}
	.eye:hover {
		background: var(--bg-hover);
	}
	.help {
		display: grid;
		gap: 0.25rem;
		color: var(--text-secondary);
	}
	a {
		color: var(--gold-pale);
		text-underline-offset: 0.2em;
	}
	.message {
		font-size: 0.8125rem;
	}
	.message.error {
		color: var(--status-error);
	}
	.message.ok {
		color: var(--status-done);
	}
	.buttons {
		display: flex;
		align-items: center;
		gap: 1rem;
		margin-top: 0.25rem;
	}
	.primary {
		min-height: 2.25rem;
		padding: 0 1rem;
		border: 1px solid var(--gold-edge);
		border-radius: 6px;
		background: var(--accent-gold);
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--bg-canvas);
	}
	.primary:disabled {
		opacity: 0.6;
	}
	.plain {
		min-height: 2.25rem;
		font-size: 0.8125rem;
		font-weight: 500;
		color: var(--text-body);
		text-decoration: underline;
		text-decoration-color: var(--border-active);
		text-underline-offset: 0.2em;
	}
	.plain:hover {
		color: var(--text-primary);
	}
	.notice {
		padding-top: 0.75rem;
		border-top: 1px solid var(--border-subtle);
		color: var(--text-secondary);
	}
	@media (pointer: coarse) {
		input,
		.eye,
		.primary,
		.plain {
			min-height: 2.75rem;
		}
		.close {
			width: 2.75rem;
			height: 2.75rem;
		}
	}
</style>
