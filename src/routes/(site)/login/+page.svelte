<script lang="ts">
	import Mark from '#lib/components/Mark.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let step = $state<'email' | 'code'>('email');
	let email = $state('');
	let digits = $state<string[]>(['', '', '', '', '', '']);
	let inputs = $state<Array<HTMLInputElement | null>>([null, null, null, null, null, null]);

	$effect(() => {
		if (form?.step === 'code') {
			step = 'code';
			if (form.email) email = form.email;
		} else if (form?.step === 'email') {
			step = 'email';
		}
	});

	let fullCode = $derived(digits.join(''));

	function onDigitInput(index: number, e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const clean = input.value.replace(/\D/g, '');
		if (clean.length > 1) {
			const chars = clean.slice(0, 6).split('');
			for (let i = 0; i < 6; i++) {
				digits[i] = chars[i] ?? '';
			}
			const nextIdx = Math.min(chars.length, 5);
			inputs[nextIdx]?.focus();
			return;
		}
		digits[index] = clean;
		if (clean && index < 5) {
			inputs[index + 1]?.focus();
		}
	}

	function onDigitKeydown(index: number, e: KeyboardEvent) {
		if (e.key === 'Backspace' && !digits[index] && index > 0) {
			inputs[index - 1]?.focus();
		}
	}

	function onDigitPaste(e: ClipboardEvent) {
		const text = e.clipboardData?.getData('text') ?? '';
		const clean = text.replace(/\D/g, '').slice(0, 6);
		if (!clean) return;
		e.preventDefault();
		for (let i = 0; i < 6; i++) {
			digits[i] = clean[i] ?? '';
		}
		inputs[Math.min(clean.length, 5)]?.focus();
	}

	function useDifferentEmail() {
		step = 'email';
		digits = ['', '', '', '', '', ''];
	}
</script>

<svelte:head>
	<title>Sign in — scripture.works</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="door">
	<a class="lockup" href="/"><Mark size={26} /><span>scripture<b>.works</b></span></a>

	<div class="card">
		<h1>Sign in</h1>
		<p>Reading needs no account. Sign in to keep your reading progress and plans across devices.</p>

		{#if step === 'email'}
			{#if data.googleEnabled}
				<form method="POST" action="?/google" class="stack">
					<button class="button primary" type="submit">Continue with Google</button>
				</form>
				<div class="divider" aria-hidden="true"><span>or</span></div>
			{/if}

			<form method="POST" action="?/sendCode" class="stack">
				<label class="field">
					<span class="label">Email address</span>
					<input
						type="email"
						name="email"
						bind:value={email}
						required
						autocomplete="email"
						placeholder="you@example.com"
					/>
				</label>
				{#if form?.error}
					<p class="error" role="alert">{form.error}</p>
				{/if}
				<button class="button" class:primary={!data.googleEnabled} type="submit">
					Email me a sign-in code
				</button>
			</form>
		{:else}
			<p class="sent-note">
				If <strong>{email}</strong> can receive mail, a 6-digit code is on its way. It expires in 10 minutes.
			</p>

			<form method="POST" action="?/verifyCode" class="stack">
				<input type="hidden" name="email" value={email} />
				<input type="hidden" name="code" value={fullCode} />

				<div class="otp-row" role="group" aria-label="6-digit sign-in code">
					{#each digits as _, i (i)}
						<input
							bind:this={inputs[i]}
							type="text"
							inputmode="numeric"
							pattern="[0-9]*"
							maxlength={6}
							autocomplete={i === 0 ? 'one-time-code' : 'off'}
							aria-label="Digit {i + 1}"
							value={digits[i]}
							oninput={(e) => onDigitInput(i, e)}
							onkeydown={(e) => onDigitKeydown(i, e)}
							onpaste={onDigitPaste}
						/>
					{/each}
				</div>

				{#if form?.error}
					<p class="error" role="alert">{form.error}</p>
				{/if}

				<button class="button primary" type="submit" disabled={fullCode.length !== 6}>Sign in</button>
			</form>

			<div class="code-actions">
				<form method="POST" action="?/sendCode">
					<input type="hidden" name="email" value={email} />
					<button class="link-btn" type="submit">Send a new code</button>
				</form>
				<button class="link-btn" type="button" onclick={useDifferentEmail}>Use a different email</button>
			</div>
		{/if}

		<a class="read-link" href="/app" data-sveltekit-reload>Read without an account</a>
	</div>

	<figure class="lamp">
		<blockquote>Your word is a lamp to my feet and a light to my path.</blockquote>
		<figcaption>Psalm 119:105</figcaption>
	</figure>

	<footer class="door-foot">
		<a class="back" href="/"><span aria-hidden="true">←</span> Back to scripture.works</a>
		<span aria-hidden="true">·</span>
		<a class="back" href="/privacy">Privacy</a>
	</footer>
</main>

<style>
	.door {
		position: relative;
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 2rem;
		min-height: 100dvh;
		padding: 3rem 1rem;
		text-align: center;
		box-sizing: border-box;
	}
	.door::before {
		content: '';
		position: absolute;
		inset: 0;
		background: radial-gradient(40rem 22rem at 50% 42%, rgba(212, 163, 89, 0.1), transparent 70%);
		pointer-events: none;
	}
	.door > * {
		position: relative;
	}

	.card {
		display: grid;
		justify-items: stretch;
		gap: 1rem;
		width: 100%;
		max-width: 24rem;
		padding: 2rem 1.75rem 1.75rem;
		border: 1px solid var(--border-strong);
		border-radius: 14px;
		background: linear-gradient(180deg, #191c22 0, var(--bg-surface) 10rem);
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.11),
			0 0 0 1px rgba(0, 0, 0, 0.7),
			0 2px 4px rgba(0, 0, 0, 0.5),
			0 28px 56px -16px rgba(0, 0, 0, 0.85);
		box-sizing: border-box;
	}
	h1 {
		margin: 0;
		font-family: var(--serif);
		font-size: 2rem;
		font-weight: 400;
		line-height: 1.1;
		letter-spacing: -0.02em;
		color: var(--text-primary);
	}
	.card > p {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.0625rem;
		line-height: 1.5;
		color: var(--text-body);
		text-wrap: balance;
	}

	.stack {
		display: grid;
		gap: 0.75rem;
		width: 100%;
	}

	.divider {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.divider::before,
	.divider::after {
		content: '';
		height: 1px;
		background: var(--border-subtle);
	}

	.field {
		display: grid;
		gap: 0.375rem;
		text-align: left;
	}
	.label {
		font-size: 0.75rem;
		color: var(--text-secondary);
	}
	.field input {
		width: 100%;
		padding: 0.625rem 0.75rem;
		border: 1px solid var(--border-subtle);
		border-radius: 8px;
		background: var(--bg-input);
		color: var(--text-primary);
		font-family: var(--sans);
		font-size: 0.9375rem;
		box-sizing: border-box;
	}
	.field input:focus {
		outline: 2px solid var(--gold);
		outline-offset: 1px;
	}

	.sent-note {
		font-family: var(--sans) !important;
		font-size: 0.875rem !important;
		color: var(--text-secondary) !important;
	}
	.sent-note strong {
		color: var(--text-primary);
		font-weight: 500;
	}

	.otp-row {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: 0.5rem;
	}
	.otp-row input {
		width: 100%;
		height: 2.875rem;
		border: 1px solid var(--border-subtle);
		border-radius: 8px;
		background: var(--bg-input);
		color: var(--text-primary);
		font-family: var(--mono);
		font-size: 1.25rem;
		text-align: center;
		box-sizing: border-box;
	}
	.otp-row input:focus {
		outline: 2px solid var(--gold);
		outline-offset: 1px;
	}

	.error {
		margin: 0;
		font-family: var(--sans) !important;
		font-size: 0.8125rem !important;
		color: #e58b8b !important;
		text-align: left;
	}

	.button.primary {
		background: var(--gold);
		color: #14120e;
		border-color: var(--gold);
		font-weight: 600;
	}
	.button:disabled {
		opacity: 0.5;
		cursor: not-allowed;
	}

	.code-actions {
		display: flex;
		justify-content: space-between;
		gap: 0.75rem;
		font-size: 0.8125rem;
	}
	.link-btn {
		padding: 0;
		border: 0;
		background: none;
		color: var(--text-secondary);
		font-family: var(--sans);
		font-size: 0.8125rem;
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 3px;
	}
	.link-btn:hover {
		color: var(--text-primary);
	}

	.read-link {
		margin-top: 0.25rem;
		font-size: 0.8125rem;
		color: var(--text-secondary);
		text-decoration: none;
	}
	.read-link:hover {
		color: var(--text-primary);
	}

	.lamp {
		margin: 0;
		max-width: 24rem;
	}
	.lamp blockquote {
		margin: 0;
		font-family: var(--serif);
		font-size: 1.125rem;
		font-style: italic;
		line-height: 1.4;
		color: var(--gold-pale);
		text-wrap: balance;
	}
	.lamp figcaption {
		margin-top: 0.5rem;
		font-size: 0.75rem;
		color: var(--text-secondary);
	}

	.door-foot {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-size: 0.8125rem;
		color: var(--text-secondary);
	}
	.back {
		font-size: 0.8125rem;
		color: var(--text-secondary);
		text-decoration: none;
	}
	.back:hover {
		color: var(--text-primary);
	}
</style>
